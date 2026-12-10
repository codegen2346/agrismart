import React, { useState, useMemo } from 'react';
import { Droplets, Gauge, Play, Power, CheckCircle, AlertTriangle, Clock, Volume2, Sparkles, Layers } from 'lucide-react';
import { CROPS_DATA } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';

export default function IrrigationGuidance({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [soilMoisture, setSoilMoisture] = useState(28); // Soil moisture %
  const [selectedCropId, setSelectedCropId] = useState('wheat');
  const [growthStage, setGrowthStage] = useState('mid_season');
  const [isPumpActive, setIsPumpActive] = useState(false);

  const targetCrop = useMemo(() => {
    return CROPS_DATA.find(c => c.id === selectedCropId) || CROPS_DATA[0];
  }, [selectedCropId]);

  // Stage multipliers
  const stageMultipliers = {
    initial: 0.6,
    crop_dev: 0.85,
    mid_season: 1.25,
    maturity: 0.7,
    harvest: 0.2
  };

  // Water calculation algorithm
  const baseDeficitMm = Math.max(0, (60 - soilMoisture) * 0.4);
  const stageMultiplier = stageMultipliers[growthStage] || 1.0;
  const calculatedLitersPerAcre = Math.round(baseDeficitMm * 4050 * stageMultiplier);
  const totalWaterLiters = calculatedLitersPerAcre * farmProfile.landAcres;

  // Method durations
  const dripDurationHours = (calculatedLitersPerAcre / 3500).toFixed(1);
  const sprinklerDurationHours = (calculatedLitersPerAcre / 6000).toFixed(1);

  const handleTogglePump = () => {
    setIsPumpActive(!isPumpActive);
    if (!isPumpActive) {
      speakText(`Smart Irrigation Pump initiated. Supplying ${calculatedLitersPerAcre.toLocaleString()} Liters per acre to ${targetCrop.name}.`, currentLang);
    } else {
      speakText('Smart Irrigation Pump deactivated.', currentLang);
    }
  };

  const handleListenAdvisory = () => {
    const text = `Current soil moisture is ${soilMoisture} percent. For ${targetCrop.name} at ${growthStage.replace('_', ' ')} stage, recommended irrigation is ${totalWaterLiters.toLocaleString()} Liters for your ${farmProfile.landAcres} acres. Drip run time: ${dripDurationHours} hours.`;
    speakText(text, currentLang);
  };

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      
      {/* Top Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.12), rgba(6, 78, 59, 0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Droplets size={24} style={{ color: 'var(--sky-500)' }} />
              Intelligent Precision Irrigation Guidance
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Optimizes farm water usage based on real-time soil moisture sensors, crop evapotranspiration & weather forecasts.
            </p>
          </div>
          <button className="btn btn-accent" onClick={handleListenAdvisory}>
            <Volume2 size={18} />
            {t.voice.listen}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '20px' }}>
        
        {/* Soil Moisture & Crop Context Setup */}
        <div className="glass-card" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Gauge size={20} style={{ color: 'var(--sky-500)' }} />
            Field & Moisture Controls
          </h3>

          {/* Soil Moisture Slider */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="form-label">Soil Moisture Content:</span>
              <strong style={{ color: soilMoisture < 30 ? 'var(--rose-600)' : soilMoisture > 70 ? 'var(--sky-600)' : 'var(--emerald-600)' }}>
                {soilMoisture}%
              </strong>
            </div>
            <input
              type="range"
              min="10"
              max="90"
              value={soilMoisture}
              onChange={(e) => setSoilMoisture(parseInt(e.target.value))}
            />
            <span className={`badge ${soilMoisture < 30 ? 'badge-danger' : soilMoisture > 70 ? 'badge-info' : 'badge-success'}`} style={{ marginTop: '6px', alignSelf: 'flex-start' }}>
              {soilMoisture < 30 ? 'Dry - Irrigation Required' : soilMoisture > 70 ? 'Wet - Hold Irrigation' : 'Optimal Moisture'}
            </span>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '16px 0' }} />

          {/* Select Target Crop */}
          <div className="form-group">
            <label className="form-label">Current Farm Crop:</label>
            <select
              className="form-select"
              value={selectedCropId}
              onChange={(e) => setSelectedCropId(e.target.value)}
            >
              {CROPS_DATA.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.waterRequirement.split(' ')[0]} Water)</option>
              ))}
            </select>
          </div>

          {/* Select Crop Growth Stage */}
          <div className="form-group">
            <label className="form-label">Crop Development Stage:</label>
            <select
              className="form-select"
              value={growthStage}
              onChange={(e) => setGrowthStage(e.target.value)}
            >
              <option value="initial">Initial Sowing / Germination (0-20 days)</option>
              <option value="crop_dev">Vegetative Growth (20-50 days)</option>
              <option value="mid_season">Mid-Season Flowering & Grain Filling (Peak Water)</option>
              <option value="maturity">Ripening & Maturation Stage</option>
              <option value="harvest">Pre-Harvest Dry Down</option>
            </select>
          </div>

          {/* Smart Pump Trigger Button */}
          <div style={{ marginTop: '20px' }}>
            <button
              className={`btn ${isPumpActive ? 'btn-accent' : 'btn-primary'}`}
              onClick={handleTogglePump}
              style={{ width: '100%', padding: '12px', fontSize: '1rem' }}
            >
              <Power size={18} />
              {isPumpActive ? 'Stop Drip Valve / Pump' : 'Start Drip Pump Simulator'}
            </button>
            {isPumpActive && (
              <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--emerald-600)', fontSize: '0.85rem' }}>
                <span className="pulse-dot"></span> Pump Active: Flowing at 45 L/min
              </div>
            )}
          </div>
        </div>

        {/* Calculation & Schedule Output */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Main Calculation Card */}
          <div className="glass-panel" style={{ padding: '24px', borderRadius: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
              <div>
                <span className="badge badge-info" style={{ marginBottom: '6px' }}>
                  Smart Water Balance Calculator
                </span>
                <h3 style={{ fontSize: '1.5rem', margin: '4px 0', color: 'var(--text-primary)' }}>
                  Water Requirement for {targetCrop.name}
                </h3>
                <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  Farm Area: {farmProfile.landAcres} Acres • Growth Stage: {growthStage.replace('_', ' ').toUpperCase()}
                </span>
              </div>

              <div style={{ textAlign: 'right', background: 'var(--bg-tertiary)', padding: '14px 20px', borderRadius: '14px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--sky-600)' }}>
                  {totalWaterLiters.toLocaleString()} L
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Total Water Volume Needed</span>
              </div>
            </div>

            {/* Per Acre Breakdown */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Water per Acre</span>
                <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{calculatedLitersPerAcre.toLocaleString()} Liters/acre</div>
              </div>

              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Equivalent Depth</span>
                <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{baseDeficitMm.toFixed(1)} mm</div>
              </div>

              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Next Water Due</span>
                <div style={{ fontSize: '1.15rem', fontWeight: 700, color: soilMoisture < 30 ? 'var(--rose-600)' : 'var(--emerald-600)' }}>
                  {soilMoisture < 30 ? 'IMMEDIATE' : 'In 3 Days'}
                </div>
              </div>
            </div>
          </div>

          {/* Irrigation Method Run Times */}
          <div className="grid-2">
            
            <div className="glass-card" style={{ padding: '20px', borderLeft: '4px solid var(--emerald-500)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <h4 style={{ fontSize: '1.1rem', margin: 0, color: 'var(--emerald-700)' }}>
                  💧 Drip Irrigation (Recommended)
                </h4>
                <span className="badge badge-success">95% Efficiency</span>
              </div>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                Delivers water directly to crop root zone with minimum evaporation losses.
              </p>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                <Clock size={18} style={{ display: 'inline', marginRight: '6px' }} />
                {dripDurationHours} Hours Run Time
              </div>
            </div>

            <div className="glass-card" style={{ padding: '20px', borderLeft: '4px solid var(--sky-500)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <h4 style={{ fontSize: '1.1rem', margin: 0, color: 'var(--sky-600)' }}>
                  🌧️ Overhead Sprinkler System
                </h4>
                <span className="badge badge-info">75% Efficiency</span>
              </div>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                Suitable for closely spaced crops like Wheat, Mustard & Pulses.
              </p>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                <Clock size={18} style={{ display: 'inline', marginRight: '6px' }} />
                {sprinklerDurationHours} Hours Run Time
              </div>
            </div>

          </div>

          {/* Water Saving Tips */}
          <div className="glass-card" style={{ padding: '16px', background: 'var(--bg-tertiary)' }}>
            <h4 style={{ fontSize: '0.95rem', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={16} style={{ color: 'var(--emerald-500)' }} /> Water Conservation Advisory:
            </h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
              Apply organic paddy straw mulching to conserve up to 35% soil moisture. Irrigate during early morning (5:00 AM - 8:00 AM) or evening to minimize evapotranspiration water loss.
            </p>
          </div>

        </div>

      </div>

    </div>
  );
}
