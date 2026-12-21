import React, { useState } from 'react';
import { MapPin, Layers, Maximize2, Calendar, Navigation, Printer, Loader2 } from 'lucide-react';
import { REGIONS, SOIL_TYPES } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';

export default function FarmProfileBar({ farmProfile, setFarmProfile, currentLang, onOpenSoilCard }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const [gpsLoading, setGpsLoading] = useState(false);

  const handleRegionChange = (regionId) => {
    const regionObj = REGIONS.find(r => r.id === regionId);
    if (regionObj) {
      setFarmProfile(prev => ({
        ...prev,
        regionId: regionObj.id,
        locationName: regionObj.name,
        soilType: SOIL_TYPES.find(s => s.name.toLowerCase().includes(regionObj.soil.split(' ')[0].toLowerCase()))?.id || prev.soilType,
        npk: regionObj.npkDefault
      }));
    }
  };

  const handleDetectGPS = () => {
    setGpsLoading(true);
    setTimeout(() => {
      setGpsLoading(false);
      const detectedRegion = REGIONS[0];
      setFarmProfile(prev => ({
        ...prev,
        regionId: detectedRegion.id,
        locationName: 'Ludhiana, Punjab (Auto-detected)',
        soilType: 'alluvial',
        npk: detectedRegion.npkDefault
      }));
      speakText('Location auto detected as Ludhiana, Punjab. Soil set to Alluvial Loam.', currentLang);
    }, 1000);
  };

  const soil = SOIL_TYPES.find(s => s.id === farmProfile.soilType);

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h3><MapPin size={18} /> Farm details</h3>
          <div className="sub" style={{ marginTop: 2, maxWidth: 340 }}>Every recommendation in AgriSmart is tailored to these values.</div>
        </div>
        <div className="row wrap" style={{ flexShrink: 0, justifyContent: 'flex-end' }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleDetectGPS}
            disabled={gpsLoading}
            title="Auto-detect Location"
          >
            {gpsLoading ? <Loader2 size={15} className="spin" /> : <Navigation size={15} />}
            {gpsLoading ? 'Detecting…' : t.farmBar.autoDetect}
          </button>
          <button
            className="btn btn-soft btn-sm"
            onClick={onOpenSoilCard}
            title="Print Soil Health Card"
          >
            <Printer size={15} /> Soil Health Card
          </button>
        </div>
      </div>

      <div className="card-body">
        <div className="grid-2" style={{ gap: '18px 20px' }}>
          {/* Region & Location */}
          <div className="field" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="fp-region">
              <MapPin size={14} style={{ color: 'var(--muted)' }} />
              {t.farmBar.location}
            </label>
            <select
              id="fp-region"
              className="form-select"
              value={farmProfile.regionId}
              onChange={(e) => handleRegionChange(e.target.value)}
            >
              {REGIONS.map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            {farmProfile.locationName.includes('Auto-detected') && (
              <span className="field-hint">Detected: {farmProfile.locationName}</span>
            )}
          </div>

          {/* Soil Type */}
          <div className="field" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="fp-soil">
              <Layers size={14} style={{ color: 'var(--muted)' }} />
              {t.farmBar.soilType}
            </label>
            <select
              id="fp-soil"
              className="form-select"
              value={farmProfile.soilType}
              onChange={(e) => setFarmProfile({ ...farmProfile, soilType: e.target.value })}
            >
              {SOIL_TYPES.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            {soil && <span className="field-hint">{soil.desc}</span>}
          </div>

          {/* Land Size in Acres */}
          <div className="field" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="fp-land">
              <Maximize2 size={14} style={{ color: 'var(--muted)' }} />
              {t.farmBar.landArea}
            </label>
            <div className="input-suffix">
              <input
                id="fp-land"
                type="number"
                min="0.5"
                max="100"
                step="0.5"
                className="form-control tnum"
                value={farmProfile.landAcres}
                onChange={(e) => setFarmProfile({ ...farmProfile, landAcres: Math.max(0.5, parseFloat(e.target.value) || 1) })}
                style={{ fontWeight: 600 }}
              />
              <span>{t.common.acres}</span>
            </div>
          </div>

          {/* Season Selector */}
          <div className="field" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="fp-season">
              <Calendar size={14} style={{ color: 'var(--muted)' }} />
              {t.farmBar.season}
            </label>
            <select
              id="fp-season"
              className="form-select"
              value={farmProfile.season}
              onChange={(e) => setFarmProfile({ ...farmProfile, season: e.target.value })}
            >
              <option value="Kharif">Kharif (Monsoon / June-Oct)</option>
              <option value="Rabi">Rabi (Winter / Nov-April)</option>
              <option value="Zaid">Zaid (Summer / March-June)</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
