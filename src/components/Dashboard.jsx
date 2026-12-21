import React from 'react';
import {
  MapPin,
  Droplets,
  Wind,
  CloudRain,
  Sun,
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Printer,
  Settings,
  Sprout,
  ScanLine,
  CloudSun,
  FlaskConical,
  TrendingUp,
  Landmark,
  BarChart3,
  History,
  Loader2,
  AlertTriangle
} from 'lucide-react';
import { SOIL_TYPES } from '../data/agriData';
import useLiveWeather, { reading, kindForRain, planningText } from '../hooks/useLiveWeather';
import { WeatherIcon } from './ui';
import heroPhoto from '../assets/photos/wheat-rows.jpg';

const SHORTCUTS = [
  { id: 'cropRec', title: 'Crop Recommendation', desc: 'Best crops for your soil & season', icon: Sprout, tone: '' },
  { id: 'disease', title: 'Disease Detection', desc: 'Scan a leaf photo for diseases', icon: ScanLine, tone: 'danger' },
  { id: 'weather', title: 'Weather & Alerts', desc: '5-day forecast & spray windows', icon: CloudSun, tone: 'water' },
  { id: 'irrigation', title: 'Irrigation Advisor', desc: 'How much water, and when', icon: Droplets, tone: 'water' },
  { id: 'fertilizer', title: 'Fertilizer & Pest', desc: 'Bag-wise dosage & pest control', icon: FlaskConical, tone: 'orange' },
  { id: 'market', title: 'Market Prices', desc: 'Today’s mandi rates near you', icon: TrendingUp, tone: '' },
  { id: 'schemes', title: 'Government Schemes', desc: 'Subsidies, insurance & support', icon: Landmark, tone: 'neutral' },
  { id: 'harvest', title: 'Harvest Tracker', desc: 'Yields & profit by season', icon: BarChart3, tone: 'orange' }
];

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const timeAgo = (date) => {
  const s = Math.round((Date.now() - date.getTime()) / 1000);
  if (s < 45) return 'Just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return `${h} hr ago`;
};

