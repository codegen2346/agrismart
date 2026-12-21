import React, { useState, useEffect } from "react";
import { CloudSun, Thermometer, Droplets, Wind, Volume2 } from "lucide-react";
import { speakText } from "../utils/speech";

const towns = {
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
export default function WeatherAdvisory({
  farmProfile,
  currentLang
}) {
  const id = farmProfile?.regionId;
  const gps = farmProfile?.weatherGPS;
  const town = gps
    ? ['Device location', gps.join(', '), ...gps]
    : towns[id];
  if (!Array.isArray(town)) {
    return <p>Select a supported farm region.</p>;
  }
  return (
    <RegionalWeather
      key={gps ? 'gps'+gps.join(',') : id}
      town={town}
      currentLang={currentLang}
    />
  );
}
function RegionalWeather({ town, currentLang }) {
  const [place] = useState(() => {
    const [name, admin1, latitude, longitude] = town;
    return {
      name,
      admin1,
      latitude,
      longitude
    };
  });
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
  const c = weather?.current;
  const d = weather?.daily;
  const reading = (value, unit) =>
    Number.isFinite(value) ? `${value}${unit}` : "Unavailable";
  const cards = c ? [
    {
      title: "Temperature",
      value: reading(c.temperature_2m, "°C"),
      icon: Thermometer
    },
    {
      title: "Humidity",
      value: reading(c.relative_humidity_2m, "%"),
      icon: Droplets
    },
    {
      title: "Wind Speed",
      value: reading(c.wind_speed_10m, " km/h"),
      icon: Wind
    },
    {
      title: "Reference ET₀",
      value: reading(d.et0_fao_evapotranspiration?.[0], " mm/day"),
      icon: CloudSun
    }
  ] : [];
  function listen() {
    if (!c) return;
    const text = `Weather in ${place.name}.
      Temperature ${reading(c.temperature_2m," degrees Celsius")}.
      Humidity ${reading(c.relative_humidity_2m," percent")}.
      Wind speed ${reading(c.wind_speed_10m," kilometres per hour")}.
      Tomorrow's peak precipitation probability is
      ${reading(d.precipitation_probability_max?.[1]," percent")}.`;
    speakText(text, currentLang);
  }
  return (
    <div style={{padding:16}}>
      <div className="glass-panel" style={{padding:20}}>
        <h2><CloudSun size={24}/> Agricultural Weather</h2>
        <p>
    {town[0] === 'Device location'
      ? 'GPS active. Forecast for your last detected position. Select Use region to switch back.'
      : 'Regional forecast. Select GPS at your farm for local weather.'}
  </p>
  {loading && <p role="status">Loading weather...</p>}
        {error && <p role="alert" style={{color:"#dc2626"}}>
          {error}
        </p>}
        {place && (
          <div style={{marginTop:15}}>
            <strong>{place.name}, {place.admin1}</strong>
            <button className="btn"
              onClick={() => setRefresh(v => v+1)}>
              Refresh
            </button>
          </div>
        )}
      </div>
      {weather && (
        <>
          <p>
            Weather model time: {c.time.replace("T"," ")} IST
          </p>
          <button className="btn btn-accent" onClick={listen}>
            <Volume2 size={18}/> Listen
          </button>
          <div style={{
            display:"grid",
            gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",
            gap:16, marginTop:20
          }}>
            {cards.map(({title,value,icon:Icon}) => (
              <div key={title} className="glass-card"
                style={{padding:20}}>
                <Icon size={25} color="#16a34a"/>
                <p>{title}</p>
                <h2>{value}</h2>
              </div>
            ))}
          </div>
          <div className="glass-panel"
            style={{padding:20,marginTop:20}}>
            <h3>5-Day Weather Forecast</h3>
            {d.time.map((date,i) => (
              <div key={date} style={{
                display:"flex",
                justifyContent:"space-between",
                flexWrap:"wrap",
                gap:10,
                padding:"15px 0",
                borderBottom:"1px solid var(--border-color)"
              }}>
                <strong>
                  {new Date(date+"T12:00:00").toLocaleDateString(
                    "en-IN",
                    {weekday:"short",day:"numeric",month:"short"}
                  )}
                </strong>
                <span>
                  {reading(d.temperature_2m_max?.[i],"°C")}
                  {" / "}
                  {reading(d.temperature_2m_min?.[i],"°C")}
                </span>
                <span style={{color:"#0284c7"}}>
                  {reading(d.precipitation_probability_max?.[i],"%")}
                  {" "}peak precipitation chance
                </span>
              </div>
            ))}
          </div>
          <div className="glass-panel"
            style={{padding:20,marginTop:20}}>
            <h3>Weather-Based Farm Planning</h3>
            {d.time.slice(0,2).map((date,i) => {
              const rain = d.precipitation_probability_max?.[i];
              return (
                <div key={date} style={{marginBottom:15}}>
                  <strong>{i===0?"Today":"Tomorrow"}</strong>
                  <p>
                    {!Number.isFinite(rain)
                      ? "Precipitation probability unavailable."
                      : rain >= 60
                      ? `Peak precipitation chance is ${rain}%. Check hourly forecasts before scheduling field work.`
                      : `Peak precipitation chance is ${rain}%. Check soil moisture before deciding on irrigation.`}
                  </p>
                </div>
              );
            })}
            <small>
              Forecast estimates may change. Verify local
              conditions before making farming decisions.
            </small>
          </div>
        </>
      )}
      <p style={{marginTop:20}}>
        Weather data by{" "}
        <a href="https://open-meteo.com/"
          target="_blank" rel="noreferrer">
          Open-Meteo
        </a>
      </p>
    </div>
  );
}