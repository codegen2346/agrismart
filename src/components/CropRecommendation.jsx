import React, { useState, useMemo } from 'react';
import { Award, FlaskConical, CloudSun, TrendingUp, MapPin, ListOrdered } from 'lucide-react';
import { CROPS_DATA, SOIL_TYPES } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import confetti from 'canvas-confetti';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { PageHeader, ListenButton, CropMark, rangeFill, chartOptions, CHART_COLORS } from './ui';
import cropPhoto from '../assets/photos/maize-rows.jpg';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

function SliderField({ label, value, unit, min, max, step = 1, onChange, status }) {
  return (
    <div className="field">
      <div className="field-row">
        <span className="form-label">{label}</span>
        <span className="field-value" style={status ? { color: status.color } : undefined}>
          {value}{unit ? ` ${unit}` : ''}{status ? ` · ${status.text}` : ''}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={onChange} style={rangeFill(value, min, max)} aria-label={label} />
      <div className="range-scale"><span>{min}</span><span>{max}</span></div>
    </div>
  );
}

export default function CropRecommendation({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  // Local soil parameters initialized from farm profile defaults
  const [npk, setNpk] = useState(farmProfile.npk || { n: 110, p: 55, k: 45, ph: 6.8 });
  const [rainfall, setRainfall] = useState(750);
  const [temperature, setTemperature] = useState(26);
  const [, setIsSpeakingState] = useState(false);

  // Recommendation Scoring Engine
  const recommendedCrops = useMemo(() => {
    return CROPS_DATA.map(crop => {
      let score = 100;

      // NPK match (weight 35%)
      const nDiff = Math.abs(crop.npkNeeded.n - npk.n);
      const pDiff = Math.abs(crop.npkNeeded.p - npk.p);
      const kDiff = Math.abs(crop.npkNeeded.k - npk.k);
      const npkPenalty = (nDiff * 0.15 + pDiff * 0.2 + kDiff * 0.15);
      score -= Math.min(30, npkPenalty);

      // pH match (weight 15%)
      if (npk.ph < crop.phRange[0] || npk.ph > crop.phRange[1]) {
        score -= 15;
      }

      // Soil type match (weight 20%)
      if (!crop.preferredSoils.includes(farmProfile.soilType)) {
        score -= 15;
      }

      // Temperature match (weight 15%)
      if (temperature < crop.idealTemp[0] || temperature > crop.idealTemp[1]) {
        score -= 15;
      }

      // Season match (weight 15%)
      if (crop.season.includes(farmProfile.season)) {
        score += 5;
      } else {
        score -= 15;
      }

      const matchPct = Math.max(45, Math.min(99, Math.round(score)));

      // Calculate economic metrics for farmer's land area
      const totalYieldQtl = crop.avgYieldPerAcre * farmProfile.landAcres;
      const totalRevenue = totalYieldQtl * crop.marketPricePerQtl;
      const totalCost = crop.inputCostPerAcre * farmProfile.landAcres;
      const netProfit = totalRevenue - totalCost;

      return {
        ...crop,
        matchPct,
        totalYieldQtl,
        totalRevenue,
        totalCost,
        netProfit,
        profitPerAcre: netProfit / farmProfile.landAcres
      };
    }).sort((a, b) => b.matchPct - a.matchPct);
  }, [npk, rainfall, temperature, farmProfile]);

  const topCrop = recommendedCrops[0];

  const handleListenSpeech = () => {
    setIsSpeakingState(true);
    const summary = `Based on your soil and climate data, our top AI recommendation is ${topCrop.name} with a ${topCrop.matchPct}% match score. Expected net profit for your ${farmProfile.landAcres} acres is ₹${topCrop.netProfit.toLocaleString()}.`;
    speakText(summary, currentLang);
    confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 }, colors: ['#174D35', '#367A50', '#E69A38', '#E8E1D3'] });
  };

  // Chart data setup
  const chartData = {
    labels: recommendedCrops.slice(0, 5).map(c => c.name),
    datasets: [
      {
        label: 'Net profit per acre',
        data: recommendedCrops.slice(0, 5).map(c => c.profitPerAcre),
        backgroundColor: CHART_COLORS.green,
        borderRadius: 6,
        maxBarThickness: 34
      },
      {
        label: 'Input cost per acre',
        data: recommendedCrops.slice(0, 5).map(c => c.inputCostPerAcre),
        backgroundColor: CHART_COLORS.beige,
        borderRadius: 6,
        maxBarThickness: 34
      }
    ]
  };

  const soilName = SOIL_TYPES.find(s => s.id === farmProfile.soilType)?.name || farmProfile.soilType;
  const phStatus = npk.ph < 6
    ? { text: 'Acidic', color: 'var(--orange-700)' }
    : npk.ph > 7.5
      ? { text: 'Alkaline', color: 'var(--orange-700)' }
      : { text: 'Optimal', color: 'var(--green)' };

  const matchTone = (pct) => (pct >= 80 ? 'badge-success' : pct >= 65 ? 'badge-warning' : 'badge-danger');

  return (
    <div className="page">
      <PageHeader
        eyebrow="Crop recommendation"
        title="What should you grow this season?"
        description="Adjust your soil test and climate values. Crops are ranked instantly by soil, season, temperature and expected profit."
        actions={<ListenButton onClick={handleListenSpeech} label={t.voice.listen} />}
      />

      <div className="split">
        {/* Soil & Weather Input Controls */}
        <aside className="card sticky-col">
          <div className="card-head">
            <h3>Your field conditions</h3>
          </div>

          <div className="card-body">
            <div className="panel-sunken" style={{ padding: '12px 14px', marginBottom: 22, fontSize: '0.82rem' }}>
              <div className="row" style={{ gap: 6, color: 'var(--muted)', marginBottom: 4 }}>
                <MapPin size={13} /> From your farm profile
              </div>
              <div style={{ color: 'var(--ink)', fontWeight: 600 }}>
                {soilName} · {farmProfile.season} · {farmProfile.landAcres} acres
              </div>
            </div>

            <div className="fieldset">
              <div className="fieldset-title"><FlaskConical size={13} /> Soil information</div>
              <SliderField label="Nitrogen (N)" value={npk.n} unit="kg/ha" min={10} max={200}
                onChange={(e) => setNpk({ ...npk, n: parseInt(e.target.value) })} />
              <SliderField label="Phosphorus (P)" value={npk.p} unit="kg/ha" min={10} max={150}
                onChange={(e) => setNpk({ ...npk, p: parseInt(e.target.value) })} />
              <SliderField label="Potassium (K)" value={npk.k} unit="kg/ha" min={10} max={150}
                onChange={(e) => setNpk({ ...npk, k: parseInt(e.target.value) })} />
              <SliderField label="Soil pH" value={npk.ph} min={4.5} max={9.0} step={0.1} status={phStatus}
                onChange={(e) => setNpk({ ...npk, ph: parseFloat(e.target.value) })} />
            </div>

            <div className="fieldset">
              <div className="fieldset-title"><CloudSun size={13} /> Weather information</div>
              <SliderField label="Annual rainfall" value={rainfall} unit="mm" min={300} max={2000} step={50}
                onChange={(e) => setRainfall(parseInt(e.target.value))} />
              <SliderField label="Average temperature" value={`${temperature}`} unit="°C" min={10} max={45}
                onChange={(e) => setTemperature(parseInt(e.target.value))} />
            </div>
          </div>
        </aside>

        {/* Results Column */}
        <div className="stack">
          {/* Top Recommendation */}
          {topCrop && (
            <section className="card" style={{ overflow: 'hidden' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 200px) minmax(0, 1fr)' }} className="top-pick">
                <div className="hide-sm" style={{ position: 'relative', background: 'var(--forest)' }}>
                  <img src={cropPhoto} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
                <div style={{ padding: '22px 24px' }}>
                  <div className="row-between wrap" style={{ alignItems: 'flex-start' }}>
                    <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
                      <CropMark name={topCrop.name} size="lg" />
                      <div>
                        <span className="badge badge-success"><Award size={13} /> Best match for your farm</span>
                        <h2 style={{ fontSize: '1.45rem', marginTop: 8, letterSpacing: '-0.02em' }}>{topCrop.name}</h2>
                        <div className="muted" style={{ fontSize: '0.88rem' }}>{topCrop.hindiName} · {topCrop.category} · {topCrop.durationDays} days</div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="stat-hero text-green">{topCrop.matchPct}%</div>
                      <div className="stat-label">Suitability</div>
                    </div>
                  </div>
                  <p className="ink-2" style={{ fontSize: '0.9rem', marginTop: 14, maxWidth: 560 }}>{topCrop.description}</p>
                </div>
              </div>

              <div className="metric-row">
                <div>
                  <div className="stat-label">{t.common.yield}</div>
                  <div className="stat-value" style={{ fontSize: '1.2rem' }}>{topCrop.totalYieldQtl} <small>qtl</small></div>
                  <div className="stat-sub">{topCrop.avgYieldPerAcre} qtl per acre</div>
                </div>
                <div>
                  <div className="stat-label">{t.common.price}</div>
                  <div className="stat-value" style={{ fontSize: '1.2rem' }}>₹{topCrop.marketPricePerQtl.toLocaleString()} <small>/qtl</small></div>
                  <div className="stat-sub">Current mandi average</div>
                </div>
                <div>
                  <div className="stat-label">{t.common.roi}</div>
                  <div className="stat-value text-green" style={{ fontSize: '1.2rem' }}>₹{topCrop.netProfit.toLocaleString()}</div>
                  <div className="stat-sub">For {farmProfile.landAcres} acres</div>
                </div>
                <div>
                  <div className="stat-label">Water need</div>
                  <div className="stat-value" style={{ fontSize: '1.05rem' }}>{topCrop.waterRequirement.split(' (')[0]}</div>
                  <div className="stat-sub">{(topCrop.waterRequirement.match(/\((.*)\)/) || [])[1] || ''}</div>
                </div>
              </div>

              {topCrop.companionCrops && (
                <div className="card-foot">
                  Good companions: <strong style={{ color: 'var(--ink-2)' }}>{topCrop.companionCrops.join(', ')}</strong>
                </div>
              )}
            </section>
          )}

          {/* Profit & Cost Comparison Chart */}
          <section className="card">
            <div className="card-head">
              <h3><TrendingUp size={18} /> Profit vs cost — top 5 crops</h3>
              <span className="sub">₹ per acre</span>
            </div>
            <div className="card-body">
              <div style={{ height: 240 }}>
                <Bar data={chartData} options={chartOptions({ money: true })} />
              </div>
            </div>
          </section>

          {/* Full Crop Ranked Table */}
          <section className="card">
            <div className="card-head">
              <h3><ListOrdered size={18} /> All crops ranked</h3>
              <span className="sub">{recommendedCrops.length} crops</span>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>#</th>
                    <th>Crop</th>
                    <th style={{ minWidth: 140 }}>Match</th>
                    <th className="num hide-sm">Duration</th>
                    <th className="num hide-sm">Yield/acre</th>
                    <th className="num">Profit/acre</th>
                  </tr>
                </thead>
                <tbody>
                  {recommendedCrops.map((crop, idx) => (
                    <tr key={crop.id}>
                      <td className="muted tnum">{idx + 1}</td>
                      <td>
                        <div className="row" style={{ gap: 12 }}>
                          <CropMark name={crop.name} />
                          <div>
                            <div className="cell-main">{crop.name}</div>
                            <div className="cell-sub">{crop.category} · {crop.season}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="row" style={{ gap: 10 }}>
                          <div className="meter" style={{ flex: 1, minWidth: 60 }}>
                            <span style={{
                              width: `${crop.matchPct}%`,
                              background: crop.matchPct >= 80 ? 'var(--green)' : crop.matchPct >= 65 ? 'var(--orange)' : 'var(--danger)'
                            }} />
                          </div>
                          <span className={`badge ${matchTone(crop.matchPct)}`}>{crop.matchPct}%</span>
                        </div>
                      </td>
                      <td className="num hide-sm">{crop.durationDays} d</td>
                      <td className="num hide-sm">{crop.avgYieldPerAcre} qtl</td>
                      <td className="num">
                        <strong className={crop.profitPerAcre >= 0 ? 'text-green' : 'text-danger'}>
                          ₹{Math.round(crop.profitPerAcre).toLocaleString()}
                        </strong>
                        <div className="cell-sub">@ ₹{crop.marketPricePerQtl}/qtl</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