export default function Dashboard({ currentUser, farmProfile, mandiPrices, setActiveTab, activities = [], onOpenSoilCard }) {
  const firstName = (currentUser?.name || 'Farmer').split(' ')[0];
  const location = farmProfile.locationName;
  const soil = SOIL_TYPES.find((s) => s.id === farmProfile.soilType);
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const { weather, error: weatherError, loading: weatherLoading, place, refresh: refreshWeather } = useLiveWeather(farmProfile);
  const wc = weather?.current;
  const wd = weather?.daily;
  const rainToday = wd?.precipitation_probability_max?.[0];
  const rainTomorrow = wd?.precipitation_probability_max?.[1];
  const headline = wd
    ? {
        title: `Tomorrow: ${reading(rainTomorrow, '%')} peak chance of rain`,
        action: planningText(rainTomorrow)
      }
    : null;
  const dayLabel = (date, i) =>
    i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : new Date(date + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short' });
  const marketPreview = mandiPrices.slice(0, 5);
  const initials = (currentUser?.name || 'F').split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  return (
    <div className="page">
      {/* Welcome */}
      <section className="photo-card" style={{ padding: '32px 32px 28px' }}>
        <img src={heroPhoto} alt="" />
        <div style={{ maxWidth: 620 }}>
          <div style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.75)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span>{today}</span>
            <span style={{ opacity: 0.5 }}>•</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <MapPin size={13} /> {location}
            </span>
          </div>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)', fontWeight: 800, letterSpacing: '-0.03em', marginTop: 10 }}>
            {greeting()}, {firstName}.
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.82)', marginTop: 6, fontSize: '0.98rem' }}>
            Here’s what matters on your {farmProfile.landAcres}-acre farm this {farmProfile.season} season.
          </p>

          {headline && (
          <div
            style={{
              marginTop: 22,
              display: 'flex',
              gap: 12,
              alignItems: 'flex-start',
              padding: '14px 16px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.16)',
              backdropFilter: 'blur(4px)'
            }}
          >
            <CloudRain size={20} style={{ color: '#F2C487', flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: '0.9rem' }}>
              <strong style={{ display: 'block' }}>{headline.title}</strong>
              <span style={{ color: 'rgba(255,255,255,0.8)' }}>{headline.action}</span>
            </div>
          </div>
          )}

          <div className="row wrap" style={{ marginTop: 20 }}>
            <button className="btn btn-accent" onClick={() => setActiveTab('disease')}>
              <ScanLine size={17} /> Scan a crop leaf
            </button>
            <button
              className="btn"
              style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.25)' }}
              onClick={() => setActiveTab('cropRec')}
            >
              Get crop advice <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>

      <div className="split-aside">
        {/* ---------------- Main column ---------------- */}
        <div className="stack">
          {/* Weather overview */}
          <section className="card">
            <div className="card-head">
              <h3><CloudSun size={18} /> Weather today</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setActiveTab('weather')}>
                Forecast & alerts <ArrowRight size={14} />
              </button>
            </div>

            {!weather && (
              <div className="empty" role={weatherError ? 'alert' : 'status'}>
                {weatherError ? (
                  <>
                    <AlertTriangle size={20} /> {weatherError}
                    <button className="btn btn-secondary btn-sm" onClick={refreshWeather}>Retry</button>
                  </>
                ) : (
                  <><Loader2 size={20} className="spin" /> {weatherLoading ? 'Loading live weather…' : 'Weather unavailable.'}</>
                )}
              </div>
            )}

            {weather && (
              <>
                <div className="card-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 220 }}>
                    <div className="icon-tile lg orange">
                      <WeatherIcon kind={kindForRain(rainToday)} size={26} />
                    </div>
                    <div>
                      <div className="stat-hero">{reading(wc.temperature_2m, '°C')}</div>
                      <div className="muted" style={{ fontSize: '0.86rem' }}>
                        Feels like {reading(wc.apparent_temperature, '°')} · {place?.name}
                      </div>
                    </div>
                  </div>

                  <div className="grid-3" style={{ flex: 1, minWidth: 260, gap: 10, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                    <div className="panel-sunken" style={{ padding: '12px 14px' }}>
                      <div className="stat-label row" style={{ gap: 6 }}><Droplets size={14} /> Humidity</div>
                      <div className="stat-value" style={{ fontSize: '1.2rem' }}>{reading(wc.relative_humidity_2m, '%')}</div>
                    </div>
                    <div className="panel-sunken" style={{ padding: '12px 14px' }}>
                      <div className="stat-label row" style={{ gap: 6 }}><Wind size={14} /> Wind</div>
                      <div className="stat-value" style={{ fontSize: '1.2rem' }}>{reading(wc.wind_speed_10m, '')}<small>km/h</small></div>
                    </div>
                    <div className="panel-sunken" style={{ padding: '12px 14px' }}>
                      <div className="stat-label row" style={{ gap: 6 }}><CloudRain size={14} /> Rain chance</div>
                      <div className="stat-value" style={{ fontSize: '1.2rem' }}>{reading(rainToday, '%')}</div>
                    </div>
                  </div>
                </div>

                <div className="forecast-row" style={{ borderTop: '1px solid var(--line)' }}>
                  {wd.time.map((date, i) => {
                    const rain = wd.precipitation_probability_max?.[i];
                    const wet = Number.isFinite(rain) && rain > 50;
                    return (
                      <div key={date} className={`forecast-day ${i === 0 ? 'today' : ''}`} style={{ padding: '14px 8px' }}>
                        <div className="d">{dayLabel(date, i)}</div>
                        <WeatherIcon kind={kindForRain(rain)} size={22} style={{ color: wet ? 'var(--water)' : 'var(--orange-700)' }} />
                        <div className="t tnum" style={{ fontSize: '0.88rem' }}>
                          {reading(wd.temperature_2m_max?.[i], '°')} <span>{reading(wd.temperature_2m_min?.[i], '°')}</span>
                        </div>
                        <div style={{ fontSize: '0.72rem', color: wet ? 'var(--water)' : 'var(--muted)', fontWeight: 600 }}>
                          {reading(rain, '%')} rain
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {/* Quick access */}
          <section>
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h3 style={{ fontSize: '1rem' }}>Quick access</h3>
            </div>
            <div className="grid-4 keep-2">
              {SHORTCUTS.map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.id}
                    className="card card-interactive"
                    onClick={() => setActiveTab(s.id)}
                    style={{ padding: 16, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 12, color: 'var(--ink)' }}
                  >
                    <div className={`icon-tile sm ${s.tone}`}><Icon size={18} /></div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', lineHeight: 1.3 }}>{s.title}</div>
                      <div className="muted" style={{ fontSize: '0.78rem', marginTop: 3, lineHeight: 1.4 }}>{s.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Market overview */}
          <section className="card">
            <div className="card-head">
              <h3><TrendingUp size={18} /> Mandi prices today</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setActiveTab('market')}>
                All {mandiPrices.length} markets <ArrowRight size={14} />
              </button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Commodity</th>
                    <th className="hide-sm">Mandi</th>
                    <th className="num">Modal price</th>
                    <th className="num">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {marketPreview.map((m, i) => (
                    <tr key={`${m.crop}-${m.mandi}-${i}`}>
                      <td>
                        <div className="cell-main">{m.crop}</div>
                        <div className="cell-sub show-sm">{m.mandi}</div>
                      </td>
                      <td className="hide-sm muted">{m.mandi}</td>
                      <td className="num">
                        <strong>₹{m.modalPrice.toLocaleString('en-IN')}</strong>
                        <span className="muted" style={{ fontSize: '0.76rem' }}> /qtl</span>
                      </td>
                      <td className="num">
                        <span className={`trend ${m.trend === 'up' ? 'up' : m.trend === 'down' ? 'down' : 'flat'}`}>
                          {m.trend === 'up' ? <ArrowUpRight size={14} /> : m.trend === 'down' ? <ArrowDownRight size={14} /> : <Minus size={14} />}
                          {m.changePct > 0 ? `+${m.changePct}` : m.changePct}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* ---------------- Right rail ---------------- */}
        <aside className="stack">
          {/* Farmer profile + farm info */}
          <section className="card">
            <div className="card-body" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div className="avatar avatar-lg">{initials}</div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{currentUser?.name}</div>
                <div className="muted" style={{ fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  Farmer · {currentUser?.email}
                </div>
              </div>
            </div>
            <div style={{ padding: '0 22px 6px' }}>
              <div className="kv"><span>Location</span><strong style={{ maxWidth: '60%' }}>{location.split('(')[0].trim()}</strong></div>
              <div className="kv"><span>Soil</span><strong>{soil ? soil.name : farmProfile.soilType}</strong></div>
              <div className="kv"><span>Land</span><strong>{farmProfile.landAcres} acres</strong></div>
              <div className="kv"><span>Season</span><strong>{farmProfile.season}</strong></div>
            </div>
            <div style={{ padding: '10px 22px 18px' }}>
              <div className="stat-label" style={{ marginBottom: 8 }}>Soil nutrients (kg/ha)</div>
              <div className="grid-4" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {[
                  ['N', farmProfile.npk.n],
                  ['P', farmProfile.npk.p],
                  ['K', farmProfile.npk.k],
                  ['pH', farmProfile.npk.ph]
                ].map(([k, v]) => (
                  <div key={k} className="panel-sunken" style={{ padding: '8px 6px', textAlign: 'center' }}>
                    <div className="muted" style={{ fontSize: '0.7rem', fontWeight: 600 }}>{k}</div>
                    <div className="tnum" style={{ fontWeight: 700, fontSize: '0.95rem' }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="card-foot row" style={{ gap: 8 }}>
              <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => setActiveTab('settings')}>
                <Settings size={14} /> Edit farm
              </button>
              <button className="btn btn-soft btn-sm" style={{ flex: 1 }} onClick={onOpenSoilCard}>
                <Printer size={14} /> Soil card
              </button>
            </div>
          </section>

          {/* Today's advisory */}
          <section className="card">
            <div className="card-head">
              <h3><Sun size={18} /> Today’s advisory</h3>
            </div>
            <div className="list">
              {wd ? (
                wd.time.slice(0, 2).map((date, i) => {
                  const rain = wd.precipitation_probability_max?.[i];
                  const wet = Number.isFinite(rain) && rain >= 60;
                  return (
                    <div key={date} className="list-row" style={{ alignItems: 'flex-start' }}>
                      <div className={`icon-tile sm ${wet ? 'water' : ''}`}>{wet ? <CloudRain size={17} /> : <CloudSun size={17} />}</div>
                      <div className="grow">
                        <div className="title" style={{ fontSize: '0.86rem', lineHeight: 1.35 }}>{i === 0 ? 'Today' : 'Tomorrow'}</div>
                        <div className="meta" style={{ marginTop: 4, lineHeight: 1.45 }}>{planningText(rain)}</div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="empty">Advice appears once live weather loads.</div>
              )}
              <div className="list-row" style={{ alignItems: 'flex-start' }}>
                <div className="icon-tile sm orange"><Sprout size={17} /></div>
                <div className="grow">
                  <div className="title" style={{ fontSize: '0.86rem', lineHeight: 1.35 }}>Plan your next crop</div>
                  <div className="meta" style={{ marginTop: 4, lineHeight: 1.45 }}>
                    Get ranked crop suggestions for your {soil ? soil.name.toLowerCase() : 'soil'} this {farmProfile.season} season.
                  </div>
                  <button className="btn btn-ghost btn-sm" style={{ marginTop: 6, paddingLeft: 0 }} onClick={() => setActiveTab('cropRec')}>
                    Open Crop Recommendation <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Recent activity */}
          <section className="card">
            <div className="card-head">
              <h3><History size={18} /> Recent activity</h3>
              <span className="sub">This session</span>
            </div>
            {activities.length === 0 ? (
              <div className="empty">No activity yet.</div>
            ) : (
              <div style={{ padding: '14px 22px 18px' }}>
                {activities.slice(0, 6).map((a, i, arr) => (
                  <div key={a.id} style={{ display: 'flex', gap: 12, position: 'relative', paddingBottom: i === arr.length - 1 ? 0 : 14 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <span style={{ width: 9, height: 9, borderRadius: '50%', marginTop: 6, background: i === 0 ? 'var(--green)' : 'var(--line-strong)', flexShrink: 0 }} />
                      {i !== arr.length - 1 && <span style={{ flex: 1, width: 1, background: 'var(--line)', marginTop: 4 }} />}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 500 }}>{a.text}</div>
                      <div className="muted" style={{ fontSize: '0.74rem' }}>{timeAgo(a.at)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
