"""Open-Meteo integration: geocoding, historical climate (ERA5) and forecast.

Three separate things, never mixed up:
  * historical climate  — multi-year averages from the Historical Weather API,
                           used for crop suitability and as ML inputs;
  * current weather     — live observation-like values (forecast API `current`);
  * 7-day forecast      — for short-term field operations only.

Responses are cached. If a live call fails and a cached entry exists it is
returned with `cache_status = "stale"`; otherwise an error is raised. No values
are ever invented.
"""
from __future__ import annotations

import hashlib
import json
import logging
import time
from datetime import date, datetime, timezone
from pathlib import Path

import httpx

log = logging.getLogger("agrismart.weather")

# Indian cropping seasons → calendar months (NCERT broad classification;
# local sowing windows vary by a few weeks).
SEASON_MONTHS = {"kharif": [6, 7, 8, 9, 10], "rabi": [11, 12, 1, 2, 3], "zaid": [3, 4, 5]}
CLIMATE_TTL = 30 * 24 * 3600
FORECAST_TTL = 30 * 60
GEOCODE_TTL = 7 * 24 * 3600
SOURCE_ARCHIVE = "Open-Meteo Historical Weather API (ERA5 / ERA5-Land reanalysis)"
SOURCE_FORECAST = "Open-Meteo Forecast API"


class WeatherError(RuntimeError):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


class Cache:
    """Small JSON-file cache (one file per key)."""

    def __init__(self, directory: Path):
        self.dir = Path(directory)
        self.dir.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        return self.dir / (hashlib.sha256(key.encode()).hexdigest()[:32] + ".json")

    def get(self, key: str) -> tuple[dict | None, float | None]:
        p = self._path(key)
        if not p.exists():
            return None, None
        try:
            obj = json.loads(p.read_text())
            return obj["value"], obj["stored_at"]
        except (ValueError, KeyError):
            return None, None

    def set(self, key: str, value: dict) -> None:
        self._path(key).write_text(json.dumps({"stored_at": time.time(), "value": value}))


class WeatherService:
    def __init__(self, settings, client: httpx.Client | None = None):
        self.s = settings
        self.cache = Cache(settings.cache_dir)
        self.client = client or httpx.Client(headers={"User-Agent": "agrismart/1.0"})

    # ------------------------------------------------------------------ http
    def _get(self, url: str, params: dict, timeout: float, retries: int = 2) -> dict:
        last = None
        for attempt in range(retries + 1):
            try:
                r = self.client.get(url, params=params, timeout=timeout)
                if r.status_code >= 500:
                    raise httpx.HTTPStatusError("server error", request=r.request, response=r)
                if r.status_code >= 400:
                    raise WeatherError(f"weather provider rejected the request ({r.status_code})", 502)
                return r.json()
            except httpx.TimeoutException as exc:
                last = WeatherError("weather provider timed out", 504)
                log.warning("timeout on %s (attempt %d): %s", url, attempt + 1, exc)
            except (httpx.TransportError, httpx.HTTPStatusError) as exc:
                last = WeatherError("weather provider unreachable", 502)
                log.warning("error on %s (attempt %d): %s", url, attempt + 1, type(exc).__name__)
            if attempt < retries:
                time.sleep(0.5 * (attempt + 1))
        raise last

    def _cached(self, key: str, ttl: float, fetch):
        value, stored = self.cache.get(key)
        if value is not None and time.time() - stored < ttl:
            return dict(value, cache_status="cached", cached_at=_iso(stored))
        try:
            fresh = fetch()
        except WeatherError:
            if value is not None:
                return dict(value, cache_status="stale", cached_at=_iso(stored))
            raise
        self.cache.set(key, fresh)
        return dict(fresh, cache_status="live", cached_at=None)

    # ------------------------------------------------------------- geocoding
    def geocode(self, query: str) -> dict:
        key = f"geo:{query.strip().lower()}"

        def fetch():
            data = self._get(self.s.open_meteo_geocoding_url,
                             {"name": query, "count": 8, "language": "en", "format": "json", "countryCode": "IN"},
                             self.s.weather_timeout_s)
            results = [{
                "name": r.get("name"), "district": r.get("admin2"), "state": r.get("admin1"),
                "latitude": r["latitude"], "longitude": r["longitude"], "elevation_m": r.get("elevation"),
            } for r in data.get("results", []) if r.get("country_code") == "IN"]
            return {"results": results, "source": "Open-Meteo Geocoding API (GeoNames)", "fetched_at": _now()}
        return self._cached(key, GEOCODE_TTL, fetch)

    # --------------------------------------------------------------- climate
    def climate(self, lat: float, lon: float, season: str) -> dict:
        lat, lon = round(lat, 2), round(lon, 2)
        end_year = date.today().year - 1
        start_year = end_year - self.s.climate_years + 1
        key = f"climate:{lat}:{lon}:{start_year}-{end_year}"

        def fetch():
            data = self._get(self.s.open_meteo_archive_url, {
                "latitude": lat, "longitude": lon,
                "start_date": f"{start_year}-01-01", "end_date": f"{end_year}-12-31",
                "daily": "temperature_2m_mean,relative_humidity_2m_mean,precipitation_sum",
                "timezone": "Asia/Kolkata",
            }, self.s.climate_timeout_s)
            return {"monthly": monthly_normals(data["daily"]), "elevation_m": data.get("elevation"),
                    "period": f"{start_year}–{end_year}", "years": self.s.climate_years,
                    "latitude": lat, "longitude": lon, "source": SOURCE_ARCHIVE, "fetched_at": _now()}
        raw = self._cached(key, CLIMATE_TTL, fetch)
        return dict(raw, summary=season_summary(raw["monthly"], season))

    # -------------------------------------------------------------- forecast
    def forecast(self, lat: float, lon: float) -> dict:
        lat, lon = round(lat, 2), round(lon, 2)
        key = f"forecast:{lat}:{lon}"

        def fetch():
            data = self._get(self.s.open_meteo_forecast_url, {
                "latitude": lat, "longitude": lon,
                "current": "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
                "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code,wind_speed_10m_max",
                "forecast_days": 7, "timezone": "Asia/Kolkata",
            }, self.s.weather_timeout_s)
            d = data["daily"]
            days = [{"date": d["time"][i], "temp_max_c": d["temperature_2m_max"][i], "temp_min_c": d["temperature_2m_min"][i],
                     "precipitation_mm": d["precipitation_sum"][i],
                     "precipitation_probability_pct": d["precipitation_probability_max"][i],
                     "weather_code": d["weather_code"][i], "wind_max_kmh": d["wind_speed_10m_max"][i]}
                    for i in range(len(d["time"]))]
            return {"current": data.get("current"), "daily": days, "warnings": forecast_warnings(days),
                    "latitude": lat, "longitude": lon, "source": SOURCE_FORECAST, "fetched_at": _now()}
        return self._cached(key, FORECAST_TTL, fetch)


