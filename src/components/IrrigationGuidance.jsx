import React, { useState, useMemo } from 'react';
import { Droplets, Gauge, Power, Clock, Sprout, Lightbulb, Waves, CloudDrizzle } from 'lucide-react';
import { CROPS_DATA } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import { PageHeader, ListenButton, CropMark, rangeFill } from './ui';

const STAGES = [
  { id: 'initial', label: 'Sowing / germination', hint: '0–20 days' },
  { id: 'crop_dev', label: 'Vegetative growth', hint: '20–50 days' },
  { id: 'mid_season', label: 'Flowering & grain filling', hint: 'Peak water need' },
  { id: 'maturity', label: 'Ripening & maturation', hint: 'Reducing need' },
  { id: 'harvest', label: 'Pre-harvest dry down', hint: 'Minimal water' }
];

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

  const moistureState = soilMoisture < 30
    ? { label: 'Dry — irrigation required', badge: 'badge-danger', color: 'var(--danger)' }
    : soilMoisture > 70
      ? { label: 'Wet — hold irrigation', badge: 'badge-info', color: 'var(--water)' }
      : { label: 'Optimal moisture', badge: 'badge-success', color: 'var(--green)' };

  const isUrgent = soilMoisture < 30;
  const stage = STAGES.find(s => s.id === growthStage);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Irrigation advisor"
        title="How much water does your crop need?"
        description="Set the current soil moisture, crop and growth stage. AgriSmart calculates the water volume and pump run time for your field."
        actions={<ListenButton onClick={handleListenAdvisory} label={t.voice.listen} />}
      />

      <div className="split">
        {/* ---------------- Inputs ---------------- */}
        <aside className="card sticky-col">
          <div className="card-head">
            <h3><Gauge size={18} /> Field conditions</h3>
          </div>

          <div className="card-body">
            {/* Soil moisture presentation */}
            <div className="field">
              <div className="field-row">
                <span className="form-label">Soil moisture</span>
                <span className="stat-value" style={{ fontSize: '1.6rem', marginTop: 0, color: moistureState.color }}>{soilMoisture}%</span>
              </div>

              <div style={{ position: 'relative', marginTop: 4 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '25fr 50fr 25fr', height: 10, borderRadius: 10, overflow: 'hidden' }}>
                  <div style={{ background: 'var(--danger-50)', borderRight: '2px solid var(--surface)' }} />
                  <div style={{ background: 'var(--green-100)', borderRight: '2px solid var(--surface)' }} />
                  <div style={{ background: 'var(--water-50)' }} />
                </div>
                <div style={{
                  position: 'absolute', top: -4, width: 4, height: 18, borderRadius: 4,
                  left: `calc(${((soilMoisture - 10) / 80) * 100}% - 2px)`,
                  background: 'var(--ink)', transition: 'left 0.2s var(--ease)'
                }} />
              </div>
              <div className="range-scale" style={{ marginTop: 6 }}>
                <span>Dry</span><span>Optimal</span><span>Wet</span>
              </div>

              <input
                type="range"
                min="10"
                max="90"
                value={soilMoisture}
                onChange={(e) => setSoilMoisture(parseInt(e.target.value))}
                style={{ ...rangeFill(soilMoisture, 10, 90), marginTop: 6 }}
                aria-label="Soil moisture"
              />
              <span className={`badge ${moistureState.badge}`} style={{ alignSelf: 'flex-start' }}>{moistureState.label}</span>
            </div>

            <div className="divider" />

            {/* Crop */}
            <div className="field">
              <label className="form-label" htmlFor="irr-crop">Crop in the field</label>
              <select
                id="irr-crop"
                className="form-select"
                value={selectedCropId}
                onChange={(e) => setSelectedCropId(e.target.value)}
              >
                {CROPS_DATA.map(c => (
                  <option key={c.id} value={c.id}>{c.name} ({c.waterRequirement.split(' ')[0]} Water)</option>
                ))}
              </select>
            </div>

            {/* Growth stage */}
            <div className="field">
              <span className="form-label">Growth stage</span>
              <div className="stack-sm" style={{ gap: 6 }}>
                {STAGES.map(s => (
                  <button
                    key={s.id}
                    className={`select-row ${growthStage === s.id ? 'active' : ''}`}
                    onClick={() => setGrowthStage(s.id)}
                    style={{ padding: '9px 12px' }}
                    aria-pressed={growthStage === s.id}
                  >
                    <span style={{
                      width: 16, height: 16, borderRadius: '50%', flexShrink: 0,
                      border: growthStage === s.id ? '5px solid var(--green)' : '1.5px solid var(--line-strong)',
                      background: 'var(--surface)'
                    }} />
                    <span className="grow" style={{ fontSize: '0.86rem', fontWeight: 500 }}>{s.label}</span>
                    <span className="muted" style={{ fontSize: '0.74rem' }}>{s.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="card-foot">
            <button
              className={`btn btn-block ${isPumpActive ? 'btn-accent' : 'btn-primary'}`}
              onClick={handleTogglePump}
              style={{ height: 46 }}
            >
              <Power size={18} />
              {isPumpActive ? 'Stop pump' : 'Start drip pump'}
            </button>
            {isPumpActive && (
              <div className="row" style={{ marginTop: 10, gap: 8, color: 'var(--green)', fontSize: '0.84rem', fontWeight: 500 }}>
                <span className="pulse-dot" /> Pump running · flowing at 45 L/min
              </div>
            )}
          </div>
        </aside>

        {/* ---------------- Recommendation ---------------- */}
        <div className="stack">
          <section className="card">
            <div className="card-body" style={{ paddingTop: 24 }}>
              <div className="row-between wrap" style={{ alignItems: 'flex-start', gap: 20 }}>
                <div>
                  <span className={`badge ${isUrgent ? 'badge-danger' : soilMoisture > 70 ? 'badge-info' : 'badge-success'}`}>
                    {isUrgent ? 'Irrigate today' : soilMoisture > 70 ? 'No irrigation needed' : 'Next irrigation in 3 days'}
                  </span>
                  <h2 style={{ fontSize: '1.35rem', marginTop: 10 }}>Water needed for {targetCrop.name}</h2>
                  <div className="muted" style={{ fontSize: '0.88rem', marginTop: 2 }}>
                    {farmProfile.landAcres} acres · {stage ? stage.label : growthStage}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="stat-hero text-water">{totalWaterLiters.toLocaleString()}<span style={{ fontSize: '1.1rem', fontWeight: 600, marginLeft: 4 }}>L</span></div>
                  <div className="stat-label">Total for your field</div>
                </div>
              </div>
            </div>
            <div className="metric-row">
              <div>
                <div className="stat-label">Per acre</div>
                <div className="stat-value" style={{ fontSize: '1.15rem' }}>{calculatedLitersPerAcre.toLocaleString()} <small>L</small></div>
              </div>
              <div>
                <div className="stat-label">Equivalent depth</div>
                <div className="stat-value" style={{ fontSize: '1.15rem' }}>{baseDeficitMm.toFixed(1)} <small>mm</small></div>
              </div>
              <div>
                <div className="stat-label">Next water due</div>
                <div className="stat-value" style={{ fontSize: '1.15rem', color: isUrgent ? 'var(--danger)' : 'var(--green)' }}>
                  {isUrgent ? 'Immediately' : 'In 3 days'}
                </div>
              </div>
            </div>
          </section>

          {/* Methods */}
          <div className="grid-2">
            <section className="card card-pad">
              <div className="row-between">
                <div className="icon-tile water"><Waves size={20} /></div>
                <span className="badge badge-success">Recommended · 95% efficient</span>
              </div>
              <h3 style={{ fontSize: '1.02rem', marginTop: 16 }}>Drip irrigation</h3>
              <p className="muted" style={{ fontSize: '0.86rem', marginTop: 4 }}>
                Delivers water directly to the root zone with minimum evaporation losses.
              </p>
              <div className="row" style={{ gap: 8, marginTop: 16 }}>
                <Clock size={18} className="muted" />
                <span className="stat-value" style={{ marginTop: 0, fontSize: '1.4rem' }}>{dripDurationHours} <small>hours run time</small></span>
              </div>
            </section>

            <section className="card card-pad">
              <div className="row-between">
                <div className="icon-tile neutral"><CloudDrizzle size={20} /></div>
                <span className="badge badge-neutral">75% efficient</span>
              </div>
              <h3 style={{ fontSize: '1.02rem', marginTop: 16 }}>Overhead sprinkler</h3>
              <p className="muted" style={{ fontSize: '0.86rem', marginTop: 4 }}>
                Suitable for closely spaced crops like wheat, mustard and pulses.
              </p>
              <div className="row" style={{ gap: 8, marginTop: 16 }}>
                <Clock size={18} className="muted" />
                <span className="stat-value" style={{ marginTop: 0, fontSize: '1.4rem' }}>{sprinklerDurationHours} <small>hours run time</small></span>
              </div>
            </section>
          </div>

          {/* Crop information */}
          <section className="card">
            <div className="card-head">
              <h3><Sprout size={18} /> Crop information</h3>
            </div>
            <div className="card-body row" style={{ gap: 16, alignItems: 'flex-start' }}>
              <CropMark name={targetCrop.name} size="lg" />
              <div className="grow" style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{targetCrop.name} <span className="muted" style={{ fontWeight: 500 }}>· {targetCrop.hindiName}</span></div>
                <div className="grid-3" style={{ marginTop: 12, gap: 12 }}>
                  <div>
                    <div className="stat-label">Seasonal water need</div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: 2 }}>{targetCrop.waterRequirement}</div>
                  </div>
                  <div>
                    <div className="stat-label">Crop duration</div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: 2 }}>{targetCrop.durationDays} days</div>
                  </div>
                  <div>
                    <div className="stat-label">Season</div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: 2 }}>{targetCrop.season}</div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="callout">
            <Lightbulb size={18} style={{ color: 'var(--orange-700)' }} />
            <div>
              <strong>Save water:</strong> Apply paddy straw mulch to conserve up to 35% soil moisture. Irrigate in the early morning (5–8 AM) or evening to reduce evaporation loss.
            </div>
          </div>

          <p className="muted" style={{ fontSize: '0.78rem', display: 'flex', gap: 6, alignItems: 'center' }}>
            <Droplets size={13} /> Estimates assume 4,050 litres per mm per acre and standard pump flow rates.
          </p>
        </div>
      </div>
    </div>
  );
}
