import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, CloudRain, Eye, EyeOff, Loader2, Paperclip, Save, Send, Users, X,
} from 'lucide-react';
import * as api from '../../services/alertsApi';
import { geocode } from '../../services/weatherApi';
import { formatIST, istInputToISO } from '../../utils/alertTime';
import { EXTRA_LANGS, emptyForm, formFromAlert, newId, split, toPayload, validate } from './alertFormModel';
import { getAlertT } from '../../utils/alertStrings';
import AlertCard from '../alerts/AlertCard';

const REGION_NAMES = { punjab_plains: 'Indo-Gangetic Plains', deccan_plateau: 'Deccan Plateau', coastal_south: 'Coastal Southern Region',
  central_india: 'Central Highlands', eastern_deltas: 'Eastern Delta Region' };
const MAX_UPLOAD = 2 * 1024 * 1024;
const ALLOWED = ['image/png', 'image/jpeg', 'application/pdf'];
const at = getAlertT('en');

const STEPS = ['Message', 'Who gets it', 'When', 'Review & publish'];
/** Which step each validation error belongs to, so "Next" only checks the current step. */
const stepOf = (key) => {
  if (['title', 'description', 'recommended_action', 'te'].includes(key) || key.startsWith('extra_')) return 0;
  if (['audience', 'villagesText'].includes(key)) return 1;
  return 2;
};

function Field({ label, error, children, id, hint }) {
  return (
    <div className="bc-field">
      <label className="bc-label" htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <p className="bc-err" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  );
}

function Chips({ options, value, onChange, label }) {
  return (
    <div className="bc-chips" role="group" aria-label={label}>
      {options.map(([id, name]) => {
        const on = value.includes(id);
        return (
          <button key={id} type="button" className={`chip ${on ? 'active' : ''}`} aria-pressed={on}
                  onClick={() => onChange(on ? value.filter((v) => v !== id) : [...value, id])}>{name}</button>
        );
      })}
    </div>
  );
}

/** Plain-language description of the audience, e.g. "Rice (Paddy) farmers in Srikakulam". */
function audienceSentence(f, j, cropName) {
  if (f.audience === 'all') return `All farmers in ${(j.districts || [j.state]).join(', ')}`;
  const crops = f.crops.map(cropName);
  const where = [split(f.villagesText).join(', '), f.districts.join(', ')].filter(Boolean).join(' · ') || (j.districts || [j.state]).join(', ');
  const season = f.seasons.length ? ` (${f.seasons.join(', ')} season)` : '';
  const region = f.region_ids.length ? ` in ${f.region_ids.map((r) => REGION_NAMES[r] || r).join(', ')}` : '';
  return `${crops.length ? `${crops.join(', ')} farmers` : 'All farmers'} in ${where}${region}${season}`;
}

/**
 * Four-step alert editor: 1 Message · 2 Who gets it (live recipient count) · 3 When · 4 Review & publish.
 * mode: 'create' (new alert), 'edit' (existing draft), 'correct' (correction of a published alert).
 * prefill.fields fills the form; prefill.autoCreate also saves it as a draft at once and opens the review step.
 */