def monthly_normals(daily: dict) -> dict:
    """Average each calendar month over all years: mean temperature, mean RH and
    mean monthly precipitation total."""
    acc: dict[int, dict] = {m: {"t": [], "rh": [], "p": {}} for m in range(1, 13)}
    for i, day in enumerate(daily["time"]):
        y, m = int(day[:4]), int(day[5:7])
        t, rh, p = (daily["temperature_2m_mean"][i], daily["relative_humidity_2m_mean"][i], daily["precipitation_sum"][i])
        if t is not None:
            acc[m]["t"].append(t)
        if rh is not None:
            acc[m]["rh"].append(rh)
        if p is not None:
            acc[m]["p"][y] = acc[m]["p"].get(y, 0.0) + p
    out = {}
    for m, a in acc.items():
        out[str(m)] = {
            "temp_mean_c": round(sum(a["t"]) / len(a["t"]), 2) if a["t"] else None,
            "humidity_mean_pct": round(sum(a["rh"]) / len(a["rh"]), 1) if a["rh"] else None,
            "rain_mm": round(sum(a["p"].values()) / len(a["p"]), 1) if a["p"] else None,
        }
    return out


def season_summary(monthly: dict, season: str) -> dict:
    months = SEASON_MONTHS[season]
    sel = [monthly[str(m)] for m in months]
    allm = list(monthly.values())

    def mean(xs):
        xs = [x for x in xs if x is not None]
        return round(sum(xs) / len(xs), 2) if xs else None

    season_rain = sum(m["rain_mm"] for m in sel if m["rain_mm"] is not None)
    return {
        "season": season,
        "season_months": months,
        "season_mean_temp_c": mean(m["temp_mean_c"] for m in sel),
        "annual_mean_temp_c": mean(m["temp_mean_c"] for m in allm),
        "season_mean_humidity_pct": mean(m["humidity_mean_pct"] for m in sel),
        "season_rainfall_mm": round(season_rain, 1),
        "season_mean_monthly_rainfall_mm": round(season_rain / len(months), 1),
        "annual_rainfall_mm": round(sum(m["rain_mm"] for m in allm if m["rain_mm"] is not None), 1),
    }


def forecast_warnings(days: list[dict]) -> list[dict]:
    """Simple threshold flags on the forecast. Not official IMD warnings."""
    out = []
    for d in days:
        if (d["precipitation_mm"] or 0) >= 64.5:
            out.append({"date": d["date"], "type": "heavy_rain", "text": f"Heavy rain forecast ({d['precipitation_mm']} mm)."})
        if (d["temp_max_c"] or 0) >= 40:
            out.append({"date": d["date"], "type": "heat", "text": f"High temperature forecast ({d['temp_max_c']}°C)."})
        if (d["wind_max_kmh"] or 0) >= 40:
            out.append({"date": d["date"], "type": "wind", "text": f"Strong wind forecast ({d['wind_max_kmh']} km/h)."})
    return out


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, timezone.utc).isoformat(timespec="seconds")
