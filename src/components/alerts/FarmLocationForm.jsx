import React, { useState } from 'react';
import { MapPin, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { saveFarmerProfile } from '../../services/alertsApi';
import { getAlertT } from '../../utils/alertStrings';
import { STATES } from '../../utils/cropValidation';
import { REGIONS } from '../../data/agriData';
import { useCropList } from './useCropNames';

/** The farmer's confirmed farm location: the only location used for alert targeting. */
export default function FarmLocationForm({ lang, onSaved }) {
  const { currentUser, refreshUser } = useAuth();
  const at = getAlertT(lang);
  const crops = useCropList();
  const farm = currentUser?.farm || {};
  const [f, setF] = useState({
    state: farm.state || '', district: farm.district || '', village: farm.village || '', region_id: farm.region_id || '',
    active_crops: farm.active_crops || [], season: farm.season || '', preferred_language: farm.preferred_language || (lang === 'te' ? 'te' : 'en'),
    confirm_location: false,
  });
  const [state, setState] = useState({ busy: false, ok: '', err: '' });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const toggleCrop = (id) => setF((x) => ({ ...x, active_crops: x.active_crops.includes(id) ? x.active_crops.filter((c) => c !== id) : [...x.active_crops, id] }));

  const submit = async (e) => {
    e.preventDefault();
    if (!f.confirm_location) { setState({ busy: false, ok: '', err: at.profile.confirm }); return; }
    setState({ busy: true, ok: '', err: '' });
    try {
      await saveFarmerProfile({ ...f, region_id: f.region_id || null, season: f.season || null, village: f.village || null });
      await refreshUser();
      setState({ busy: false, ok: at.profile.saved, err: '' });
      onSaved?.();
    } catch (err) {
      setState({ busy: false, ok: '', err: err.details?.length ? err.details.map((d) => d.message).join('; ') : err.message });
    }
  };

  return (
    <form className="al-profile glass-card" onSubmit={submit} aria-labelledby="al-profile-title">
      <h4 id="al-profile-title"><MapPin size={18} /> {at.profile.title}</h4>
      <p className="al-note">{at.profile.gpsNote}</p>
      <div className="al-grid">
        <label className="al-label">{at.profile.state}
          <select className="form-select" required value={f.state} onChange={set('state')}>
            <option value="">{at.profile.none}</option>
            {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="al-label">{at.profile.district}
          <input className="form-control" required minLength={2} maxLength={80} value={f.district} onChange={set('district')} />
        </label>
        <label className="al-label">{at.profile.village}
          <input className="form-control" maxLength={120} value={f.village} onChange={set('village')} />
        </label>
        <label className="al-label">{at.profile.region}
          <select className="form-select" value={f.region_id} onChange={set('region_id')}>
            <option value="">{at.profile.none}</option>
            {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <label className="al-label">{at.profile.season}
          <select className="form-select" value={f.season} onChange={set('season')}>
            <option value="">{at.profile.none}</option>
            <option value="kharif">Kharif</option><option value="rabi">Rabi</option><option value="zaid">Zaid</option>
          </select>
        </label>
        <label className="al-label">{at.profile.language}
          <select className="form-select" value={f.preferred_language} onChange={set('preferred_language')}>
            <option value="en">English</option><option value="te">తెలుగు (Telugu)</option>
          </select>
        </label>
      </div>
      <fieldset className="al-crops">
        <legend className="al-label">{at.profile.crops}</legend>
        {crops.map((c) => (
          <label key={c.id} className={`al-chip ${f.active_crops.includes(c.id) ? 'on' : ''}`}>
            <input type="checkbox" checked={f.active_crops.includes(c.id)} onChange={() => toggleCrop(c.id)} />
            {(lang === 'te' && c.names?.te) || c.names?.en}
          </label>
        ))}
      </fieldset>
      <label className="al-check"><input type="checkbox" checked={f.confirm_location} onChange={set('confirm_location')} /> {at.profile.confirm}</label>
      <button type="submit" className="btn btn-primary al-touch" disabled={state.busy}><Save size={16} /> {at.profile.save}</button>
      {state.ok && <p className="al-ok" role="status">{state.ok}</p>}
      {state.err && <p className="al-err" role="alert">{state.err}</p>}
    </form>
  );
}
