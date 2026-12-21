import React, { useState } from 'react';
import { MapPin, Navigation, Search, Loader2, FlaskConical, Tractor, Info } from 'lucide-react';
import { geocode, detectGps } from '../../services/weatherApi';
import { SOIL_TYPES, SEASONS, STATES, datasetRangeWarnings } from '../../utils/cropValidation';
import SoilCardUpload from './SoilCardUpload';

const PREVIOUS_CROPS = ['rice', 'maize', 'cotton', 'groundnut', 'blackgram', 'mungbean', 'pigeonpeas', 'chickpea', 'sugarcane', 'chilli', 'sorghum', 'fallow'];

function Field({ id, label, error, ct, children, hint }) {
  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>{label}</label>
      {children}
      {hint && <span className="crop-hint">{hint}</span>}
      {error && <span className="crop-error" id={`${id}-err`} role="alert">{ct.err[error] || error}</span>}
    </div>
  );
}

export default function CropInputForm({ ct, form, setField, errors, mode, setMode, disabled }) {
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState([]);
  const [geoState, setGeoState] = useState({ loading: false, error: '' });
  const set = (k) => (e) => setField(k, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  const inv = (k) => (errors[k] ? { 'aria-invalid': true, 'aria-describedby': `${k}-err` } : {});

  const doSearch = async () => {
    if (query.trim().length < 2) return;
    setGeoState({ loading: true, error: '' });
    try {
      const r = await geocode(query.trim());
      setPlaces(r.results);
      setGeoState({ loading: false, error: r.results.length ? '' : 'No places found in India.' });
    } catch (e) {
      setGeoState({ loading: false, error: e.message });
    }
  };
  const pickPlace = (p) => {
    if (p.state && STATES.includes(p.state)) setField('state', p.state);
    setField('district', (p.district || '').replace(/ district$/i, ''));
    setField('village', p.name || '');
    setField('latitude', p.latitude);
    setField('longitude', p.longitude);
    setField('elevation', p.elevation_m ?? '');
    setPlaces([]);
  };
  const doGps = async () => {
    setGeoState({ loading: true, error: '' });
    try {
      const pos = await detectGps();
      setField('latitude', pos.latitude);
      setField('longitude', pos.longitude);
      setField('elevation', '');
      setGeoState({ loading: false, error: '' });
    } catch (e) {
      setGeoState({ loading: false, error: e.message });
    }
  };
  const rangeWarn = mode === 'advanced' ? datasetRangeWarnings(form) : [];
  const nutrientUnit = mode === 'soilCard' ? 'kg/ha' : ct.units.datasetScale;

  return (
    <fieldset disabled={disabled} style={{ border: 'none', minWidth: 0 }}>
      {/* SECTION 2 — INPUT MODE */}
      <div className="crop-section">
        <h3 className="crop-h3">{ct.sections.mode}</h3>
        <div className="crop-modes" role="radiogroup" aria-label={ct.sections.mode}>
          {['basic', 'advanced', 'soilCard'].map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m}
                    className={`crop-mode ${mode === m ? 'active' : ''}`} onClick={() => setMode(m)}>
              {ct.modes[m]}
            </button>
          ))}
        </div>
        <p className="crop-hint"><Info size={14} /> {ct.modeHelp[mode]}</p>
      </div>

      {/* SECTION A — FARM INFORMATION */}
      <div className="crop-section">
        <h3 className="crop-h3"><Tractor size={18} /> {ct.sections.farm}</h3>
        <div className="crop-search">
          <input className="form-control" placeholder={ct.f.searchPlace} value={query} aria-label={ct.f.searchPlace}
                 onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), doSearch())} />
          <button type="button" className="btn btn-secondary crop-touch" onClick={doSearch} aria-label={ct.f.search}>
            {geoState.loading ? <Loader2 size={18} className="crop-spin" /> : <Search size={18} />}
          </button>
          <button type="button" className="btn btn-outline crop-touch" onClick={doGps} title={ct.f.gps} aria-label={ct.f.gps}>
            <Navigation size={18} />
          </button>
        </div>
        {geoState.error && <p className="crop-error" role="alert">{geoState.error}</p>}
        {places.length > 0 && (
          <ul className="crop-places">
            {places.map((p, i) => (
              <li key={i}><button type="button" onClick={() => pickPlace(p)}>
                <MapPin size={14} /> {p.name}, {p.district}, {p.state}
              </button></li>
            ))}
          </ul>
        )}
        <div className="crop-grid-fields">
          <Field id="state" label={ct.f.state} error={errors.state} ct={ct}>
            <select id="state" className="form-select" value={form.state} onChange={set('state')} {...inv('state')}>
              <option value="">—</option>
              {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field id="district" label={ct.f.district} ct={ct}>
            <input id="district" className="form-control" value={form.district} onChange={set('district')} maxLength={80} />
          </Field>
          <Field id="village" label={ct.f.village} ct={ct}>
            <input id="village" className="form-control" value={form.village} onChange={set('village')} maxLength={80} />
          </Field>
          <Field id="latitude" label={`${ct.f.lat} / ${ct.f.lon}`} error={errors.latitude} ct={ct}>
            <div className="crop-inline">
              <input id="latitude" className="form-control" type="number" step="any" inputMode="decimal" value={form.latitude}
                     onChange={set('latitude')} aria-label={ct.f.lat} {...inv('latitude')} />
              <input className="form-control" type="number" step="any" inputMode="decimal" value={form.longitude}
                     onChange={set('longitude')} aria-label={ct.f.lon} />
            </div>
          </Field>
          <Field id="farmArea" label={ct.f.area} error={errors.farmArea} ct={ct}>
            <div className="crop-inline">
              <input id="farmArea" className="form-control" type="number" min="0" step="0.1" inputMode="decimal"
                     value={form.farmArea} onChange={set('farmArea')} {...inv('farmArea')} />
              <select className="form-select" value={form.areaUnit} onChange={set('areaUnit')} aria-label={ct.f.unit}>
                <option value="acre">{ct.f.acre}</option>
                <option value="hectare">{ct.f.hectare}</option>
              </select>
            </div>
          </Field>
          <Field id="soilType" label={ct.f.soilType} error={errors.soilType} ct={ct}>
            <select id="soilType" className="form-select" value={form.soilType} onChange={set('soilType')} {...inv('soilType')}>
              {SOIL_TYPES.map((s) => <option key={s} value={s}>{ct.opt.soil[s]}</option>)}
            </select>
          </Field>
          <Field id="season" label={ct.f.season} error={errors.season} ct={ct}>
            <select id="season" className="form-select" value={form.season} onChange={set('season')}>
              {SEASONS.map((s) => <option key={s} value={s}>{ct.opt.season[s]}</option>)}
            </select>
          </Field>
          <Field id="previousCrop" label={ct.f.previousCrop} ct={ct}>
            <select id="previousCrop" className="form-select" value={form.previousCrop} onChange={set('previousCrop')}>
              <option value="">{ct.opt.none}</option>
              {PREVIOUS_CROPS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field id="irrigation" label={ct.f.irrigation} error={errors.irrigation} ct={ct}>
            <select id="irrigation" className="form-select" value={form.irrigation} onChange={set('irrigation')}>
              {Object.entries(ct.opt.irrigation).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field id="irrigationSource" label={ct.f.irrigationSource} ct={ct}>
            <select id="irrigationSource" className="form-select" value={form.irrigationSource} onChange={set('irrigationSource')}>
              <option value="">{ct.opt.none}</option>
              {Object.entries(ct.opt.source).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field id="waterAvailability" label={ct.f.water} error={errors.waterAvailability} ct={ct}>
            <select id="waterAvailability" className="form-select" value={form.waterAvailability} onChange={set('waterAvailability')}>
              {Object.entries(ct.opt.water).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field id="preferredDuration" label={ct.f.duration} ct={ct}>
            <select id="preferredDuration" className="form-select" value={form.preferredDuration} onChange={set('preferredDuration')}>
              {Object.entries(ct.opt.duration).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field id="objective" label={ct.f.objective} ct={ct}>
            <select id="objective" className="form-select" value={form.objective} onChange={set('objective')}>
              {Object.entries(ct.opt.objective).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field id="budget" label={ct.f.budget} error={errors.budget} ct={ct}>
            <input id="budget" className="form-control" type="number" min="0" step="1000" inputMode="numeric"
                   value={form.budget} onChange={set('budget')} {...inv('budget')} />
          </Field>
        </div>
      </div>

      {/* SECTION B — SOIL PARAMETERS */}
      <div className="crop-section">
        <h3 className="crop-h3"><FlaskConical size={18} /> {ct.sections.soil}</h3>
        {mode === 'soilCard' && (
          <SoilCardUpload ct={ct} form={form} setField={setField} onExtracted={(parsed) => {
            const map = { nitrogen: 'nitrogen', phosphorus: 'phosphorus', potassium: 'potassium', ph: 'ph', organicCarbon: 'organicCarbon', ec: 'ec' };
            for (const [k, fk] of Object.entries(map)) setField(fk, parsed.values[k]?.value ?? '');
            if (parsed.testDate) setField('testDate', parsed.testDate);
            setField('soilCardConfirmed', false);
          }} />
        )}
        {mode === 'advanced' && (
          <>
            <p className="crop-hint"><Info size={14} /> {ct.units.datasetNote}</p>
            <div className="crop-grid-fields">
              {[['nitrogen', ct.f.n], ['phosphorus', ct.f.p], ['potassium', ct.f.k]].map(([k, label]) => (
                <Field key={k} id={k} label={`${label} (${nutrientUnit})`} error={errors[k]} ct={ct}
                       hint={rangeWarn.includes(k) ? `⚠ ${ct.units.outOfRange}` : undefined}>
                  <input id={k} className="form-control" type="number" min="0" step="1" inputMode="decimal"
                         value={form[k]} onChange={set(k)} {...inv(k)} />
                </Field>
              ))}
            </div>
          </>
        )}
        {mode !== 'soilCard' && (
          <div className="crop-grid-fields">
            <Field id="ph" label={`${ct.f.ph}${mode === 'basic' ? ` (${ct.f.optional})` : ''}`} error={errors.ph} ct={ct}>
              <input id="ph" className="form-control" type="number" min="0" max="14" step="0.1" inputMode="decimal"
                     value={form.ph} onChange={set('ph')} {...inv('ph')} />
            </Field>
            <Field id="moisture" label={`${ct.f.moisture} (${ct.f.optional})`} error={errors.moisture} ct={ct}>
              <input id="moisture" className="form-control" type="number" min="0" max="100" step="1" inputMode="decimal"
                     value={form.moisture} onChange={set('moisture')} />
            </Field>
            <Field id="organicCarbon" label={`${ct.f.oc} (${ct.f.optional})`} error={errors.organicCarbon} ct={ct}>
              <input id="organicCarbon" className="form-control" type="number" min="0" step="0.01" inputMode="decimal"
                     value={form.organicCarbon} onChange={set('organicCarbon')} />
            </Field>
            <Field id="ec" label={`${ct.f.ec} (${ct.f.optional})`} error={errors.ec} ct={ct}>
              <input id="ec" className="form-control" type="number" min="0" step="0.01" inputMode="decimal"
                     value={form.ec} onChange={set('ec')} />
            </Field>
          </div>
        )}
        {mode === 'soilCard' && errors.soilCardConfirmed && <p className="crop-error" role="alert">{ct.err.confirmCard}</p>}
        {mode === 'soilCard' && ['nitrogen', 'phosphorus', 'potassium', 'ph'].some((k) => errors[k]) &&
          <p className="crop-error" role="alert">{ct.err.fixErrors}</p>}
      </div>
    </fieldset>
  );
}