export default function AlertForm({ meta, user, mode = 'create', source = null, prefill = null, onDone, onCancel }) {
  const j = meta.jurisdiction;
  const [f, setF] = useState(() => {
    if (source) return formFromAlert(source);
    const base = emptyForm(user?.isDemo);
    if (!prefill) return base;
    if (prefill.fields) return { ...base, ...prefill.fields };
    return { ...base, title: `${base.title}${prefill.title || ''}`, category: prefill.category || base.category,
             description: prefill.description || '', crops: (prefill.crops || []).filter((c) => meta.crops.some((m) => m.id === c)) };
  });
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(mode === 'edit' ? source : null);    // saved draft (server record)
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const [review, setReview] = useState(null);
  const [live, setLive] = useState({ busy: false, count: null, err: '' });
  const [showPreview, setShowPreview] = useState(false);
  const [reviewedWeather, setReviewedWeather] = useState(false);
  const [correctionNote, setCorrectionNote] = useState('');
  const [file, setFile] = useState(null);
  const [wx, setWx] = useState({ q: '', places: [], busy: false, err: '', basis: null, message: '' });
  const requestId = useRef(newId());
  const autoStarted = useRef(false);
  const isWeatherDraft = draft?.origin === 'weather_assisted';

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const setTe = (k) => (e) => setF((x) => ({ ...x, te: { ...x.te, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value } }));
  const setExtra = (l, k) => (e) => setF((x) => ({ ...x, extra: { ...x.extra, [l]: { ...x.extra[l], [k]: e.target.value } } }));

  const cropOptions = useMemo(() => meta.crops.map((c) => [c.id, c.name?.en || c.id]), [meta.crops]);
  const cropName = (id) => (cropOptions.find(([c]) => c === id) || [id, id])[1];

  const allErrors = () => {
    const e = validate(f);
    if (file && (!ALLOWED.includes(file.type) || file.size > MAX_UPLOAD)) e.file = 'Attachment must be a PNG, JPEG or PDF of at most 2 MB.';
    if (mode === 'correct' && correctionNote.trim().length < 5) e.correctionNote = 'Explain what was corrected (at least 5 characters).';
    return e;
  };
  /** Validate steps up to `upTo`; on failure jump to the first step with an error. */
  const checkSteps = (upTo) => {
    const e = Object.fromEntries(Object.entries(allErrors()).filter(([k]) => stepOf(k) <= upTo));
    setErrors(e);
    const keys = Object.keys(e);
    if (keys.length) {
      setStep(Math.min(...keys.map(stepOf)));
      setMsg({ ok: '', err: 'Please correct the highlighted fields.' });
      return false;
    }
    setMsg((m) => ({ ...m, err: '' }));
    return true;
  };

  const fail = (e) => {
    setBusy('');
    const details = e.details?.length ? ` (${e.details.map((d) => `${d.field}: ${d.message}`).join('; ')})` : '';
    setMsg({ ok: '', err: `${e.message}${details}` });
  };

  /** Create or update the draft on the server; returns the saved alert. */
  const persist = async () => {
    const payload = toPayload(f, draft ? null : requestId.current);
    const saved = draft ? (await api.updateDraft(draft.id, payload)).alert : (await api.createAlert(payload)).alert;
    if (file) await api.uploadAttachment(saved.id, file);
    setDraft(saved);
    return saved;
  };

  const saveDraft = async () => {
    if (busy || !checkSteps(2)) return;
    setBusy('save');
    try { await persist(); setBusy(''); setMsg({ ok: 'Draft saved. It has not been sent to anyone.', err: '' }); }
    catch (e) { fail(e); }
  };

  const goReview = async () => {
    if (busy || !checkSteps(2)) return;
    setStep(3);
    setBusy('preview');
    try { setReview(await api.previewAlert(toPayload(f, null))); setBusy(''); }
    catch (e) { fail(e); }
  };

  const next = () => {
    if (step === 2) { goReview(); return; }
    if (checkSteps(step)) setStep(step + 1);
  };

  // Invalidate the review whenever the content changes.
  useEffect(() => { if (step !== 3) setReview(null); }, [f, step]);

  // "Broadcast alert" from the overview: create the alert (saved as a draft) immediately and open the review.
  useEffect(() => {
    if (!prefill?.autoCreate || autoStarted.current) return;
    autoStarted.current = true;
    (async () => {
      if (!checkSteps(2)) return;
      setBusy('save');
      try {
        const saved = await persist();
        setMsg({ ok: `Alert #${saved.id} created (saved as a draft). Check who receives it, then publish.`, err: '' });
        setBusy('');
        setStep(3);
        setBusy('preview');
        setReview(await api.previewAlert(toPayload(f, null)));
        setBusy('');
      } catch (e) { fail(e); }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Step 2: live recipient count while the officer chooses the audience.
  const targetKey = JSON.stringify([f.audience, f.districts, f.villagesText, f.region_ids, f.crops, f.seasons]);
  useEffect(() => {
    if (step !== 1 || mode === 'correct') return undefined;
    if (validate(f).audience || validate(f).villagesText) { setLive({ busy: false, count: null, err: '' }); return undefined; }
    setLive((l) => ({ ...l, busy: true, err: '' }));
    const t = setTimeout(async () => {
      try {
        const probe = { ...f, source_name: f.source_name.trim().length >= 2 ? f.source_name : 'Preview' };
        const r = await api.previewAlert(toPayload(probe, null));
        setLive({ busy: false, count: r.eligible_count, err: '' });
      } catch (e) { setLive({ busy: false, count: null, err: e.message }); }
    }, 350);
    return () => clearTimeout(t);
  }, [step, targetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirm = async () => {
    if (busy || !review || (mode !== 'correct' && review.eligible_count === 0)) return;
    setBusy('publish');
    try {
      let result;
      if (mode === 'correct') {
        result = (await api.correctAlert(source.id, toPayload(f, null), correctionNote.trim())).alert;
      } else {
        const saved = await persist();
        result = f.publishMode === 'schedule'
          ? (await api.scheduleAlert(saved.id, istInputToISO(f.scheduledAt))).alert
          : (await api.publishAlert(saved.id, reviewedWeather)).alert;
      }
      setBusy('');
      const n = result.counts?.recipients ?? 0;
      onDone?.(result, result.status === 'scheduled'
        ? `Scheduled for ${formatIST(result.scheduled_at)}. Recipients are calculated at publication time.`
        : `Published to ${n} farmer inbox${n === 1 ? '' : 'es'} (in-app). This does not mean they have read it.`);
    } catch (e) { fail(e); }
  };

  const findPlaces = async () => {
    if (!wx.q.trim()) return;
    setWx((w) => ({ ...w, busy: true, err: '', places: [] }));
    try {
      const r = await geocode(wx.q.trim());
      setWx((w) => ({ ...w, busy: false, places: r.results.filter((p) => !j.state || p.state === j.state), err: r.results.length ? '' : 'No place found.' }));
    } catch (e) { setWx((w) => ({ ...w, busy: false, err: e.message })); }
  };

  const draftFromWeather = async (place) => {
    setWx((w) => ({ ...w, busy: true, err: '', message: '' }));
    try {
      const district = (j.districts || []).find((d) => (place.district || '').toLowerCase().includes(d.toLowerCase()))
        || (j.districts || []).find((d) => place.name.toLowerCase() === d.toLowerCase()) || null;
      const r = await api.weatherDraft({ latitude: place.latitude, longitude: place.longitude, location_label: place.name, district });
      if (!r.draft) { setWx((w) => ({ ...w, busy: false, basis: r.basis, message: r.message, places: [] })); return; }
      setDraft(r.draft);
      setF(formFromAlert(r.draft));
      setWx({ q: '', places: [], busy: false, err: '', basis: r.basis, message: 'Draft created from the forecast below. Review and edit every field before publishing.' });
    } catch (e) { setWx((w) => ({ ...w, busy: false, err: e.message })); }
  };

  const sentence = audienceSentence(f, j, cropName);
  const previewAlert = {
    id: 0, active: true, status: 'published', category: f.category, severity: f.severity, is_test: f.is_test,
    content: { language: 'en', title: f.title || '(title)', description: f.description || '(description)', recommended_action: f.recommended_action || '(recommended action)', fallback: false },
    versions: { en: { title: f.title || '(title)', description: f.description || '(description)', recommended_action: f.recommended_action || '(recommended action)' },
      ...(f.te.enabled ? { te: { title: f.te.title, description: f.te.message, recommended_action: f.te.recommended_action } } : {}) },
    issuing_officer: { name: user?.name, designation: user?.designation }, target_summary: sentence,
    crops: f.crops, published_at: new Date().toISOString(), expires_at: istInputToISO(f.expiresAt), source_name: f.source_name || '—',
    source_url: null, requires_acknowledgement: f.requires_acknowledgement, read_at: null, acknowledged_at: null, can_dismiss: false,
    version: mode === 'correct' ? (source.version + 1) : 1, correction_note: mode === 'correct' ? correctionNote : null,
    origin: draft?.origin || 'manual', weather_basis: null, has_attachment: false,
  };
  const noop = { markRead: async () => {}, acknowledge: async () => {}, dismiss: async () => {} };
  const heading = mode === 'correct' ? `Correct alert #${source.id}` : draft ? `Alert #${draft.id} (draft)` : 'New alert';

  return (
    <div className="bc-form-wrap">
      <form className="card card-pad bc-form" onSubmit={(e) => { e.preventDefault(); if (step < 3) next(); }} noValidate aria-labelledby="bc-form-title">
        <div className="bc-row">
          <h3 id="bc-form-title" className="bc-h3">{heading}</h3>
          <button type="button" className="btn btn-ghost btn-sm" aria-pressed={showPreview} onClick={() => setShowPreview((v) => !v)}>
            {showPreview ? <EyeOff size={15} /> : <Eye size={15} />} {showPreview ? 'Hide farmer preview' : 'Preview as farmer'}
          </button>
        </div>
        {mode === 'correct' && <p className="al-note">The original alert is marked as replaced and the corrected version goes to the same farmers. Published text is never edited in place.</p>}

        <ol className="bc-steps" aria-label="Steps">
          {STEPS.map((label, i) => (
            <li key={label} className={i === step ? 'current' : i < step ? 'done' : ''}>
              <button type="button" disabled={i > step || Boolean(busy)} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
                <span className="bc-step-num">{i < step ? <Check size={13} /> : i + 1}</span> {label}
              </button>
            </li>
          ))}
        </ol>

        {showPreview && (
          <div className="bc-inline-preview">
            <AlertCard alert={previewAlert} lang="en" actions={noop} />
            {f.te.enabled && <AlertCard alert={{ ...previewAlert, content: { ...previewAlert.versions.te, language: 'te', fallback: false } }} lang="te" actions={noop} />}
            <p className="al-note">Preview only — buttons are inactive.</p>
          </div>
        )}

        {/* ---------- Step 1: Message ---------- */}
        {step === 0 && (
          <>
            {mode === 'create' && !draft && (
              <details className="bc-weather">
                <summary><CloudRain size={16} /> Start from a weather forecast (Open-Meteo)</summary>
                <p className="al-note">Creates an editable draft from real forecast values. It is not an official warning and is never published without your review.</p>
                <div className="bc-row">
                  <input className="form-control" placeholder="Village or town in your area" value={wx.q} aria-label="Forecast location"
                         onChange={(e) => setWx((w) => ({ ...w, q: e.target.value }))} />
                  <button type="button" className="btn btn-secondary al-touch" onClick={findPlaces} disabled={wx.busy}>{wx.busy ? <Loader2 size={16} className="crop-spin" /> : 'Find'}</button>
                </div>
                {wx.places.length > 0 && (
                  <ul className="bc-places">{wx.places.slice(0, 6).map((p, i) => (
                    <li key={i}><button type="button" className="btn btn-outline al-touch" onClick={() => draftFromWeather(p)}>{p.name}, {p.district || ''} {p.state}</button></li>
                  ))}</ul>
                )}
                {wx.err && <p className="bc-err" role="alert">{wx.err}</p>}
              </details>
            )}
            {(wx.message || wx.basis) && (
              <div className="bc-basis" role="status">
                {wx.message && <p><strong>{wx.message}</strong></p>}
                {wx.basis && <WeatherBasis basis={wx.basis} />}
              </div>
            )}
            {isWeatherDraft && draft.weather_basis && !wx.basis && <div className="bc-basis"><WeatherBasis basis={draft.weather_basis} /></div>}

            <Field label="Alert title" id="bc-title" error={errors.title}>
              <input id="bc-title" className="form-control" maxLength={160} value={f.title} onChange={set('title')} aria-invalid={Boolean(errors.title)} />
            </Field>
            <div className="bc-grid">
              <Field label="Severity" id="bc-sev">
                <select id="bc-sev" className="form-select" value={f.severity} onChange={set('severity')}>
                  {meta.severities.map((s) => <option key={s} value={s}>{at.severity[s]}</option>)}
                </select>
              </Field>
              <Field label="Category" id="bc-cat">
                <select id="bc-cat" className="form-select" value={f.category} onChange={set('category')}>
                  {meta.categories.map((c) => <option key={c} value={c}>{at.categories[c]}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Alert description" id="bc-desc" error={errors.description} hint="What is happening, and where.">
              <textarea id="bc-desc" className="form-control" rows={4} maxLength={4000} value={f.description} onChange={set('description')} />
            </Field>
            <Field label="Recommended farmer action" id="bc-act" error={errors.recommended_action} hint="What farmers should do.">
              <textarea id="bc-act" className="form-control" rows={3} maxLength={2000} value={f.recommended_action} onChange={set('recommended_action')} />
            </Field>

            <details className="bc-more" open={f.te.enabled || Object.keys(f.extra).length > 0 || Boolean(errors.te)}>
              <summary>More options: other languages</summary>
              <p className="al-note">No automatic translation is used. Farmers see the version in their language when you add one, otherwise English.</p>
              <label className="al-check"><input type="checkbox" checked={f.te.enabled} onChange={setTe('enabled')} /> Add Telugu version (తెలుగు)</label>
              {f.te.enabled && (
                <div className="bc-lang" lang="te">
                  <Field label="Telugu title" id="bc-te-title"><input id="bc-te-title" className="form-control" maxLength={160} value={f.te.title} onChange={setTe('title')} /></Field>
                  <Field label="Telugu message" id="bc-te-msg"><textarea id="bc-te-msg" className="form-control" rows={3} maxLength={4000} value={f.te.message} onChange={setTe('message')} /></Field>
                  <Field label="Telugu recommended action" id="bc-te-act" error={errors.te}><textarea id="bc-te-act" className="form-control" rows={2} maxLength={2000} value={f.te.recommended_action} onChange={setTe('recommended_action')} /></Field>
                </div>
              )}
              {Object.keys(f.extra).map((l) => (
                <div key={l} className="bc-lang" lang={l}>
                  <div className="bc-row"><strong>{EXTRA_LANGS[l]}</strong>
                    <button type="button" className="al-icon-btn" aria-label={`Remove ${EXTRA_LANGS[l]}`} onClick={() => setF((x) => { const e = { ...x.extra }; delete e[l]; return { ...x, extra: e }; })}><X size={16} /></button></div>
                  <Field label="Title" id={`bc-${l}-t`}><input id={`bc-${l}-t`} className="form-control" value={f.extra[l].title} onChange={setExtra(l, 'title')} /></Field>
                  <Field label="Message" id={`bc-${l}-m`}><textarea id={`bc-${l}-m`} className="form-control" rows={3} value={f.extra[l].message} onChange={setExtra(l, 'message')} /></Field>
                  <Field label="Recommended action" id={`bc-${l}-a`} error={errors[`extra_${l}`]}><textarea id={`bc-${l}-a`} className="form-control" rows={2} value={f.extra[l].recommended_action} onChange={setExtra(l, 'recommended_action')} /></Field>
                </div>
              ))}
              <select className="form-select bc-addlang" value="" aria-label="Add another language"
                      onChange={(e) => e.target.value && setF((x) => ({ ...x, extra: { ...x.extra, [e.target.value]: { title: '', message: '', recommended_action: '' } } }))}>
                <option value="">+ Add another language…</option>
                {Object.entries(EXTRA_LANGS).filter(([l]) => !f.extra[l]).map(([l, n]) => <option key={l} value={l}>{n}</option>)}
              </select>
            </details>
          </>
        )}

        {/* ---------- Step 2: Who gets it ---------- */}
        {step === 1 && (
          mode === 'correct' ? (
            <div className="bc-audience-box">
              <Users size={18} /> <div><strong>Same farmers as the original alert</strong>
                <div className="muted">{source.counts?.recipients ?? 0} farmer(s) · {source.target_summary}</div></div>
            </div>
          ) : (
            <>
              <div className="bc-seg" role="radiogroup" aria-label="Target audience">
                <label className={`chip ${f.audience === 'filtered' ? 'active' : ''}`}><input type="radio" name="aud" checked={f.audience === 'filtered'} onChange={() => set('audience')('filtered')} /> Choose districts or crops</label>
                <label className={`chip ${f.audience === 'all' ? 'active' : ''}`}><input type="radio" name="aud" checked={f.audience === 'all'} onChange={() => set('audience')('all')} /> All farmers in my area</label>
              </div>
              {errors.audience && <p className="bc-err" role="alert">{errors.audience}</p>}
              {f.audience === 'filtered' && (
                <div className="bc-target">
                  <div className="bc-field"><span className="bc-label">District</span>
                    {j.districts
                      ? <Chips label="Target district" options={j.districts.map((d) => [d, d])} value={f.districts} onChange={set('districts')} />
                      : <input className="form-control" aria-label="Target districts (comma separated)" placeholder="District names, comma separated"
                               value={f.districts.join(', ')} onChange={(e) => set('districts')(split(e.target.value))} />}
                  </div>
                  <div className="bc-field"><span className="bc-label">Crop</span>
                    <Chips label="Target crops" options={cropOptions} value={f.crops} onChange={set('crops')} /></div>
                  <details className="bc-more" open={Boolean(f.villagesText || f.seasons.length || f.region_ids.length || errors.villagesText)}>
                    <summary>More filters: village, season{!j.districts ? ', region' : ''}</summary>
                    <Field label="Village or mandal (comma separated)" id="bc-vil" error={errors.villagesText}>
                      <input id="bc-vil" className="form-control" value={f.villagesText} onChange={set('villagesText')} placeholder="e.g. Palasa, Amadalavalasa" />
                    </Field>
                    <div className="bc-field"><span className="bc-label">Season</span>
                      <Chips label="Season" options={meta.seasons.map((s) => [s, s[0].toUpperCase() + s.slice(1)])} value={f.seasons} onChange={set('seasons')} /></div>
                    {!j.districts && (
                      <div className="bc-field"><span className="bc-label">Agricultural region</span>
                        <Chips label="Agricultural region" options={meta.region_ids.map((r) => [r, REGION_NAMES[r] || r])} value={f.region_ids} onChange={set('region_ids')} /></div>
                    )}
                  </details>
                </div>
              )}
              <div className={`bc-audience-box ${live.count === 0 ? 'zero' : ''}`} role="status" aria-live="polite" data-testid="live-audience">
                <Users size={18} />
                <div>
                  <strong>{sentence}</strong>
                  <div className="muted">
                    {live.busy ? 'Counting farmers…' : live.count == null ? 'Choose who should receive this alert.'
                      : live.count === 0 ? 'No farmer with a confirmed farm location matches — nobody would receive it.'
                        : `${live.count} farmer${live.count === 1 ? '' : 's'} will receive this alert.`}
                    {live.err && ` (${live.err})`}
                  </div>
                </div>
              </div>
            </>
          )
        )}

        {/* ---------- Step 3: When & source ---------- */}
        {step === 2 && (
          <>
            {mode !== 'correct' && (
              <div className="bc-seg" role="radiogroup" aria-label="Publication">
                <label className={`chip ${f.publishMode === 'now' ? 'active' : ''}`}><input type="radio" name="pub" checked={f.publishMode === 'now'} onChange={() => set('publishMode')('now')} /> Publish now</label>
                <label className={`chip ${f.publishMode === 'schedule' ? 'active' : ''}`}><input type="radio" name="pub" checked={f.publishMode === 'schedule'} disabled={isWeatherDraft} onChange={() => set('publishMode')('schedule')} /> Schedule for later</label>
              </div>
            )}
            <div className="bc-grid">
              {f.publishMode === 'schedule' && mode !== 'correct' && (
                <Field label="Publish at (IST)" id="bc-sch" error={errors.scheduledAt}>
                  <input id="bc-sch" className="form-control" type="datetime-local" value={f.scheduledAt} onChange={set('scheduledAt')} />
                </Field>
              )}
              <Field label="Valid until (IST)" id="bc-exp" error={errors.expiresAt} hint="The alert leaves farmers' feeds after this time.">
                <input id="bc-exp" className="form-control" type="datetime-local" value={f.expiresAt} onChange={set('expiresAt')} />
              </Field>
            </div>
            <Field label="Source name" id="bc-src" error={errors.source_name} hint="Who the information comes from, e.g. District Agriculture Office.">
              <input id="bc-src" className="form-control" maxLength={160} value={f.source_name} onChange={set('source_name')} />
            </Field>
            <label className="al-check"><input type="checkbox" checked={f.requires_acknowledgement} onChange={set('requires_acknowledgement')} /> Ask farmers to confirm they have seen it</label>
            <label className="al-check"><input type="checkbox" checked={f.is_test} onChange={set('is_test')} /> Mark as TEST message (shown to farmers as a test)</label>
            {mode === 'correct' && (
              <Field label="What was corrected? (shown to farmers)" id="bc-note" error={errors.correctionNote}>
                <input id="bc-note" className="form-control" maxLength={1000} value={correctionNote} onChange={(e) => setCorrectionNote(e.target.value)} />
              </Field>
            )}
            <details className="bc-more" open={Boolean(f.source_url || file || errors.source_url || errors.file)}>
              <summary>More options: source link, attachment</summary>
              <Field label="Source reference URL" id="bc-url" error={errors.source_url}>
                <input id="bc-url" className="form-control" type="url" maxLength={500} value={f.source_url} onChange={set('source_url')} placeholder="https://" />
              </Field>
              {mode !== 'correct' && (
                <Field label="Supporting image or document (PNG, JPEG or PDF, max 2 MB)" id="bc-file" error={errors.file}>
                  <input id="bc-file" className="form-control" type="file" accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                         onChange={(e) => setFile(e.target.files?.[0] || null)} />
                  {draft?.attachment && !file && <p className="al-note"><Paperclip size={14} /> {draft.attachment.name}</p>}
                </Field>
              )}
            </details>
          </>
        )}

        {/* ---------- Step 4: Review & publish ---------- */}
        {step === 3 && (
          <section className="bc-review" aria-label="Confirm broadcast" data-testid="broadcast-review">
            {!review ? (
              <p className="al-note">{busy === 'preview' || busy === 'save' ? <><Loader2 size={14} className="crop-spin" /> Checking who will receive it…</> : 'Review unavailable.'}</p>
            ) : (
              <>
                <h4><Users size={18} /> {mode === 'correct' ? 'Confirm correction' : f.publishMode === 'schedule' ? 'Confirm schedule' : 'Confirm broadcast'}</h4>
                <div className="bc-review-count">
                  <span className="stat-value tnum" data-testid="eligible-count">{mode === 'correct' ? (source.counts?.recipients ?? 0) : review.eligible_count}</span>
                  <span>{mode === 'correct' ? 'farmer(s) — the original recipients' : `farmer${review.eligible_count === 1 ? '' : 's'} · ${sentence}`}</span>
                </div>
                <dl className="al-meta">
                  <div><dt>Title</dt><dd>{f.title}</dd></div>
                  <div><dt>Severity</dt><dd>{at.severity[f.severity]}{f.is_test ? ' · TEST' : ''}</dd></div>
                  <div><dt>By district</dt><dd>{Object.entries(review.by_district).map(([d, n]) => `${d}: ${n}`).join(', ') || '—'}</dd></div>
                  <div><dt>Publication</dt><dd>{f.publishMode === 'schedule' && mode !== 'correct' ? formatIST(istInputToISO(f.scheduledAt)) : 'Immediately'}</dd></div>
                  <div><dt>Valid until</dt><dd>{formatIST(istInputToISO(f.expiresAt))}</dd></div>
                  <div><dt>Delivery</dt><dd>AgriSmart in-app inbox only (no SMS, WhatsApp, e-mail or push)</dd></div>
                </dl>
                <div className="bc-review-text"><strong>Message</strong><p>{f.description}</p><p><em>What to do:</em> {f.recommended_action}</p></div>
                {review.warnings.map((w) => <p key={w.code} className={w.code === 'NO_ELIGIBLE_FARMERS' ? 'bc-err' : 'al-warn'} role="status"><AlertTriangle size={14} /> {w.text}</p>)}
                {isWeatherDraft && (
                  <label className="al-check"><input type="checkbox" checked={reviewedWeather} onChange={(e) => setReviewedWeather(e.target.checked)} />
                    I have reviewed this forecast-based draft and checked it against official IMD information.</label>
                )}
                <div className="bc-actions">
                  <button type="button" className="btn btn-primary btn-lg" data-testid="confirm-broadcast"
                          disabled={Boolean(busy) || (mode !== 'correct' && review.eligible_count === 0) || (isWeatherDraft && !reviewedWeather)} onClick={confirm}>
                    {busy === 'publish' ? <Loader2 size={16} className="crop-spin" /> : <Send size={16} />}
                    {mode === 'correct' ? ' Publish correction' : f.publishMode === 'schedule' ? ' Confirm schedule' : ` Publish to ${review.eligible_count} farmer${review.eligible_count === 1 ? '' : 's'}`}
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {msg.err && <p className="bc-err" role="alert">{msg.err}</p>}
        {msg.ok && <p className="al-ok" role="status" data-testid="form-notice">{msg.ok}</p>}

        <div className="bc-form-nav">
          <div className="bc-actions">
            {step > 0 && <button type="button" className="btn btn-secondary" disabled={Boolean(busy)} onClick={() => setStep(step - 1)}><ArrowLeft size={16} /> Back</button>}
            {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
          </div>
          <div className="bc-actions">
            {mode !== 'correct' && (
              <button type="button" className="btn btn-ghost" disabled={Boolean(busy)} onClick={saveDraft}>
                {busy === 'save' ? <Loader2 size={16} className="crop-spin" /> : <Save size={16} />} Save draft
              </button>
            )}
            {step < 3 && (
              <button type="submit" className="btn btn-primary" disabled={Boolean(busy)}>
                {busy === 'preview' ? <Loader2 size={16} className="crop-spin" /> : null}
                {step === 2 ? 'Review' : 'Next'} <ArrowRight size={16} />
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

function WeatherBasis({ basis }) {
  return (
    <div className="bc-basis-body">
      <p className="al-note"><strong>{basis.label}</strong></p>
      <p className="al-note">Source: {basis.source} · Location: {basis.location} ({basis.latitude}, {basis.longitude}) · Forecast fetched: {formatIST(basis.fetched_at)}{basis.cache_status ? ` · ${basis.cache_status}` : ''}</p>
      {basis.triggers?.length ? <ul>{basis.triggers.map((t, i) => <li key={i}>{t.reason}</li>)}</ul> : <p className="al-note">No threshold met.</p>}
      <div className="bc-table-wrap">
        <table className="bc-table"><thead><tr><th>Date</th><th>Rain (mm)</th><th>Rain prob. (%)</th><th>Max °C</th><th>Min °C</th><th>Wind (km/h)</th></tr></thead>
          <tbody>{basis.days?.map((d) => <tr key={d.date}><td>{d.date}</td><td>{d.precipitation_mm}</td><td>{d.precipitation_probability_pct}</td><td>{d.temp_max_c}</td><td>{d.temp_min_c}</td><td>{d.wind_max_kmh}</td></tr>)}</tbody></table>
      </div>
    </div>
  );
}
