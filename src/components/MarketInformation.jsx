import React, { useState, useMemo } from 'react';
import { MapPin, Search, ArrowUpRight, ArrowDownRight, Minus, Truck, Lightbulb, Store, TrendingUp, BarChart3 } from 'lucide-react';
import { LIVE_MANDI_PRICES } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import { PageHeader, ListenButton, rangeFill } from './ui';
import marketPhoto from '../assets/photos/market-produce.jpg';

const STATES = ['Punjab', 'Haryana', 'Gujarat', 'Delhi', 'Madhya Pradesh', 'Rajasthan', 'Uttar Pradesh', 'Karnataka'];

function Trend({ item }) {
  const cls = item.trend === 'up' ? 'up' : item.trend === 'down' ? 'down' : 'flat';
  return (
    <span className={`trend ${cls}`}>
      {item.trend === 'up' ? <ArrowUpRight size={14} /> : item.trend === 'down' ? <ArrowDownRight size={14} /> : <Minus size={14} />}
      {item.changePct > 0 ? `+${item.changePct}%` : `${item.changePct}%`}
    </span>
  );
}

export default function MarketInformation({ farmProfile, mandiPrices = LIVE_MANDI_PRICES, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [searchCrop, setSearchCrop] = useState('');
  const [selectedState, setSelectedState] = useState('All');
  const [transportDistanceKm, setTransportDistanceKm] = useState(25);

  const filteredPrices = useMemo(() => {
    return mandiPrices.filter(m => {
      const matchCrop = m.crop.toLowerCase().includes(searchCrop.toLowerCase());
      const matchState = selectedState === 'All' || m.state === selectedState;
      return matchCrop && matchState;
    });
  }, [mandiPrices, searchCrop, selectedState]);

  // Top price Mandi
  const bestMandi = mandiPrices.reduce((prev, current) => (prev.modalPrice > current.modalPrice) ? prev : current, mandiPrices[0]);

  // Transport calculation: ₹8 per Qtl per 10 km
  const transportCostPerQtl = Math.round((transportDistanceKm / 10) * 8);

  const handleListenMarket = () => {
    const text = `Highest wholesale market rate today is ${bestMandi.crop} at ${bestMandi.mandi} selling at ${bestMandi.modalPrice} Rupees per Quintal.`;
    speakText(text, currentLang);
  };

  const rising = mandiPrices.filter(m => m.trend === 'up').length;
  const falling = mandiPrices.filter(m => m.trend === 'down').length;
  const maxAbsChange = Math.max(1, ...filteredPrices.map(m => Math.abs(m.changePct)));

  const harvestQtl = farmProfile.landAcres * 22;
  const grossValue = farmProfile.landAcres * 22 * 2320;
  const transportTotal = farmProfile.landAcres * 22 * transportCostPerQtl;
  const inputCosts = farmProfile.landAcres * 15200;
  const netProfit = grossValue - transportTotal - inputCosts;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Market prices"
        title="Today’s mandi rates"
        description="Wholesale APMC prices, arrivals and price movement across major markets, with a transport cost estimator."
        actions={<ListenButton onClick={handleListenMarket} label={t.voice.listen} />}
      />

      {/* Highlight + summary */}
      <div className="grid-4 keep-2">
        <section className="photo-card" style={{ gridColumn: 'span 2', padding: '20px 22px', minHeight: 140, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <img src={marketPhoto} alt="" />
          <div className="row" style={{ gap: 6, fontSize: '0.78rem', color: 'rgba(255,255,255,0.78)' }}>
            <TrendingUp size={14} /> Highest price today
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.7rem', letterSpacing: '-0.03em' }} className="tnum">
              ₹{bestMandi.modalPrice.toLocaleString('en-IN')}<span style={{ fontSize: '0.9rem', fontWeight: 500, opacity: 0.75 }}> /qtl</span>
            </div>
            <div style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.86)' }}>{bestMandi.crop} · {bestMandi.mandi}</div>
          </div>
        </section>
        <section className="card card-pad">
          <div className="stat-label">Markets tracked</div>
          <div className="stat-value">{mandiPrices.length}</div>
          <div className="stat-sub">APMC mandis</div>
        </section>
        <section className="card card-pad">
          <div className="stat-label">Price movement</div>
          <div className="stat-value" style={{ fontSize: '1.25rem', display: 'flex', gap: 14 }}>
            <span className="trend up" style={{ fontSize: '1.1rem' }}><ArrowUpRight size={18} />{rising}</span>
            <span className="trend down" style={{ fontSize: '1.1rem' }}><ArrowDownRight size={18} />{falling}</span>
          </div>
          <div className="stat-sub">Rising vs falling today</div>
        </section>
      </div>

      {/* Filters */}
      <section className="card card-pad-sm row wrap" style={{ gap: 12 }}>
        <div className="input-icon" style={{ flex: '1 1 260px' }}>
          <Search size={17} />
          <input
            type="text"
            placeholder="Search crop — e.g. Wheat, Cotton, Tomato"
            className="form-control"
            value={searchCrop}
            onChange={(e) => setSearchCrop(e.target.value)}
            aria-label="Search crop"
          />
        </div>
        <div className="input-icon" style={{ flex: '0 1 240px', minWidth: 200 }}>
          <MapPin size={16} />
          <select
            className="form-select"
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            aria-label="Filter by state"
          >
            <option value="All">All states</option>
            {STATES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </section>

      <div className="split-aside">
        <div className="stack">
          {/* Price table */}
          <section className="card">
            <div className="card-head">
              <h3><Store size={18} /> Wholesale prices</h3>
              <span className="sub">{filteredPrices.length} market{filteredPrices.length === 1 ? '' : 's'} · ₹ per quintal</span>
            </div>
            {filteredPrices.length === 0 ? (
              <div className="empty">No markets match your filters.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Commodity</th>
                      <th className="hide-sm">Price range</th>
                      <th className="num">Modal</th>
                      <th className="num hide-sm">Arrivals</th>
                      <th className="num">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPrices.map((item, idx) => {
                      const span = Math.max(1, item.maxPrice - item.minPrice);
                      const pos = ((item.modalPrice - item.minPrice) / span) * 100;
                      return (
                        <tr key={idx}>
                          <td>
                            <div className="cell-main">{item.crop}</div>
                            <div className="cell-sub row" style={{ gap: 4 }}><MapPin size={12} /> {item.mandi}</div>
                          </td>
                          <td className="hide-sm" style={{ minWidth: 170 }}>
                            <div style={{ position: 'relative', height: 6, borderRadius: 6, background: 'var(--beige)' }}>
                              <span style={{ position: 'absolute', top: -3, width: 12, height: 12, borderRadius: '50%', background: 'var(--surface)', border: '2px solid var(--green)', left: `calc(${pos}% - 6px)` }} />
                            </div>
                            <div className="row-between tnum" style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: 6 }}>
                              <span>₹{item.minPrice.toLocaleString('en-IN')}</span>
                              <span>₹{item.maxPrice.toLocaleString('en-IN')}</span>
                            </div>
                          </td>
                          <td className="num"><strong style={{ fontSize: '0.98rem' }}>₹{item.modalPrice.toLocaleString('en-IN')}</strong></td>
                          <td className="num hide-sm muted">{item.arrivalsQtl.toLocaleString('en-IN')} qtl</td>
                          <td className="num"><Trend item={item} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Price trends */}
          {filteredPrices.length > 0 && (
            <section className="card">
              <div className="card-head">
                <h3><BarChart3 size={18} /> Price trends</h3>
                <span className="sub">Change vs previous day</span>
              </div>
              <div className="card-body stack-sm" style={{ gap: 12 }}>
                {filteredPrices.map((item, idx) => {
                  const w = (Math.abs(item.changePct) / maxAbsChange) * 50;
                  const up = item.changePct >= 0;
                  return (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, 180px) minmax(0, 1fr) 64px', alignItems: 'center', gap: 12 }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.crop}</span>
                      <div style={{ position: 'relative', height: 10 }}>
                        <div style={{ position: 'absolute', left: '50%', top: -3, bottom: -3, width: 1, background: 'var(--line-strong)' }} />
                        <div style={{
                          position: 'absolute', top: 0, height: 10, borderRadius: 3,
                          background: item.changePct === 0 ? 'var(--line-strong)' : up ? 'var(--green)' : 'var(--danger)',
                          left: up ? '50%' : `${50 - w}%`,
                          width: `${Math.max(w, item.changePct === 0 ? 0.6 : 0)}%`
                        }} />
                      </div>
                      <span style={{ textAlign: 'right' }}><Trend item={item} /></span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Transport & Net Return Calculator */}
        <aside className="stack">
          <section className="card">
            <div className="card-head">
              <h3><Truck size={18} /> Transport & net return</h3>
            </div>
            <div className="card-body">
              <div className="field">
                <div className="field-row">
                  <span className="form-label">Distance to mandi</span>
                  <span className="field-value">{transportDistanceKm} km</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="150"
                  value={transportDistanceKm}
                  onChange={(e) => setTransportDistanceKm(parseInt(e.target.value))}
                  style={rangeFill(transportDistanceKm, 5, 150)}
                  aria-label="Distance to mandi in km"
                />
                <span className="field-hint">Estimated freight ₹{transportCostPerQtl} per quintal</span>
              </div>

              <div style={{ marginTop: 6 }}>
                <div className="kv"><span>Harvest ({farmProfile.landAcres} ac wheat)</span><strong>{harvestQtl} qtl</strong></div>
                <div className="kv"><span>Market value @ ₹2,320</span><strong className="text-green">₹{grossValue.toLocaleString()}</strong></div>
                <div className="kv"><span>Transport ({transportDistanceKm} km)</span><strong className="text-danger">− ₹{transportTotal.toLocaleString()}</strong></div>
                <div className="kv"><span>Input costs</span><strong className="text-danger">− ₹{inputCosts.toLocaleString()}</strong></div>
              </div>
            </div>
            <div className="card-foot row-between" style={{ background: 'var(--green-50)', color: 'var(--green-600)' }}>
              <span style={{ fontWeight: 600 }}>Net profit</span>
              <span className="stat-value" style={{ marginTop: 0, fontSize: '1.35rem', color: 'var(--green-600)' }}>₹{netProfit.toLocaleString()}</span>
            </div>
          </section>

          <div className="callout">
            <Lightbulb size={18} style={{ color: 'var(--orange-700)' }} />
            <div>
              <strong>Selling tip:</strong> Khanna and Azadpur mandi rates are trending up by 1.8% on export demand. Early-morning auction slots usually get the best bids.
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
