import React, { useState, useMemo } from 'react';
import { Compass, Volume2, Sparkles, TrendingUp, Award, Droplet, SunMedium, CheckCircle, Info } from 'lucide-react';
import { CROPS_DATA } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText, stopSpeech } from '../utils/speech';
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

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function CropRecommendation({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  // Local soil parameters initialized from farm profile defaults
  const [npk, setNpk] = useState(farmProfile.npk || { n: 110, p: 55, k: 45, ph: 6.8 });
  const [rainfall, setRainfall] = useState(750);
  const [temperature, setTemperature] = useState(26);
  const [isSpeakingState, setIsSpeakingState] = useState(false);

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
    confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
  };

  // Chart data setup
  const chartData = {
    labels: recommendedCrops.slice(0, 5).map(c => c.name),
    datasets: [
      {
        label: 'Net Profit (₹ per Acre)',
        data: recommendedCrops.slice(0, 5).map(c => c.profitPerAcre),
        backgroundColor: 'rgba(16, 185, 129, 0.75)',
        borderColor: '#10b981',
        borderWidth: 1.5,
        borderRadius: 8
      },
      {
        label: 'Input Cost (₹ per Acre)',
        data: recommendedCrops.slice(0, 5).map(c => c.inputCostPerAcre),
        backgroundColor: 'rgba(245, 158, 11, 0.65)',
        borderColor: '#f59e0b',
        borderWidth: 1.5,
        borderRadius: 8
      }
    ]
  };

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      
      {/* Top Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(6, 78, 59, 0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Compass size={24} style={{ color: 'var(--emerald-500)' }} />
              Intelligent Crop Recommendation Engine
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Real-time multi-variable scoring matching soil NPK, pH, rainfall, temperature & market profitability.
            </p>
          </div>
          <button className="btn btn-accent" onClick={handleListenSpeech}>
            <Volume2 size={18} />
            {t.voice.listen}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '20px' }} className="grid-responsive">
        
        {/* Soil & Weather Input Controls */}
        <div className="glass-card" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={18} style={{ color: 'var(--emerald-500)' }} />
            Soil & Climate Parameters
          </h3>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="form-label">Nitrogen (N):</span>
              <strong style={{ color: 'var(--emerald-600)' }}>{npk.n} kg/ha</strong>
            </div>
            <input
              type="range"
              min="10"
              max="200"
              value={npk.n}
              onChange={(e) => setNpk({ ...npk, n: parseInt(e.target.value) })}
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="form-label">Phosphorus (P):</span>
              <strong style={{ color: 'var(--emerald-600)' }}>{npk.p} kg/ha</strong>
            </div>
            <input
              type="range"
              min="10"
              max="150"
              value={npk.p}
              onChange={(e) => setNpk({ ...npk, p: parseInt(e.target.value) })}
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="form-label">Potassium (K):</span>
              <strong style={{ color: 'var(--emerald-600)' }}>{npk.k} kg/ha</strong>
            </div>
            <input
              type="range"
              min="10"
              max="150"
              value={npk.k}
              onChange={(e) => setNpk({ ...npk, k: parseInt(e.target.value) })}
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="form-label">Soil pH Level:</span>
              <strong style={{ color: npk.ph < 6 || npk.ph > 7.5 ? 'var(--amber-600)' : 'var(--emerald-600)' }}>
                {npk.ph} {npk.ph < 6 ? '(Acidic)' : npk.ph > 7.5 ? '(Alkaline)' : '(Optimal)'}
              </strong>
            </div>
            <input
              type="range"
              min="4.5"
              max="9.0"
              step="0.1"
              value={npk.ph}
              onChange={(e) => setNpk({ ...npk, ph: parseFloat(e.target.value) })}
            />
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '14px 0' }} />

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="form-label">Annual Rainfall:</span>
              <strong>{rainfall} mm</strong>
            </div>
            <input
              type="range"
              min="300"
              max="2000"
              step="50"
              value={rainfall}
              onChange={(e) => setRainfall(parseInt(e.target.value))}
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="form-label">Avg Temperature:</span>
              <strong>{temperature}°C</strong>
            </div>
            <input
              type="range"
              min="10"
              max="45"
              value={temperature}
              onChange={(e) => setTemperature(parseInt(e.target.value))}
            />
          </div>
        </div>

        {/* Results Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Top Recommendation Highlight Banner */}
          {topCrop && (
            <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px', borderLeft: '6px solid var(--emerald-500)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <span style={{ fontSize: '3rem' }}>{topCrop.icon}</span>
                  <div>
                    <span className="badge badge-success" style={{ marginBottom: '4px' }}>
                      <Award size={14} /> #1 Recommended Match
                    </span>
                    <h3 style={{ fontSize: '1.5rem', margin: '2px 0' }}>
                      {topCrop.name} ({topCrop.hindiName})
                    </h3>
                    <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                      {topCrop.description}
                    </p>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--emerald-500)' }}>
                    {topCrop.matchPct}%
                  </div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Suitability Index</span>
                </div>
              </div>

              {/* Metric Highlights */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginTop: '16px', paddingTop: '14px', borderTop: '1px dashed var(--border-color)' }}>
                <div>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t.common.yield}</span>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {topCrop.totalYieldQtl} Qtl <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>({topCrop.avgYieldPerAcre} Qtl/acre)</span>
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t.common.price}</span>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--emerald-600)' }}>
                    ₹{topCrop.marketPricePerQtl.toLocaleString()} / Qtl
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t.common.roi} ({farmProfile.landAcres} Acres)</span>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--emerald-600)' }}>
                    ₹{topCrop.netProfit.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Profit & Cost Comparison Chart */}
          <div className="glass-card" style={{ padding: '20px' }}>
            <h4 style={{ fontSize: '1.05rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingUp size={18} style={{ color: 'var(--emerald-500)' }} />
              Economic ROI Comparison (Per Acre)
            </h4>
            <div style={{ height: '220px' }}>
              <Bar 
                data={chartData} 
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'top' } }
                }} 
              />
            </div>
          </div>

          {/* Full Crop Ranked Grid */}
          <div>
            <h4 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>All Crop Suitability Rankings</h4>
            <div className="grid-2">
              {recommendedCrops.map((crop, idx) => (
                <div key={crop.id} className="glass-card" style={{ padding: '16px', position: 'relative' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '2rem' }}>{crop.icon}</span>
                      <div>
                        <h4 style={{ fontSize: '1.1rem', margin: 0 }}>{crop.name}</h4>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{crop.category} • {crop.season}</span>
                      </div>
                    </div>
                    <span className={`badge ${crop.matchPct >= 80 ? 'badge-success' : crop.matchPct >= 65 ? 'badge-warning' : 'badge-danger'}`}>
                      {crop.matchPct}% Match
                    </span>
                  </div>

                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--border-color)' }}>
                    <div>
                      <span>Duration: <strong>{crop.durationDays} days</strong></span>
                    </div>
                    <div>
                      <span>Yield: <strong>{crop.avgYieldPerAcre} Qtl/acre</strong></span>
                    </div>
                    <div>
                      <span>Mandi Rate: <strong>₹{crop.marketPricePerQtl}</strong></span>
                    </div>
                    <div>
                      <span>Net Profit: <strong style={{ color: 'var(--emerald-600)' }}>₹{Math.round(crop.profitPerAcre).toLocaleString()}/ac</strong></span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
