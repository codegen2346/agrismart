import React, { useState, useMemo } from 'react';
import { TrendingUp, MapPin, Search, ArrowUpRight, ArrowDownRight, Minus, Volume2, Truck, DollarSign, Calculator } from 'lucide-react';
import { LIVE_MANDI_PRICES } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';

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

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      
      {/* Top Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(2, 132, 199, 0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <TrendingUp size={24} style={{ color: 'var(--emerald-500)' }} />
              Live Mandi Commodity Prices & Market Finder
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Real-time APMC wholesale market rates, arrivals data & transportation profit estimator across India.
            </p>
          </div>
          <button className="btn btn-accent" onClick={handleListenMarket}>
            <Volume2 size={18} />
            {t.voice.listen}
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="glass-card" style={{ padding: '16px', marginBottom: '20px', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search crop (e.g. Wheat, Cotton, Tomato)..."
            className="form-control"
            value={searchCrop}
            onChange={(e) => setSearchCrop(e.target.value)}
            style={{ paddingLeft: '38px', width: '100%' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Filter State:</span>
          <select
            className="form-select"
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
          >
            <option value="All">All States</option>
            <option value="Punjab">Punjab</option>
            <option value="Haryana">Haryana</option>
            <option value="Gujarat">Gujarat</option>
            <option value="Delhi">Delhi</option>
            <option value="Madhya Pradesh">Madhya Pradesh</option>
            <option value="Rajasthan">Rajasthan</option>
            <option value="Uttar Pradesh">Uttar Pradesh</option>
            <option value="Karnataka">Karnataka</option>
          </select>
        </div>
      </div>

      {/* Main Grid: Mandi Rates + Transport Calculator */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '20px' }}>
        
        {/* Mandi Cards Table / Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h3 style={{ fontSize: '1.1rem', margin: 0 }}>APMC Wholesale Market Quotes ({filteredPrices.length} Markets)</h3>

          <div className="grid-2">
            {filteredPrices.map((item, idx) => (
              <div key={idx} className="glass-card" style={{ padding: '18px', position: 'relative' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <div>
                    <h4 style={{ fontSize: '1.15rem', margin: 0 }}>{item.crop}</h4>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                      <MapPin size={14} style={{ color: 'var(--emerald-500)' }} /> {item.mandi}
                    </span>
                  </div>

                  <span className={`badge ${item.trend === 'up' ? 'badge-success' : item.trend === 'down' ? 'badge-danger' : 'badge-info'}`}>
                    {item.trend === 'up' ? <ArrowUpRight size={14} /> : item.trend === 'down' ? <ArrowDownRight size={14} /> : <Minus size={14} />}
                    {item.changePct > 0 ? `+${item.changePct}%` : `${item.changePct}%`}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '12px' }}>
                  <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--emerald-600)' }}>
                    ₹{item.modalPrice.toLocaleString()}
                  </div>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>/ Quintal (Modal)</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', padding: '10px', background: 'var(--bg-tertiary)', borderRadius: '10px', fontSize: '0.78rem', textAlign: 'center' }}>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block' }}>Min Price</span>
                    <strong>₹{item.minPrice}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block' }}>Max Price</span>
                    <strong>₹{item.maxPrice}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block' }}>Arrivals</span>
                    <strong>{item.arrivalsQtl} Qtl</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Transport & Net Return Calculator Widget */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Truck size={20} style={{ color: 'var(--sky-500)' }} />
              Transport & Net Return Calculator
            </h3>

            <div className="form-group">
              <label className="form-label">Distance to Nearest Mandi (km):</label>
              <input
                type="range"
                min="5"
                max="150"
                value={transportDistanceKm}
                onChange={(e) => setTransportDistanceKm(parseInt(e.target.value))}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                <span>Distance: <strong>{transportDistanceKm} km</strong></span>
                <span>Est. Freight: <strong>₹{transportCostPerQtl}/Qtl</strong></span>
              </div>
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '14px 0' }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span>Farm Harvest ({farmProfile.landAcres} Acres Wheat):</span>
                <strong>{farmProfile.landAcres * 22} Quintals</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span>Gross Market Value @ ₹2,320/Qtl:</span>
                <strong style={{ color: 'var(--emerald-600)' }}>₹{(farmProfile.landAcres * 22 * 2320).toLocaleString()}</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span>Deduct Mandi Transport ({transportDistanceKm} km):</span>
                <strong style={{ color: 'var(--rose-600)' }}>- ₹{(farmProfile.landAcres * 22 * transportCostPerQtl).toLocaleString()}</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span>Deduct Input Costs (Seeds/Fertilizers):</span>
                <strong style={{ color: 'var(--rose-600)' }}>- ₹{(farmProfile.landAcres * 15200).toLocaleString()}</strong>
              </div>

              <div style={{ padding: '12px', background: 'var(--emerald-glow)', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                <span style={{ fontWeight: 700, color: 'var(--emerald-900)' }}>Net Farmer Profit:</span>
                <span style={{ fontSize: '1.3rem', fontWeight: 900, color: 'var(--emerald-700)' }}>
                  ₹{( (farmProfile.landAcres * 22 * 2320) - (farmProfile.landAcres * 22 * transportCostPerQtl) - (farmProfile.landAcres * 15200) ).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Mandi Tip Card */}
          <div className="glass-card" style={{ padding: '16px', background: 'var(--bg-tertiary)' }}>
            <h4 style={{ fontSize: '0.95rem', marginBottom: '6px', color: 'var(--text-primary)' }}>
              💡 Price Advisory:
            </h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
              Khanna Mandi and Azadpur Mandi rates are trending up by 1.8% due to high export demand. Consider selling early morning slots for peak bidding rates.
            </p>
          </div>

        </div>

      </div>

    </div>
  );
}
