import React from 'react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { BarChart3 } from 'lucide-react';
import { cropName } from '../../utils/cropTranslations';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const PALETTE = ['#10b981', '#0284c7', '#f59e0b', '#a855f7', '#f43f5e'];
const FACTORS = ['soil', 'temperature', 'rainfall', 'water', 'season'];
const opts = (max) => ({
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } },
  scales: { y: { beginAtZero: true, ...(max ? { max } : {}) } },
});

// Charts use only values returned by the backend; missing values are left as gaps (null), never filled.
export default function CropComparison({ ct, lang, crops }) {
  if (crops.length < 2) return <p className="crop-hint">{ct.cmp.selectHint}</p>;
  const labels = crops.map((c) => cropName(c.name, lang));
  const scoreData = {
    labels,
    datasets: [
      { label: ct.r.score, data: crops.map((c) => c.final_score), backgroundColor: PALETTE[0], borderRadius: 6 },
      { label: `${ct.r.mlProb} (%)`, data: crops.map((c) => (c.ml_probability === null ? null : +(c.ml_probability * 100).toFixed(1))), backgroundColor: PALETTE[1], borderRadius: 6 },
    ],
  };
  const breakdown = {
    labels: FACTORS.map((f) => ct.r.compat[f]),
    datasets: crops.map((c, i) => ({
      label: cropName(c.name, lang), data: FACTORS.map((f) => c.compatibility[f]?.score ?? null),
      backgroundColor: PALETTE[i % PALETTE.length], borderRadius: 4,
    })),
  };
  const withWater = crops.filter((c) => c.water_requirement.need_mm_season);
  const water = {
    labels: withWater.map((c) => cropName(c.name, lang)),
    datasets: [
      { label: 'min (mm)', data: withWater.map((c) => c.water_requirement.need_mm_season[0]), backgroundColor: '#7dd3fc', borderRadius: 4 },
      { label: 'max (mm)', data: withWater.map((c) => c.water_requirement.need_mm_season[1]), backgroundColor: '#0284c7', borderRadius: 4 },
    ],
  };
  return (
    <div className="crop-compare">
      <h3 className="crop-h3"><BarChart3 size={18} /> {ct.cmp.title}</h3>
      <div className="crop-chart-grid">
        <div className="glass-card crop-chart"><h4 className="crop-h4">{ct.cmp.scores}</h4><div className="crop-chart-box"><Bar data={scoreData} options={opts(100)} /></div></div>
        <div className="glass-card crop-chart"><h4 className="crop-h4">{ct.cmp.breakdown}</h4><div className="crop-chart-box"><Bar data={breakdown} options={opts(100)} /></div></div>
        <div className="glass-card crop-chart"><h4 className="crop-h4">{ct.cmp.water}</h4>
          {withWater.length ? <div className="crop-chart-box"><Bar data={water} options={opts()} /></div> : <p className="crop-hint">{ct.cmp.noWaterData}</p>}
        </div>
      </div>
      <div className="crop-table-wrap">
        <table className="crop-table">
          <thead><tr><th />{labels.map((l) => <th key={l}>{l}</th>)}</tr></thead>
          <tbody>
            <tr><th>{ct.r.score}</th>{crops.map((c) => <td key={c.crop_id}>{c.final_score ?? '—'}</td>)}</tr>
            <tr><th>{ct.r.status.suitable}?</th>{crops.map((c) => <td key={c.crop_id}>{ct.r.status[c.status]}</td>)}</tr>
            {FACTORS.map((f) => <tr key={f}><th>{ct.r.compat[f]}</th>{crops.map((c) => <td key={c.crop_id}>{c.compatibility[f]?.score ?? '—'}</td>)}</tr>)}
            <tr><th>{ct.r.water}</th>{crops.map((c) => <td key={c.crop_id}>{ct.waterCat[c.water_requirement.category]}</td>)}</tr>
            <tr><th>{ct.r.duration}</th>{crops.map((c) => <td key={c.crop_id}>{c.perennial ? ct.r.perennial : c.duration_days ? `${c.duration_days[0]}–${c.duration_days[1]}` : '—'}</td>)}</tr>
            <tr><th>{ct.r.msp}</th>{crops.map((c) => <td key={c.crop_id}>{c.msp ? `₹${c.msp.price_rs_per_quintal}` : '—'}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
