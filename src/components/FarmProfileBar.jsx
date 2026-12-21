import React, { useState } from 'react';
import { MapPin, Layers, Maximize2, Calendar, Navigation, Printer } from 'lucide-react';
import { REGIONS, SOIL_TYPES } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';


export default function FarmProfileBar({ farmProfile, setFarmProfile, currentLang, onOpenSoilCard }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const [gpsLoading, setGpsLoading] = useState(false);

  const request = React.useRef(0);
  const [notice,setNotice] = useState('');
  React.useEffect(() => () => {
    request.current++;
  }, []);
  const handleRegionChange = (regionId) => {
    request.current++;
    setGpsLoading(false);
    setNotice('');
    const regionObj = REGIONS.find(r => r.id === regionId);
    if (regionObj) {
      setFarmProfile(prev => ({
        ...prev,
        weatherGPS: null, regionId: regionObj.id,
        locationName: regionObj.name,
        soilType: SOIL_TYPES.find(s => s.name.toLowerCase().includes(regionObj.soil.split(' ')[0].toLowerCase()))?.id || prev.soilType,
        npk: regionObj.npkDefault
      }));
    }
  };

  const handleDetectGPS = () => {
    const token = ++request.current;
    setNotice('');
    if (farmProfile.weatherGPS) {
      setFarmProfile(p => ({
        ...p,
        weatherGPS: null
      }));
      return;
    }
    if (!navigator.geolocation || !window.isSecureContext) {
      setNotice(
        'GPS needs HTTPS or localhost. Regional weather remains active.'
      );
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      ({coords}) => {
        if (token !== request.current) return;
        setGpsLoading(false);
        const point = [
          Number(coords.latitude.toFixed(3)),
          Number(coords.longitude.toFixed(3))
        ];
        setFarmProfile(p => ({
          ...p,
          weatherGPS: point
        }));
      },
      err => {
        if (token !== request.current) return;
        setGpsLoading(false);
        setNotice(
          err.code === 1
            ? 'Location permission denied. Using regional weather.'
            : 'Location unavailable. Using regional weather.'
        );
      },
      {
        timeout: 12000,
        maximumAge: 0,
        enableHighAccuracy: true
      }
    );
  };

  return (
    <div className="glass-panel" style={{ margin: '0 16px 16px 16px', padding: '16px 20px', borderRadius: '16px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', alignItems: 'end' }}>
        
        {/* Region & Location */}
        <div>
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MapPin size={16} style={{ color: 'var(--emerald-500)' }} />
            {t.farmBar.location}
          </label>
          <select
            className="form-select"
            value={farmProfile.regionId}
            onChange={(e) => handleRegionChange(e.target.value)}
            style={{ width: '100%' }}
          >
            {REGIONS.map(r => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <small
            role="status"
            style={{
              display:"block",
              marginTop:"6px",
              fontSize:"0.75rem"
            }}
          >
            {notice || (
              gpsLoading
                ? 'Detecting location...'
                : farmProfile.weatherGPS
                ? 'Weather uses your device location.'
                : 'GPS shares approximate coordinates with Open-Meteo for weather.'
            )}
          </small>
        </div>

        {/* Soil Type */}
        <div>
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Layers size={16} style={{ color: 'var(--emerald-500)' }} />
            {t.farmBar.soilType}
          </label>
          <select
            className="form-select"
            value={farmProfile.soilType}
            onChange={(e) => setFarmProfile({ ...farmProfile, soilType: e.target.value })}
            style={{ width: '100%' }}
          >
            {SOIL_TYPES.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        {/* Land Size in Acres */}
        <div>
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Maximize2 size={16} style={{ color: 'var(--emerald-500)' }} />
            {t.farmBar.landArea}
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input
              type="number"
              min="0.5"
              max="100"
              step="0.5"
              className="form-control"
              value={farmProfile.landAcres}
              onChange={(e) => setFarmProfile({ ...farmProfile, landAcres: Math.max(0.5, parseFloat(e.target.value) || 1) })}
              style={{ width: '90px', fontWeight: 700 }}
            />
            <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{t.common.acres}</span>
          </div>
        </div>

        {/* Season Selector */}
        <div>
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Calendar size={16} style={{ color: 'var(--emerald-500)' }} />
            {t.farmBar.season}
          </label>
          <select
            className="form-select"
            value={farmProfile.season}
            onChange={(e) => setFarmProfile({ ...farmProfile, season: e.target.value })}
            style={{ width: '100%' }}
          >
            <option value="Kharif">Kharif (Monsoon / June-Oct)</option>
            <option value="Rabi">Rabi (Winter / Nov-April)</option>
            <option value="Zaid">Zaid (Summer / March-June)</option>
          </select>
        </div>

        {/* Printable Soil Card Button & GPS */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            className="btn btn-primary"
            onClick={onOpenSoilCard}
            style={{ padding: '10px 12px', fontSize: '0.85rem', flex: 1 }}
            title="Print Soil Health Card"
          >
            <Printer size={16} /> Soil Card
          </button>

          <button
            className="btn btn-outline"
            onClick={handleDetectGPS}
            disabled={gpsLoading}
            style={{ padding: '10px', fontSize: '0.85rem' }}
            title="Switch weather location"
          >
            <Navigation size={16}/>
            {gpsLoading
              ? 'Detecting...'
              : farmProfile.weatherGPS
              ? 'Use region'
              : 'GPS'}
          </button>
        </div>

      </div>
    </div>
  );
}
