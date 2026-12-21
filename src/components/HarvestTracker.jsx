import React, { useState } from 'react';
import { Plus, BarChart3, ListOrdered, NotebookPen } from 'lucide-react';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import { Bar } from 'react-chartjs-2';
import { PageHeader, ListenButton, CropMark, chartOptions, CHART_COLORS } from './ui';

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
        label: 'Net profit',
        data: harvests.map(h => h.netProfit),
        backgroundColor: CHART_COLORS.green,
        borderRadius: 6,
        maxBarThickness: 36
      },
      {
        label: 'Expenses',
        data: harvests.map(h => h.expenses),
        backgroundColor: CHART_COLORS.beige,
        borderRadius: 6,
        maxBarThickness: 36
      }
    ]
  };

  const handleListenHarvest = () => {
    const totalProfit = harvests.reduce((acc, h) => acc + h.netProfit, 0);
    speakText(`Total cumulative net farm profit across ${harvests.length} logged seasons is ${totalProfit.toLocaleString()} Rupees.`, currentLang);
  };

  const totalProfit = harvests.reduce((acc, h) => acc + h.netProfit, 0);
  const totalRevenue = harvests.reduce((acc, h) => acc + h.revenue, 0);
  const best = harvests.reduce((a, b) => (b.netProfit > a.netProfit ? b : a), harvests[0]);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Harvest tracker"
        title="Yield & profit by season"
        description="Record each harvest to see how your yields, revenue and costs change season to season."
        actions={<ListenButton onClick={handleListenHarvest} label={t.voice.listen} />}
      />

      <div className="grid-3 keep-2">
        <section className="card card-pad">
          <div className="stat-label">Total net profit</div>
          <div className="stat-value text-green">₹{totalProfit.toLocaleString('en-IN')}</div>
          <div className="stat-sub">{harvests.length} seasons logged</div>
        </section>
        <section className="card card-pad">
          <div className="stat-label">Total revenue</div>
          <div className="stat-value">₹{totalRevenue.toLocaleString('en-IN')}</div>
          <div className="stat-sub">Gross sales</div>
        </section>
        <section className="card card-pad">
          <div className="stat-label">Best season</div>
          <div className="stat-value" style={{ fontSize: '1.2rem' }}>{best ? best.season : '—'}</div>
          <div className="stat-sub">{best ? `${best.crop} · ₹${best.netProfit.toLocaleString('en-IN')}` : ''}</div>
        </section>
      </div>

      <div className="split-aside">
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h3><BarChart3 size={18} /> Profit vs expenses</h3>
            </div>
            <div className="card-body">
              <div style={{ height: 240 }}>
                <Bar data={chartData} options={chartOptions({ money: true })} />
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h3><ListOrdered size={18} /> Harvest log</h3>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Season & crop</th>
                    <th className="num hide-sm">Yield</th>
                    <th className="num hide-sm">Rate</th>
                    <th className="num hide-sm">Revenue</th>
                    <th className="num hide-sm">Expenses</th>
                    <th className="num">Net profit</th>
                  </tr>
                </thead>
                <tbody>
                  {harvests.map((h) => (
                    <tr key={h.id}>
                      <td>
                        <div className="row" style={{ gap: 12 }}>
                          <CropMark name={h.crop} />
                          <div>
                            <div className="cell-main">{h.crop}</div>
                            <div className="cell-sub">{h.season} · {h.acres} acres</div>
                          </div>
                        </div>
                      </td>
                      <td className="num hide-sm">{h.yieldQtl} qtl</td>
                      <td className="num hide-sm">₹{h.ratePerQtl}</td>
                      <td className="num hide-sm">₹{h.revenue.toLocaleString()}</td>
                      <td className="num hide-sm text-danger">−₹{h.expenses.toLocaleString()}</td>
                      <td className="num"><strong className={h.netProfit >= 0 ? 'text-green' : 'text-danger'}>₹{h.netProfit.toLocaleString()}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Record New Harvest Form */}
        <aside className="card sticky-col">
          <div className="card-head">
            <h3><NotebookPen size={18} /> Record a harvest</h3>
          </div>
          <form onSubmit={handleAddHarvest}>
            <div className="card-body">
              <div className="form-group">
                <label className="form-label" htmlFor="hv-season">Season & year</label>
                <input
                  id="hv-season"
                  type="text"
                  required
                  className="form-control"
                  value={newSeason}
                  onChange={(e) => setNewSeason(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="hv-crop">Crop</label>
                <select
                  id="hv-crop"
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
                <label className="form-label" htmlFor="hv-qty">Quantity harvested</label>
                <div className="input-suffix">
                  <input
                    id="hv-qty"
                    type="number"
                    required
                    min="1"
                    className="form-control"
                    value={newYieldQtl}
                    onChange={(e) => setNewYieldQtl(e.target.value)}
                  />
                  <span>quintals</span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="hv-rate">Selling rate</label>
                <div className="input-suffix">
                  <input
                    id="hv-rate"
                    type="number"
                    required
                    min="500"
                    className="form-control"
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                  />
                  <span>₹ / qtl</span>
                </div>
                <span className="field-hint">Expenses are estimated at ₹16,000 per acre.</span>
              </div>
            </div>
            <div className="card-foot">
              <button type="submit" className="btn btn-primary btn-block">
                <Plus size={16} /> Save harvest
              </button>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}
