import React from 'react';
import { CloudSun, Thermometer, Droplets, Wind, AlertOctagon, Sun, Volume2, ShieldAlert, CheckCircle2, CloudRain } from 'lucide-react';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';

export default function WeatherAdvisory({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const currentWeather = {
    temp: 27,
    feelsLike: 29,
    humidity: 65,
    windSpeed: 8,
    precipitation: 15,
    uvIndex: 6,
    condition: 'Partly Cloudy',
    evapotranspiration: 4.2 // mm/day
  };

  const forecast5Day = [
    { day: 'Today', tempMax: 28, tempMin: 19, rainProb: 15, icon: '⛅', desc: 'Partly Cloudy' },
    { day: 'Tomorrow', tempMax: 29, tempMin: 20, rainProb: 75, icon: '🌧️', desc: 'Moderate Rain Warning' },
    { day: 'Day 3', tempMax: 26, tempMin: 18, rainProb: 40, icon: '🌦️', desc: 'Scattered Showers' },
    { day: 'Day 4', tempMax: 30, tempMin: 21, rainProb: 10, icon: '☀️', desc: 'Sunny & Bright' },
    { day: 'Day 5', tempMax: 31, tempMin: 22, rainProb: 5, icon: '☀️', desc: 'Clear Weather' }
  ];

  const advisories = [
    {
      id: 1,
      type: 'warning',
      title: 'Rain Warning in Next 24-36 Hours (75% Probability)',
      action: 'Hold Urea & Nitrogen fertilizer broadcasting immediately to prevent surface runoff losses.',
      icon: CloudRain,
      color: '#f59e0b'
    },
    {
      id: 2,
      type: 'info',
      title: 'Fungal Spore Risk Alert (High Humidity > 65%)',
      action: 'High humidity favors Wheat Stripe Rust and Paddy Blast proliferation. Inspect crop leaves daily.',
      icon: ShieldAlert,
      color: '#0284c7'
    },
    {
      id: 3,
      type: 'success',
      title: 'Optimal Spray Window Open Today (Wind Speed < 10 km/h)',
      action: 'Low wind velocity permits safe pesticide and bio-agent foliar sprays without spray drift.',
      icon: CheckCircle2,
      color: '#10b981'
    }
  ];

  const handleListenWeather = () => {
    const text = `Current temperature in ${farmProfile.locationName} is ${currentWeather.temp} degrees Celsius with ${currentWeather.humidity} percent humidity. Notice: Moderate rain expected tomorrow. Please hold nitrogen fertilizer application today.`;
    speakText(text, currentLang);
  };

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      
      {/* Top Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(6, 78, 59, 0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <CloudSun size={24} style={{ color: '#f59e0b' }} />
              Agrometeorological Weather & Action Advisories
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Hyper-local agricultural weather forecasts, spray safety indices & precipitation risk alerts for <strong>{farmProfile.locationName}</strong>.
            </p>
          </div>
          <button className="btn btn-accent" onClick={handleListenWeather}>
            <Volume2 size={18} />
            {t.voice.listen}
          </button>
        </div>
      </div>

      {/* Current Weather Cards Grid */}
      <div className="grid-4" style={{ marginBottom: '20px' }}>
        
        <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(245, 158, 11, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b' }}>
            <Thermometer size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Temperature</span>
            <div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{currentWeather.temp}°C</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Feels like {currentWeather.feelsLike}°C</span>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(2, 132, 199, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0284c7' }}>
            <Droplets size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Relative Humidity</span>
            <div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{currentWeather.humidity}%</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Moist atmosphere</span>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}>
            <Wind size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Wind Velocity</span>
            <div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{currentWeather.windSpeed} km/h</div>
            <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Ideal Spray Wind</span>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(139, 92, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8b5cf6' }}>
            <Sun size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Evapotranspiration</span>
            <div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{currentWeather.evapotranspiration} mm/d</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Water Loss Rate</span>
          </div>
        </div>

      </div>

      {/* Main Content Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '20px' }}>
        
        {/* Advisories Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '1.15rem' }}>Live Agricultural Weather Action Advisories</h3>

          {advisories.map((adv) => {
            const IconComp = adv.icon;
            return (
              <div
                key={adv.id}
                className="glass-card"
                style={{
                  padding: '18px 20px',
                  borderLeft: `5px solid ${adv.color}`,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '16px'
                }}
              >
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: `${adv.color}20`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: adv.color,
                  flexShrink: 0
                }}>
                  <IconComp size={22} />
                </div>
                <div>
                  <h4 style={{ fontSize: '1.05rem', margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
                    {adv.title}
                  </h4>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: 0 }}>
                    {adv.action}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* 5-Day Forecast Widget */}
        <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CloudSun size={20} style={{ color: '#f59e0b' }} />
            5-Day Farm Forecast
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {forecast5Day.map((fc, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: i === 0 ? 'var(--bg-tertiary)' : 'transparent',
                  border: '1px solid var(--border-color)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '1.6rem' }}>{fc.icon}</span>
                  <div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>{fc.day}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{fc.desc}</div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700 }}>
                    {fc.tempMax}° / <span style={{ color: 'var(--text-muted)' }}>{fc.tempMin}°C</span>
                  </div>
                  <span className={`badge ${fc.rainProb > 50 ? 'badge-warning' : 'badge-success'}`} style={{ fontSize: '0.65rem' }}>
                    {fc.rainProb}% Rain
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
