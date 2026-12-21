import React from 'react';
import { Thermometer, Droplets, Wind, Sun, CloudRain, MapPin, Bell, CalendarDays, Gauge } from 'lucide-react';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import { CURRENT_WEATHER, FORECAST_5_DAY, WEATHER_ADVISORIES } from '../data/weatherData';
import { PageHeader, ListenButton, WeatherIcon, TONE } from './ui';

export default function WeatherAdvisory({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const currentWeather = CURRENT_WEATHER;
  const forecast5Day = FORECAST_5_DAY;
  const advisories = WEATHER_ADVISORIES;

  const handleListenWeather = () => {
    const text = `Current temperature in ${farmProfile.locationName} is ${currentWeather.temp} degrees Celsius with ${currentWeather.humidity} percent humidity. Notice: Moderate rain expected tomorrow. Please hold nitrogen fertilizer application today.`;
    speakText(text, currentLang);
  };

  const metrics = [
    { icon: Thermometer, label: 'Feels like', value: `${currentWeather.feelsLike}°C`, sub: `Actual ${currentWeather.temp}°C`, tile: 'orange' },
    { icon: Droplets, label: 'Humidity', value: `${currentWeather.humidity}%`, sub: 'Moist atmosphere', tile: 'water' },
    { icon: Wind, label: 'Wind', value: `${currentWeather.windSpeed} km/h`, sub: 'Ideal for spraying', tile: '' },
    { icon: CloudRain, label: 'Rain today', value: `${currentWeather.precipitation}%`, sub: 'Chance of rain', tile: 'water' },
    { icon: Gauge, label: 'Evapotranspiration', value: `${currentWeather.evapotranspiration} mm/day`, sub: 'Water loss rate', tile: 'neutral' },
    { icon: Sun, label: 'UV index', value: `${currentWeather.uvIndex}`, sub: currentWeather.uvIndex >= 6 ? 'High — protect workers' : 'Moderate', tile: 'orange' }
  ];

  const maxTemp = Math.max(...forecast5Day.map((f) => f.tempMax));
  const minTemp = Math.min(...forecast5Day.map((f) => f.tempMin));

  return (
    <div className="page">
      <PageHeader
        eyebrow="Weather & alerts"
        title="Farm weather"
        description={`Local forecast, spray windows and rainfall risk for ${farmProfile.locationName}.`}
        actions={<ListenButton onClick={handleListenWeather} label={t.voice.listen} />}
      />

      {/* Current conditions */}
      <section className="card" style={{ overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 320px) minmax(0, 1fr)' }} className="weather-now">
          <div style={{ padding: 28, background: 'var(--forest)', color: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 24 }}>
            <div className="row" style={{ gap: 6, fontSize: '0.82rem', color: 'rgba(255,255,255,0.75)' }}>
              <MapPin size={14} /> {farmProfile.locationName.split('(')[0].trim()}
            </div>
            <div>
              <WeatherIcon kind="partly" size={44} style={{ color: '#F2C487' }} />
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '4rem', fontWeight: 800, letterSpacing: '-0.05em', lineHeight: 1, marginTop: 12 }} className="tnum">
                {currentWeather.temp}°
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 600, marginTop: 6 }}>{currentWeather.condition}</div>
              <div style={{ fontSize: '0.84rem', color: 'rgba(255,255,255,0.7)' }}>
                High {forecast5Day[0].tempMax}° · Low {forecast5Day[0].tempMin}°
              </div>
            </div>
          </div>

          <div className="grid-3 keep-2" style={{ gap: 0 }}>
            {metrics.map((m, i) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.label}
                  style={{
                    padding: '20px 22px',
                    borderLeft: '1px solid var(--line)',
                    borderTop: i >= 3 ? '1px solid var(--line)' : 0
                  }}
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

      {/* Forecast */}
      <section className="card">
        <div className="card-head">
          <h3><CalendarDays size={18} /> 5-day forecast</h3>
          <span className="sub">Temperature range {minTemp}°–{maxTemp}°C</span>
        </div>
        <div className="forecast-row">
          {forecast5Day.map((fc, i) => (
            <div key={fc.day} className={`forecast-day ${i === 0 ? 'today' : ''}`}>
              <div className="d">{fc.day}</div>
              <WeatherIcon kind={fc.kind} size={30} style={{ color: fc.rainProb > 50 ? 'var(--water)' : 'var(--orange-700)' }} />
              <div className="t tnum" style={{ fontSize: '1rem' }}>
                {fc.tempMax}° <span>/ {fc.tempMin}°</span>
              </div>
              <div className="muted" style={{ fontSize: '0.76rem', minHeight: 34, lineHeight: 1.35 }}>{fc.desc}</div>
              <div className="rain-bar">
                <div className="meter" style={{ height: 5 }}>
                  <span style={{ width: `${fc.rainProb}%`, background: fc.rainProb > 50 ? 'var(--water)' : 'var(--line-strong)' }} />
                </div>
                <div style={{ fontSize: '0.74rem', marginTop: 5, fontWeight: 600, color: fc.rainProb > 50 ? 'var(--water)' : 'var(--muted)' }}>
                  {fc.rainProb}% rain
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Farming alerts */}
      <section className="card">
        <div className="card-head">
          <h3><Bell size={18} /> Farming alerts</h3>
          <span className="sub">{advisories.length} active</span>
        </div>
        <div className="list">
          {advisories.map((adv) => {
            const IconComp = adv.icon;
            const tone = TONE[adv.type] || TONE.info;
            return (
              <div key={adv.id} className="list-row" style={{ alignItems: 'flex-start', padding: '18px 22px' }}>
                <div className={`icon-tile ${tone.tile}`}><IconComp size={20} /></div>
                <div className="grow">
                  <div className="row wrap" style={{ gap: 8 }}>
                    <span className="title" style={{ fontSize: '0.96rem' }}>{adv.title}</span>
                  </div>
                  <p className="ink-2" style={{ fontSize: '0.9rem', marginTop: 4 }}>{adv.action}</p>
                </div>
                <span className={`badge ${tone.badge} hide-sm`}>{tone.label}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
