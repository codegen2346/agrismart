import React, { useState } from 'react';
import { TrendingUp, Plus, DollarSign, Calendar, Volume2, Sparkles, CheckCircle, Award } from 'lucide-react';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import { Bar } from 'react-chartjs-2';

export default function HarvestTracker({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [harvests, setHarvests] = useState([
    { id: 1, season: 'Rabi 2025', crop: 'Wheat', acres: 2.5, yieldQtl: 55, ratePerQtl: 2300, revenue: 126500, expenses: 38000, netProfit: 88500 },
    { id: 2, season: 'Kharif 2025', crop: 'Paddy / Rice', acres: 2.5, yieldQtl: 65, ratePerQtl: 2350, revenue: 152750, expenses: 46250, netProfit: 106500 },
    { id: 3, season: 'Rabi 2024', crop: 'Mustard', acres: 2.5, yieldQtl: 25, ratePerQtl: 5650, revenue: 141250, expenses: 27000, netProfit: 114250 }
  ]);

  const [newSeason, setNewSeason] = useState('Kharif 2026');
  const [newCrop, setNewCrop] = useState('Paddy / Rice');
  const [newYieldQtl, setNewYieldQtl] = useState(60);
  const [newRate, setNewRate] = useState(2350);

  const handleAddHarvest = (e) => {
    e.preventDefault();
    const grossRev = newYieldQtl * newRate;
    const exp = Math.round(farmProfile.landAcres * 16000);
    const profit = grossRev - exp;

    const entry = {
      id: Date.now(),
      season: newSeason,
      crop: newCrop,
      acres: farmProfile.landAcres,
      yieldQtl: parseFloat(newYieldQtl),
      ratePerQtl: parseFloat(newRate),
      revenue: grossRev,
      expenses: exp,
      netProfit: profit
    };

    setHarvests([entry, ...harvests]);
    speakText(`Recorded harvest for ${newSeason}: Net profit of ₹${profit.toLocaleString()}.`, currentLang);
  };

  const chartData = {
    labels: harvests.map(h => h.season),
    datasets: [
      {
        label: 'Net Seasonal Profit (₹)',
        data: harvests.map(h => h.netProfit),
        backgroundColor: 'rgba(16, 185, 129, 0.75)',
        borderRadius: 8
      },
      {
        label: 'Input Expenses (₹)',
        data: harvests.map(h => h.expenses),
        backgroundColor: 'rgba(245, 158, 11, 0.65)',
        borderRadius: 8
      }
    ]
  };

  const handleListenHarvest = () => {
    const totalProfit = harvests.reduce((acc, h) => acc + h.netProfit, 0);
    speakText(`Total cumulative net farm profit across ${harvests.length} logged seasons is ${totalProfit.toLocaleString()} Rupees.`, currentLang);
  };

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      
      {/* Top Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(245, 158, 11, 0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <TrendingUp size={24} style={{ color: 'var(--emerald-500)' }} />
              Crop Yield & Seasonal Profit Tracker
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Track season-over-season crop yields, gross revenue, input expenses & net farmer profit margins.
            </p>
          </div>
          <button className="btn btn-accent" onClick={handleListenHarvest}>
            <Volume2 size={18} />
            {t.voice.listen}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: '20px' }}>
        
        {/* Left Column: Chart & Log Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Earnings Chart */}
          <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>Multi-Season Farmer Net Profit Growth</h3>
            <div style={{ height: '220px' }}>
              <Bar data={chartData} options={{ responsive: true, maintainAspectRatio: false }} />
            </div>
          </div>

          {/* Harvest History Cards */}
          <div>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '12px' }}>Historical Harvest Logs</h3>
            <div className="grid-2">
              {harvests.map((h) => (
                <div key={h.id} className="glass-card" style={{ padding: '16px', borderLeft: '4px solid var(--emerald-500)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span className="badge badge-success">{h.season}</span>
                    <strong style={{ fontSize: '1.2rem', color: 'var(--emerald-600)' }}>
                      ₹{h.netProfit.toLocaleString()} Net
                    </strong>
                  </div>
                  <h4 style={{ fontSize: '1.1rem', margin: '4px 0' }}>{h.crop} ({h.acres} Acres)</h4>

                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '10px', paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
                    <div>Total Yield: <strong>{h.yieldQtl} Qtl</strong></div>
                    <div>Selling Rate: <strong>₹{h.ratePerQtl}/Qtl</strong></div>
                    <div>Gross Revenue: <strong>₹{h.revenue.toLocaleString()}</strong></div>
                    <div>Expenses: <strong style={{ color: 'var(--rose-600)' }}>- ₹{h.expenses.toLocaleString()}</strong></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column: Record New Harvest Form */}
        <div className="glass-card" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plus size={20} style={{ color: 'var(--emerald-500)' }} />
            Log New Harvest Record
          </h3>

          <form onSubmit={handleAddHarvest}>
            <div className="form-group">
              <label className="form-label">Harvest Season & Year:</label>
              <input
                type="text"
                required
                className="form-control"
                value={newSeason}
                onChange={(e) => setNewSeason(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Harvested Crop:</label>
              <select
                className="form-select"
                value={newCrop}
                onChange={(e) => setNewCrop(e.target.value)}
              >
                <option value="Paddy / Rice">Paddy / Rice</option>
                <option value="Wheat">Wheat</option>
                <option value="Bt Cotton">Bt Cotton</option>
                <option value="Maize / Corn">Maize / Corn</option>
                <option value="Tomato">Tomato</option>
                <option value="Mustard">Mustard</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Total Harvest Quantity (Quintals):</label>
              <input
                type="number"
                required
                min="1"
                className="form-control"
                value={newYieldQtl}
                onChange={(e) => setNewYieldQtl(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Selling Rate per Quintal (₹):</label>
              <input
                type="number"
                required
                min="500"
                className="form-control"
                value={newRate}
                onChange={(e) => setNewRate(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '10px', marginTop: '10px' }}>
              <Plus size={16} /> Save Harvest Entry
            </button>
          </form>
        </div>

      </div>

    </div>
  );
}
