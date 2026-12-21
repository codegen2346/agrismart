import React from 'react';
import { Thermometer, Droplets, Wind, CloudSun, CloudRain, MapPin, CalendarDays, Gauge, RefreshCw, Navigation, ClipboardList, AlertTriangle, Loader2, ExternalLink } from 'lucide-react';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import useLiveWeather, { reading, kindForRain, planningText } from '../hooks/useLiveWeather';
import { PageHeader, ListenButton, WeatherIcon } from './ui';

export default function WeatherAdvisory({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const { supported, isGps, place, weather, error, loading, refresh } = useLiveWeather(farmProfile);

  const c = weather?.current;
  const d = weather?.daily;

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

  if (!supported) {
    return (
      <div className="page">
        <PageHeader eyebrow="Weather & alerts" title="Agricultural Weather" />
        <div className="callout"><AlertTriangle size={18} /><div>Select a supported farm region.</div></div>
      </div>
    );
  }

  const metrics = c ? [
    { icon: Thermometer, label: 'Feels like', value: reading(c.apparent_temperature, '°C'), sub: `Actual ${reading(c.temperature_2m, '°C')}`, tile: 'orange' },
    { icon: Droplets, label: 'Humidity', value: reading(c.relative_humidity_2m, '%'), sub: 'Relative humidity', tile: 'water' },
    { icon: Wind, label: 'Wind speed', value: reading(c.wind_speed_10m, ' km/h'), sub: 'At 10 m height', tile: '' },
    { icon: CloudRain, label: 'Rain today', value: reading(d.precipitation_probability_max?.[0], '%'), sub: 'Peak precipitation chance', tile: 'water' },
    { icon: Gauge, label: 'Reference ET₀', value: reading(d.et0_fao_evapotranspiration?.[0], ' mm/day'), sub: 'Crop water loss rate', tile: 'neutral' },
    { icon: CalendarDays, label: 'Tomorrow', value: reading(d.precipitation_probability_max?.[1], '%'), sub: 'Peak precipitation chance', tile: 'water' }
  ] : [];

  const dayLabel = (date, i) =>
    i === 0 ? 'Today' : i === 1 ? 'Tomorrow'
      : new Date(date + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <div className="page">
      <PageHeader
        eyebrow="Weather & alerts"
        title="Agricultural Weather"
        description={
          isGps
            ? 'GPS active. Forecast for your last detected position. Switch back to your region from Settings → Farm details.'
            : `Live regional forecast for ${place.name}, ${place.admin1}. Turn on GPS weather in Settings for your exact farm.`
        }
        actions={
          <>
            <button className="btn btn-secondary" onClick={refresh} disabled={loading}>
              {loading ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />} Refresh
            </button>
            <ListenButton onClick={listen} label={t.voice.listen} />
          </>
        }
      />

      {error && (
        <div className="callout" role="alert" style={{ borderColor: 'var(--danger)', background: 'var(--danger-50)' }}>
          <AlertTriangle size={18} style={{ color: 'var(--danger)' }} />
          <div>{error}</div>
        </div>
      )}

      {loading && !weather && (
        <section className="card">
          <div className="empty" role="status">
            <Loader2 size={22} className="spin" /> Loading weather...
          </div>
        </section>
      )}

      {weather && (
        <>
          {/* Current conditions */}
          <section className="card" style={{ overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 320px) minmax(0, 1fr)' }} className="weather-now">
              <div style={{ padding: 28, background: 'var(--forest)', color: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 24 }}>
                <div className="row" style={{ gap: 6, fontSize: '0.82rem', color: 'rgba(255,255,255,0.75)' }}>
                  {isGps ? <Navigation size={14} /> : <MapPin size={14} />} {place.name}, {place.admin1}
                </div>
                <div>
                  <WeatherIcon kind={kindForRain(d.precipitation_probability_max?.[0])} size={44} style={{ color: '#F2C487' }} />
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: '4rem', fontWeight: 800, letterSpacing: '-0.05em', lineHeight: 1, marginTop: 12 }} className="tnum">
                    {Number.isFinite(c.temperature_2m) ? `${Math.round(c.temperature_2m)}°` : '—'}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'rgba(255,255,255,0.7)', marginTop: 8 }}>
                    High {reading(d.temperature_2m_max?.[0], '°')} · Low {reading(d.temperature_2m_min?.[0], '°')}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.55)', marginTop: 10 }}>
                    Weather model time: {c.time.replace("T", " ")} IST
                  </div>
                </div>
              </div>

              <div className="grid-3 keep-2" style={{ gap: 0 }}>
                {metrics.map((m, i) => {
                  const Icon = m.icon;
                  return (
                    <div
                      key={m.label}
                      style={{ padding: '20px 22px', borderLeft: '1px solid var(--line)', borderTop: i >= 3 ? '1px solid var(--line)' : 0 }}
                      className="weather-metric"
                    >
                      <div className={`icon-tile sm ${m.tile}`}><Icon size={17} /></div>
                      <div className="stat-label" style={{ marginTop: 14 }}>{m.label}</div>
                      <div className="stat-value" style={{ fontSize: '1.3rem' }}>{m.value}</div>
                      <div className="stat-sub">{m.sub}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 5-day forecast */}
          <section className="card">
            <div className="card-head">
              <h3><CalendarDays size={18} /> 5-Day Weather Forecast</h3>
              <span className="sub">Peak precipitation chance per day</span>
            </div>
            <div className="forecast-row">
              {d.time.map((date, i) => {
                const rain = d.precipitation_probability_max?.[i];
                const wet = Number.isFinite(rain) && rain >= 50;
                return (
                  <div key={date} className={`forecast-day ${i === 0 ? 'today' : ''}`}>
                    <div className="d">{dayLabel(date, i)}</div>
                    <WeatherIcon kind={kindForRain(rain)} size={26} style={{ color: wet ? 'var(--water)' : 'var(--orange-700)' }} />
                    <div className="t tnum">
                      {reading(d.temperature_2m_max?.[i], '°')} <span>/ {reading(d.temperature_2m_min?.[i], '°')}</span>
                    </div>
                    <div style={{ width: '100%', maxWidth: 72, height: 4, borderRadius: 4, background: 'var(--beige)', overflow: 'hidden', marginTop: 4 }}>
                      <div style={{ width: `${Number.isFinite(rain) ? rain : 0}%`, height: '100%', background: wet ? 'var(--water)' : 'var(--line-strong)' }} />
                    </div>
                    <div style={{ fontSize: '0.76rem', color: wet ? 'var(--water)' : 'var(--muted)', fontWeight: 600 }}>
                      {reading(rain, '%')} rain
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Farm planning */}
          <section className="card">
            <div className="card-head">
              <h3><ClipboardList size={18} /> Weather-Based Farm Planning</h3>
            </div>
            <div className="list">
              {d.time.slice(0, 2).map((date, i) => {
                const rain = d.precipitation_probability_max?.[i];
                const wet = Number.isFinite(rain) && rain >= 60;
                return (
                  <div key={date} className="list-row" style={{ alignItems: 'flex-start' }}>
                    <div className={`icon-tile sm ${wet ? 'water' : ''}`}>{wet ? <CloudRain size={17} /> : <CloudSun size={17} />}</div>
                    <div className="grow">
                      <div className="title">{i === 0 ? 'Today' : 'Tomorrow'}</div>
                      <div className="meta" style={{ marginTop: 4, fontSize: '0.88rem' }}>{planningText(rain)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="card-foot muted" style={{ fontSize: '0.8rem' }}>
              Forecast estimates may change. Verify local conditions before making farming decisions.
            </div>
          </section>
        </>
      )}

      <p className="muted" style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6 }}>
        Weather data by{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" style={{ color: 'var(--green)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          Open-Meteo <ExternalLink size={12} />
        </a>
      </p>
    </div>
  );
}
