import React, { useState } from 'react';
import { Layers, Thermometer, Droplets, Leaf, Satellite } from 'lucide-react';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import { PageHeader, ListenButton } from './ui';

export default function NDVIMap({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [selectedZone, setSelectedZone] = useState('zone_a');

  // Zone readings unchanged; colours aligned to the AgriSmart palette.
  const ZONES = {
    zone_a: {
      name: 'Zone A - Main Wheat Field (1.5 Acres)',
      ndviScore: 0.78,
      status: 'High Canopy Chlorophyll Vigor',
      canopyTemp: 24.5,
      waterStress: 'Optimal (No Deficit)',
      color: 'var(--green)',
      tone: 'badge-success',
      bgGradient: 'radial-gradient(circle at 40% 40%, #7DB46C 0%, #3F7F4A 45%, #1D4B30 100%)',
      nitrogenStatus: 'Sufficient'
    },
    zone_b: {
      name: 'Zone B - Cotton Border Field (0.6 Acres)',
      ndviScore: 0.42,
      status: 'Moderate Canopy Chlorophyll Deficit',
      canopyTemp: 28.2,
      waterStress: 'Mild Moisture Stress Detected',
      color: 'var(--orange-700)',
      tone: 'badge-warning',
      bgGradient: 'radial-gradient(circle at 60% 30%, #E3B562 0%, #B07A33 50%, #5A3F22 100%)',
      nitrogenStatus: 'Needs 15kg Nitrogen'
    },
    zone_c: {
      name: 'Zone C - Tomato Vegetable Patch (0.4 Acres)',
      ndviScore: 0.84,
      status: 'Peak Chlorophyll Canopy Density',
      canopyTemp: 23.8,
      waterStress: 'Drip Moisture Optimal',
      color: 'var(--green)',
      tone: 'badge-success',
      bgGradient: 'radial-gradient(circle at 30% 60%, #6AAA5C 0%, #2F6B3F 50%, #143826 100%)',
      nitrogenStatus: 'Optimal Organic Carbon'
    }
  };

  const currentPlot = ZONES[selectedZone];

  const handleListenNDVI = () => {
    const text = `Satellite Multispectral Analysis for ${currentPlot.name}: Average NDVI Vegetation Index is ${currentPlot.ndviScore}. Status: ${currentPlot.status}.`;
    speakText(text, currentLang);
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Satellite NDVI"
        title="Crop health from space"
        description="Sentinel-2 & Landsat 10-metre imagery shows canopy vigour and water stress for each part of your farm."
        actions={<ListenButton onClick={handleListenNDVI} label={t.voice.listen} />}
      />

      <div className="split">
        <aside className="stack">
          <section className="card">
            <div className="card-head">
              <h3><Layers size={18} /> Field zones</h3>
            </div>
            <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {Object.keys(ZONES).map((key) => {
                const z = ZONES[key];
                return (
                  <button
                    key={key}
                    onClick={() => setSelectedZone(key)}
                    className={`select-row ${selectedZone === key ? 'active' : ''}`}
                  >
                    <span style={{ width: 32, height: 32, borderRadius: 8, background: z.bgGradient, flexShrink: 0 }} />
                    <div className="grow">
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{z.name.split('(')[0].trim()}</div>
                      <div className="muted" style={{ fontSize: '0.76rem' }}>{(z.name.match(/\((.*)\)/) || [])[1]}</div>
                    </div>
                    <span className={`badge ${z.tone}`}>{z.ndviScore}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card card-pad">
            <div className="stat-label" style={{ marginBottom: 10 }}>NDVI scale</div>
            <div style={{ height: 10, borderRadius: 10, background: 'linear-gradient(90deg, #6B4E2E 0%, #C99A45 35%, #6FA35F 70%, #1D4B30 100%)' }} />
            <div className="row-between" style={{ fontSize: '0.74rem', color: 'var(--muted)', marginTop: 8 }}>
              <span>0.1 Bare soil</span>
              <span>0.4 Moderate</span>
              <span>0.85 Dense</span>
            </div>
          </section>
        </aside>

        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head">
            <div>
              <h3><Satellite size={18} /> {currentPlot.name.split('(')[0].trim()}</h3>
              <div className="sub" style={{ marginTop: 2 }}>{farmProfile.locationName.split('(')[0].trim()}</div>
            </div>
            <span className="badge badge-neutral">10 m / pixel</span>
          </div>

          <div style={{
            height: 320,
            background: currentPlot.bgGradient,
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <div style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: 'linear-gradient(rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.07) 1px, transparent 1px)',
              backgroundSize: '36px 36px'
            }} />
            <div style={{
              position: 'relative',
              padding: '16px 22px',
              background: 'rgba(16, 28, 20, 0.78)',
              borderRadius: 14,
              color: '#fff',
              textAlign: 'center',
              border: '1px solid rgba(255,255,255,0.14)'
            }}>
              <div style={{ fontSize: '0.74rem', letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>Average NDVI</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.6rem', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1 }} className="tnum">
                {currentPlot.ndviScore}
              </div>
              <div style={{ fontSize: '0.84rem', opacity: 0.85 }}>{currentPlot.status}</div>
            </div>
          </div>

          <div className="metric-row">
            <div>
              <div className="stat-label row" style={{ gap: 6 }}><Thermometer size={14} /> Canopy temperature</div>
              <div className="stat-value" style={{ fontSize: '1.15rem' }}>{currentPlot.canopyTemp}°C</div>
            </div>
            <div>
              <div className="stat-label row" style={{ gap: 6 }}><Droplets size={14} /> Water stress</div>
              <div className="stat-value" style={{ fontSize: '1rem', color: currentPlot.color }}>{currentPlot.waterStress}</div>
            </div>
            <div>
              <div className="stat-label row" style={{ gap: 6 }}><Leaf size={14} /> Nitrogen status</div>
              <div className="stat-value" style={{ fontSize: '1rem' }}>{currentPlot.nitrogenStatus}</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
