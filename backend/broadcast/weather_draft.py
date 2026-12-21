"""Forecast-assisted advisory drafts built from the existing Open-Meteo forecast.

Drafts are never published automatically, never get 'critical' severity, and
are labelled as model forecasts, not official IMD warnings. The officer must
review and confirm before publishing (enforced in service.publish).
"""
from __future__ import annotations

from datetime import datetime, time, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
SOURCE_NAME = "Open-Meteo weather forecast (model data — not an official IMD warning)"
SOURCE_URL = "https://open-meteo.com/en/docs"

HEAVY_RAIN_MM = 64.5        # IMD 'heavy rain' category lower bound (mm/24 h)
RAIN_PROB_PCT, RAIN_PROB_MM = 80, 15.0
HEAT_C = 40.0
WIND_KMH = 40.0

SUGGESTED = {
    "heavy_rain": "Suggested (review before publishing): postpone pesticide spraying and fertiliser application; "
                  "clear field drainage channels; move harvested produce to covered storage.",
    "rain_likely": "Suggested (review before publishing): avoid spraying and fertiliser application on forecast rainy days; "
                   "plan harvesting and drying around the forecast.",
    "heat": "Suggested (review before publishing): irrigate in the early morning or evening; avoid field work in the "
            "afternoon heat; provide shade and water for livestock.",
    "wind": "Suggested (review before publishing): stake or support tall crops; postpone spraying; secure polyhouse "
            "covers and loose structures.",
}


def triggers(days: list[dict]) -> list[dict]:
    out = []
    for d in days:
        rain, prob = d.get("precipitation_mm") or 0, d.get("precipitation_probability_pct") or 0
        if rain >= HEAVY_RAIN_MM:
            out.append({"date": d["date"], "type": "heavy_rain", "value": rain, "unit": "mm",
                        "reason": f"Forecast rainfall {rain} mm on {d['date']} (≥ {HEAVY_RAIN_MM} mm, IMD 'heavy rain' threshold)."})
        elif prob >= RAIN_PROB_PCT and rain >= RAIN_PROB_MM:
            out.append({"date": d["date"], "type": "rain_likely", "value": rain, "unit": "mm",
                        "reason": f"Precipitation probability {prob}% with {rain} mm forecast on {d['date']}."})
        if (d.get("temp_max_c") or 0) >= HEAT_C:
            out.append({"date": d["date"], "type": "heat", "value": d["temp_max_c"], "unit": "°C",
                        "reason": f"Forecast maximum temperature {d['temp_max_c']} °C on {d['date']} (≥ {HEAT_C} °C)."})
        if (d.get("wind_max_kmh") or 0) >= WIND_KMH:
            out.append({"date": d["date"], "type": "wind", "value": d["wind_max_kmh"], "unit": "km/h",
                        "reason": f"Forecast maximum wind {d['wind_max_kmh']} km/h on {d['date']} (≥ {WIND_KMH} km/h)."})
    return out


TITLES = {"heavy_rain": "Heavy rain forecast", "rain_likely": "Rain likely", "heat": "High temperature forecast",
          "wind": "Strong wind forecast"}


def build(forecast: dict, location_label: str) -> dict:
    """Return {'basis': ..., 'draft': {...} | None}. Uses only values present in the forecast."""
    days = forecast["daily"]
    found = triggers(days)
    basis = {"source": forecast.get("source", SOURCE_NAME), "fetched_at": forecast.get("fetched_at"),
             "cache_status": forecast.get("cache_status"), "location": location_label,
             "latitude": forecast.get("latitude"), "longitude": forecast.get("longitude"),
             "days": days, "triggers": found,
             "label": "Forecast-based draft. Not an official warning. Officer review required."}
    if not found:
        return {"basis": basis, "draft": None}
    kinds = list(dict.fromkeys(t["type"] for t in found))
    dates = sorted({t["date"] for t in found})
    title = f"[Forecast-based] {' & '.join(TITLES[k] for k in kinds)} — {location_label}, {dates[0]}"
    lines = [f"The Open-Meteo forecast (fetched {basis['fetched_at']}) for {location_label} shows:"]
    lines += [f"• {t['reason']}" for t in found]
    lines.append("This is a model forecast, not an official IMD warning. Check the latest IMD district bulletin.")
    last = datetime.combine(datetime.fromisoformat(dates[-1]).date() + timedelta(days=1), time(23, 59), IST)
    return {"basis": basis, "draft": {
        "title": title[:160], "category": "weather", "severity": "advisory",
        "description": "\n".join(lines),
        "recommended_action": " ".join(SUGGESTED[k] for k in kinds),
        "source_name": SOURCE_NAME, "source_url": SOURCE_URL,
        "expires_at": last.astimezone(timezone.utc)}}
