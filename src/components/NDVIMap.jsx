import React, { useState } from 'react';
import { Layers, Sun, Eye, Volume2, ShieldCheck, AlertCircle, RefreshCw, CheckCircle } from 'lucide-react';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';

export default function NDVIMap({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [selectedZone, setSelectedZone] = useState('zone_a');

  const ZONES = {
    zone_a: {
      name: 'Zone A - Main Wheat Field (1.5 Acres)',
      ndviScore: 0.78,
      status: 'High Canopy Chlorophyll Vigor',
      canopyTemp: 24.5,
      waterStress: 'Optimal (No Deficit)',
      color: '#10b981',
      bgGradient: 'radial-gradient(circle at 40% 40%, #00e676 0%, #1b5e20 70%, #0d2818 100%)',
      nitrogenStatus: 'Sufficient'
    },
    zone_b: {
      name: 'Zone B - Cotton Border Field (0.6 Acres)',
      ndviScore: 0.42,
      status: 'Moderate Canopy Chlorophyll Deficit',
      canopyTemp: 28.2,
      waterStress: 'Mild Moisture Stress Detected',
      color: '#f59e0b',
      bgGradient: 'radial-gradient(circle at 60% 30%, #fbc02d 0%, #e65100 60%, #3e2723 100%)',
      nitrogenStatus: 'Needs 15kg Nitrogen'
    },
    zone_c: {
      name: 'Zone C - Tomato Vegetable Patch (0.4 Acres)',
      ndviScore: 0.84,
      status: 'Peak Chlorophyll Canopy Density',
      canopyTemp: 23.8,
      waterStress: 'Drip Moisture Optimal',
      color: '#0284c7',
      bgGradient: 'radial-gradient(circle at 30% 60%, #00b0ff 0%, #0d47a1 70%, #0a192f 100%)',
      nitrogenStatus: 'Optimal Organic Carbon'
    }
  };

  const currentPlot = ZONES[selectedZone];

  const handleListenNDVI = () => {
    const text = `Satellite Multispectral Analysis for ${currentPlot.name}: Average NDVI Vegetation Index is ${currentPlot.ndviScore}. Status: ${currentPlot.status}.`;
    speakText(text, currentLang);
  };

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      
      {/* Top Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.12), rgba(16, 185, 129, 0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Layers size={24} style={{ color: 'var(--sky-500)' }} />
              Satellite Multispectral NDVI Vegetation Health Map
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Sentinel-2 & Landsat 10-meter satellite imagery calculating crop canopy chlorophyll vigor & water stress index.
            </p>
          </div>
          <button className="btn btn-accent" onClick={handleListenNDVI}>
            <Volume2 size={18} />
            {t.voice.listen}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '20px' }}>
        
        {/* Left Column: Farm Zone Selector & Legend */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          <div className="glass-card" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>Select Farm Field Zone</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {Object.keys(ZONES).map((key) => {
                const z = ZONES[key];
                return (
                  <button
                    key={key}
                    onClick={() => setSelectedZone(key)}
                    style={{
                      padding: '12px',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color)',
                      background: selectedZone === key ? 'var(--bg-tertiary)' : 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{z.name.split('(')[0]}</div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{z.status.split(' ')[0]}</span>
                    </div>
                    <span className="badge" style={{ background: `${z.color}20`, color: z.color }}>
                      NDVI {z.ndviScore}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* NDVI Scale Legend */}
          <div className="glass-card" style={{ padding: '16px' }}>
            <h4 style={{ fontSize: '0.95rem', marginBottom: '10px', color: 'var(--text-secondary)' }}>NDVI Vegetation Vigor Scale:</h4>
            
            <div style={{ height: '14px', borderRadius: '8px', background: 'linear-gradient(90deg, #3e2723 0%, #d97706 35%, #10b981 70%, #00e676 100%)', marginBottom: '8px' }}></div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <span>0.1 (Bare Soil)</span>
              <span>0.4 (Moderate)</span>
              <span>0.85 (High Chlorophyll)</span>
            </div>
          </div>

        </div>

        {/* Right Column: Satellite Map Canvas Display & Analytics */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Simulated Satellite Multispectral Canvas */}
          <div className="glass-panel" style={{ padding: '20px', borderRadius: '18px', position: 'relative', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Eye size={18} style={{ color: 'var(--emerald-500)' }} />
                <h3 style={{ fontSize: '1.2rem', margin: 0 }}>{currentPlot.name}</h3>
              </div>
              <span className="badge badge-success">Resolution: 10m / Pixel</span>
            </div>

            {/* Simulated Satellite Map Container */}
            <div style={{
              width: '100%',
              height: '280px',
              borderRadius: '14px',
              background: currentPlot.bgGradient,
              position: 'relative',
              boxShadow: 'inset 0 0 40px rgba(0,0,0,0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden'
            }}>
              {/* Satellite Grid Overlay */}
              <div style={{
                position: 'absolute',
                inset: 0,
                backgroundImage: 'linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)',
                backgroundSize: '40px 40px'
              }}></div>

              {/* Target Zone Marker */}
              <div style={{
                position: 'relative',
                padding: '12px 20px',
                background: 'rgba(0,0,0,0.65)',
                backdropFilter: 'blur(6px)',
                borderRadius: '12px',
                color: '#fff',
                textAlign: 'center',
                border: `2px solid ${currentPlot.color}`
              }}>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: currentPlot.color }}>
                  NDVI {currentPlot.ndviScore}
                </div>
                <span style={{ fontSize: '0.82rem' }}>{currentPlot.status}</span>
              </div>
            </div>

            {/* Analytics Breakdown Grid */}
            <div className="grid-3" style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Canopy Temperature</span>
                <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{currentPlot.canopyTemp}°C</div>
              </div>

              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Water Deficit Stress</span>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: currentPlot.color }}>{currentPlot.waterStress}</div>
              </div>

              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Nitrogen Status</span>
                <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{currentPlot.nitrogenStatus}</div>
              </div>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}
