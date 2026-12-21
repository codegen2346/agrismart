import { useEffect, useMemo, useState } from 'react';

// Live Open-Meteo weather for the farm's region (or device GPS when enabled).
// The request, parameters and refresh interval are unchanged from the original
// WeatherAdvisory implementation; they now live here so the Dashboard and the
// Weather page show the same live data.
export const towns = {
  punjab_plains: [
    "Ludhiana", "Punjab",
    30.901, 75.857
  ],
  deccan_plateau: [
    "Hyderabad", "Telangana",
    17.385, 78.487
  ],
  coastal_south: [
    "Srikakulam", "Andhra Pradesh",
    18.297, 83.897
  ],
  central_india: [
    "Bhopal", "Madhya Pradesh",
    23.260, 77.413
  ],
  eastern_deltas: [
    "Kolkata", "West Bengal",
    22.573, 88.364
  ]
};

export const reading = (value, unit) =>
  Number.isFinite(value) ? `${value}${unit}` : "Unavailable";

export default function useLiveWeather(farmProfile) {
  const id = farmProfile?.regionId;
  const gps = farmProfile?.weatherGPS;
  const gpsKey = gps ? gps.join(',') : '';
  // A signed-in farmer's registered district (geocoded) is preferred over the region's sample town.
  const registered = farmProfile?.weatherPlace;
  const regKey = registered ? registered.join(',') : '';
  const town = useMemo(
    () => (gps ? ['Device location', gps.join(', '), ...gps] : registered || towns[id]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, gpsKey, regKey]
  );
  const supported = Array.isArray(town);
  const place = useMemo(() => {
    if (!supported) return null;
    const [name, admin1, latitude, longitude] = town;
    return { name, admin1, latitude, longitude };
  }, [town, supported]);

  const [weather, setWeather] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!place) return;
    const controller = new AbortController();
    let active = true;
    async function loadWeather() {
      setLoading(true);
      setError("");
      setWeather(null);
      try {
        const params = new URLSearchParams({
          latitude: place.latitude,
          longitude: place.longitude,
          current: "temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m",
          daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,et0_fao_evapotranspiration",
          timezone: "Asia/Kolkata",
          forecast_days: 5
        });
        const res = await fetch(
          "https://api.open-meteo.com/v1/forecast?" + params,
          {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(15000)
            ]),
            cache: "no-store"
          }
        );
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!data.current || data.daily?.time?.length !== 5) {
          throw new Error();
        }
        if (active) setWeather(data);
      } catch {
        if (active) {
          setError("Weather unavailable. Please retry.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadWeather();
    const timer = setInterval(loadWeather, 900000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, [place, refresh]);

  return {
    supported,
    isGps: !!gps,
    place,
    weather,
    error,
    loading,
    refresh: () => setRefresh((v) => v + 1)
  };
}

/** Icon choice for a day, from its peak precipitation probability (display only). */
export const kindForRain = (p) =>
  !Number.isFinite(p) ? 'partly' : p >= 60 ? 'rain' : p >= 30 ? 'showers' : p >= 15 ? 'partly' : 'sun';

/** Day-level planning text — same thresholds and wording as the original Weather page. */
export const planningText = (rain) =>
  !Number.isFinite(rain)
    ? "Precipitation probability unavailable."
    : rain >= 60
    ? `Peak precipitation chance is ${rain}%. Check hourly forecasts before scheduling field work.`
    : `Peak precipitation chance is ${rain}%. Check soil moisture before deciding on irrigation.`;
