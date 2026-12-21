import React from 'react';
import { CloudSun, Thermometer, Droplets, CloudRain, RefreshCw, Loader2 } from 'lucide-react';

const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString() : '—');

export default function EnvironmentPanel({ ct, form, setField, errors, climate, forecast, onRetry }) {
  const set = (k) => (e) => setField(k, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  const s = climate.data?.summary;
  const statusLabel = climate.data ? (ct.env[climate.data.cache_status] || climate.data.cache_status) : '';
  return (
    <div className="crop-section">
      <h3 className="crop-h3"><CloudSun size={18} /> {ct.sections.env}</h3>
      <label className="crop-check">
        <input type="checkbox" checked={!!form.manualClimate} onChange={set('manualClimate')} /> {ct.f.manualClimate}
      </label>

      {form.manualClimate ? (
        <div className="crop-grid-fields">
          {[['temperature', ct.f.temperature, '0.1'], ['humidity', ct.f.humidity, '1'],
            ['annualRainfall', ct.f.annualRain, '10'], ['seasonRainfall', ct.f.seasonRain, '10']].map(([k, label, step]) => (
            <div className="form-group" key={k}>
              <label className="form-label" htmlFor={k}>{label}</label>
              <input id={k} className="form-control" type="number" step={step} inputMode="decimal" value={form[k]} onChange={set(k)} />
              {errors[k] && <span className="crop-error" role="alert">{ct.err[errors[k]]}</span>}
            </div>
          ))}
          <p className="crop-hint">{ct.env.manual}</p>
        </div>
      ) : (
        <>
          <h4 className="crop-h4">{ct.env.historical}</h4>
          {!form.latitude && <p className="crop-hint">{ct.env.needLocation}</p>}
          {climate.loading && <p className="crop-hint" role="status"><Loader2 size={16} className="crop-spin" /> {ct.env.loading}</p>}
          {climate.error && (
            <p className="crop-error" role="alert">{ct.env.failed}
              <button type="button" className="btn btn-secondary crop-touch" onClick={onRetry} style={{ marginLeft: 8 }}>
                <RefreshCw size={16} /> {ct.env.retry}
              </button>
            </p>
          )}
          {s && (
            <>
              <div className="crop-metrics">
                <div><Thermometer size={16} /><span>{ct.env.seasonTemp}</span><strong>{s.season_mean_temp_c ?? '—'}°C</strong></div>
                <div><Droplets size={16} /><span>{ct.env.seasonHumidity}</span><strong>{s.season_mean_humidity_pct ?? '—'}%</strong></div>
                <div><CloudRain size={16} /><span>{ct.env.seasonRain}</span><strong>{s.season_rainfall_mm} mm</strong></div>
                <div><CloudRain size={16} /><span>{ct.env.annualRain}</span><strong>{s.annual_rainfall_mm} mm</strong></div>
              </div>
              <p className="crop-hint">
                {ct.env.source}: {climate.data.source} · {ct.env.period}: {climate.data.period} · {ct.env.status}: {statusLabel}
                {' · '}{ct.env.updated}: {fmtTime(climate.data.cached_at || climate.data.fetched_at)}
              </p>
            </>
          )}
        </>
      )}

      {forecast.data && (
        <>
          <h4 className="crop-h4">{ct.env.forecast}</h4>
          <div className="crop-forecast">
            {forecast.data.daily.map((d) => (
              <div key={d.date}>
                <span>{new Date(d.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</span>
                <strong>{Math.round(d.temp_max_c)}° / {Math.round(d.temp_min_c)}°</strong>
                <span>{d.precipitation_mm} mm · {d.precipitation_probability_pct ?? '—'}%</span>
              </div>
            ))}
          </div>
          {forecast.data.warnings.map((w, i) => <p key={i} className="crop-warn">⚠ {w.date}: {w.text}</p>)}
          <p className="crop-hint">
            {ct.env.forecastNote} {ct.env.source}: {forecast.data.source} · {ct.env.status}: {ct.env[forecast.data.cache_status] || forecast.data.cache_status}
            {' · '}{ct.env.updated}: {fmtTime(forecast.data.cached_at || forecast.data.fetched_at)}
          </p>
        </>
      )}
    </div>
  );
}
