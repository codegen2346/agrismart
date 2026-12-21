import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, CloudRain, Eye, Loader2, Paperclip, Save, Send, Users, X } from 'lucide-react';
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

function Field({ label, error, children, id }) {
  return (
    <div className="bc-field">
      <label className="bc-label" htmlFor={id}>{label}</label>
      {children}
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

/**
 * mode: 'create' (new alert), 'edit' (existing draft), 'correct' (correction of a published alert)
 */
export default function AlertForm({ meta, user, mode = 'create', source = null, prefill = null, onDone, onCancel }) {
  const j = meta.jurisdiction;
  const [f, setF] = useState(() => {
    if (source) return formFromAlert(source);
    const base = emptyForm(user?.isDemo);
    if (!prefill) return base;
    if (prefill.fields) return { ...base, ...prefill.fields };
    // Prefill from a surveillance row: content suggestions only; the officer completes and confirms everything.
    return { ...base, title: `${base.title}${prefill.title || ''}`, category: prefill.category || base.category,
             description: prefill.description || '', crops: (prefill.crops || []).filter((c) => meta.crops.some((m) => m.id === c)) };
  });
  const [draft, setDraft] = useState(mode === 'edit' ? source : null);    // saved draft (server record)
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const [review, setReview] = useState(null);           // preview response when confirming
  const [reviewedWeather, setReviewedWeather] = useState(false);
  const [correctionNote, setCorrectionNote] = useState('');
  const [file, setFile] = useState(null);
  const [wx, setWx] = useState({ q: '', places: [], busy: false, err: '', basis: null, message: '' });
  const requestId = useRef(newId());
  const isWeatherDraft = draft?.origin === 'weather_assisted';

  useEffect(() => { setReview(null); }, [f]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const setTe = (k) => (e) => setF((x) => ({ ...x, te: { ...x.te, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value } }));
  const setExtra = (l, k) => (e) => setF((x) => ({ ...x, extra: { ...x.extra, [l]: { ...x.extra[l], [k]: e.target.value } } }));

  const cropOptions = useMemo(() => meta.crops.map((c) => [c.id, c.name?.en || c.id]), [meta.crops]);
  const districtOptions = j.districts || null;

  const check = () => {
    const e = validate(f);
    if (file && (!ALLOWED.includes(file.type) || file.size > MAX_UPLOAD)) e.file = 'Attachment must be a PNG, JPEG or PDF of at most 2 MB.';
    if (mode === 'correct' && correctionNote.trim().length < 5) e.correctionNote = 'Explain what was corrected (at least 5 characters).';
    setErrors(e);
    if (Object.keys(e).length) setMsg({ ok: '', err: 'Please correct the highlighted fields.' });
    return !Object.keys(e).length;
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
    if (busy || !check()) return;
    setBusy('save');
    try { await persist(); setBusy(''); setMsg({ ok: 'Draft saved. It has not been sent to anyone.', err: '' }); }
    catch (e) { fail(e); }
  };

  const openReview = async () => {
    if (busy || !check()) return;
    setBusy('preview');
    try {
      const p = await api.previewAlert(toPayload(f, null));
      setReview(p); setBusy(''); setMsg({ ok: '', err: '' });
    } catch (e) { fail(e); }
  };

  const confirm = async () => {
    if (busy || !review || review.eligible_count === 0) return;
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

  const previewAlert = {
    id: 0, active: true, status: 'published', category: f.category, severity: f.severity, is_test: f.is_test,
    content: { language: 'en', title: f.title || '(title)', description: f.description || '(description)', recommended_action: f.recommended_action || '(recommended action)', fallback: false },
    versions: { en: { title: f.title || '(title)', description: f.description || '(description)', recommended_action: f.recommended_action || '(recommended action)' },
      ...(f.te.enabled ? { te: { title: f.te.title, description: f.te.message, recommended_action: f.te.recommended_action } } : {}) },
    issuing_officer: { name: user?.name, designation: user?.designation }, target_summary: f.audience === 'all' ? `All farmers in ${(j.districts || []).join(', ')}${j.districts ? ', ' : ''}${j.state}` : [split(f.villagesText).join(', '), f.districts.join(', '), f.states.join(', ')].filter(Boolean).join('; ') || '—',
    crops: f.crops, published_at: new Date().toISOString(), expires_at: istInputToISO(f.expiresAt), source_name: f.source_name || '—',
    source_url: null, requires_acknowledgement: f.requires_acknowledgement, read_at: null, acknowledged_at: null, can_dismiss: false,
    version: mode === 'correct' ? (source.version + 1) : 1, correction_note: mode === 'correct' ? correctionNote : null,
    origin: draft?.origin || 'manual', weather_basis: null, has_attachment: false,
  };
  const noop = { markRead: async () => {}, acknowledge: async () => {}, dismiss: async () => {} };

  return (
    <div className="bc-form-wrap">
      <form className="card card-pad bc-form" onSubmit={(e) => { e.preventDefault(); openReview(); }} noValidate aria-labelledby="bc-form-title">
        <h3 id="bc-form-title" className="bc-h3">
          {mode === 'correct' ? `Issue correction for alert #${source.id}` : mode === 'edit' || draft ? `Edit draft #${draft?.id ?? source?.id}` : 'Create alert'}
        </h3>
        {mode === 'correct' && <p className="al-note">The original alert will be marked as superseded and the corrected version sent to the same farmers. Published text is never edited in place.</p>}

        {mode === 'create' && !draft && (
          <details className="bc-weather">
            <summary><CloudRain size={16} /> Draft from weather forecast (Open-Meteo)</summary>
            <p className="al-note">Creates an editable draft from real forecast values. It is not an official warning and is never published without your review.</p>
            <div className="bc-row">
              <input className="form-control" placeholder="Village or town in your jurisdiction" value={wx.q} aria-label="Forecast location"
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

        <fieldset className="bc-fieldset"><legend>Message (English)</legend>
          <Field label="Alert title" id="bc-title" error={errors.title}>
            <input id="bc-title" className="form-control" maxLength={160} value={f.title} onChange={set('title')} aria-invalid={Boolean(errors.title)} />
          </Field>
          <div className="bc-grid">
            <Field label="Category" id="bc-cat">
              <select id="bc-cat" className="form-select" value={f.category} onChange={set('category')}>
                {meta.categories.map((c) => <option key={c} value={c}>{at.categories[c]}</option>)}
              </select>
            </Field>
            <Field label="Severity" id="bc-sev">
              <select id="bc-sev" className="form-select" value={f.severity} onChange={set('severity')}>
                {meta.severities.map((s) => <option key={s} value={s}>{at.severity[s]}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Alert description" id="bc-desc" error={errors.description}>
            <textarea id="bc-desc" className="form-control" rows={4} maxLength={4000} value={f.description} onChange={set('description')} />
          </Field>
          <Field label="Recommended farmer action" id="bc-act" error={errors.recommended_action}>
            <textarea id="bc-act" className="form-control" rows={3} maxLength={2000} value={f.recommended_action} onChange={set('recommended_action')} />
          </Field>
        </fieldset>

        <fieldset className="bc-fieldset"><legend>Other language versions (officer-reviewed text only)</legend>
          <p className="al-note">No automatic translation is used. Farmers see the version for their preferred language, otherwise English.</p>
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
        </fieldset>

        <fieldset className="bc-fieldset" disabled={mode === 'correct'}><legend>Target audience {mode === 'correct' && '(same as the original alert)'}</legend>
          <p className="al-note">Your jurisdiction: {(j.districts || ['whole state']).join(', ')}, {j.state}. Only farmers with a confirmed farm location inside it can be reached.</p>
          <div className="bc-seg" role="radiogroup" aria-label="Target audience">
            <label className={`chip ${f.audience === 'all' ? 'active' : ''}`}><input type="radio" name="aud" checked={f.audience === 'all'} onChange={() => set('audience')('all')} /> All farmers in my jurisdiction</label>
            <label className={`chip ${f.audience === 'filtered' ? 'active' : ''}`}><input type="radio" name="aud" checked={f.audience === 'filtered'} onChange={() => set('audience')('filtered')} /> Selected areas, crops or seasons</label>
          </div>
          {errors.audience && <p className="bc-err" role="alert">{errors.audience}</p>}
          {f.audience === 'filtered' && (
            <div className="bc-target">
              <div className="bc-field"><span className="bc-label">Target state</span>
                <Chips label="Target state" options={[[j.state, j.state]]} value={f.states} onChange={set('states')} /></div>
              <div className="bc-field"><span className="bc-label">Target district</span>
                {districtOptions
                  ? <Chips label="Target district" options={districtOptions.map((d) => [d, d])} value={f.districts} onChange={set('districts')} />
                  : <input className="form-control" aria-label="Target districts (comma separated)" placeholder="District names, comma separated"
                           value={f.districts.join(', ')} onChange={(e) => set('districts')(split(e.target.value))} />}
              </div>
              <Field label="Target mandal or village (comma separated)" id="bc-vil" error={errors.villagesText}>
                <input id="bc-vil" className="form-control" value={f.villagesText} onChange={set('villagesText')} placeholder="e.g. Palasa, Amadalavalasa" />
              </Field>
              <div className="bc-field"><span className="bc-label">Agricultural region</span>
                <Chips label="Agricultural region" options={meta.region_ids.map((r) => [r, REGION_NAMES[r] || r])} value={f.region_ids} onChange={set('region_ids')} /></div>
              <div className="bc-field"><span className="bc-label">Target crop(s)</span>
                <Chips label="Target crops" options={cropOptions} value={f.crops} onChange={set('crops')} /></div>
              <div className="bc-field"><span className="bc-label">Cultivation season</span>
                <Chips label="Season" options={meta.seasons.map((s) => [s, s[0].toUpperCase() + s.slice(1)])} value={f.seasons} onChange={set('seasons')} /></div>
            </div>
          )}
        </fieldset>

        <fieldset className="bc-fieldset"><legend>Source, timing and options</legend>
          <div className="bc-grid">
            <Field label="Source name" id="bc-src" error={errors.source_name}>
              <input id="bc-src" className="form-control" maxLength={160} value={f.source_name} onChange={set('source_name')} />
            </Field>
            <Field label="Source reference URL (optional)" id="bc-url" error={errors.source_url}>
              <input id="bc-url" className="form-control" type="url" maxLength={500} value={f.source_url} onChange={set('source_url')} placeholder="https://" />
            </Field>
          </div>
          {mode !== 'correct' && (
            <div className="bc-seg" role="radiogroup" aria-label="Publication">
              <label className={`chip ${f.publishMode === 'now' ? 'active' : ''}`}><input type="radio" name="pub" checked={f.publishMode === 'now'} onChange={() => set('publishMode')('now')} /> Publish immediately</label>
              <label className={`chip ${f.publishMode === 'schedule' ? 'active' : ''}`}><input type="radio" name="pub" checked={f.publishMode === 'schedule'} disabled={isWeatherDraft} onChange={() => set('publishMode')('schedule')} /> Schedule publication</label>
            </div>
          )}
          <div className="bc-grid">
            {f.publishMode === 'schedule' && mode !== 'correct' && (
              <Field label="Publish at (IST)" id="bc-sch" error={errors.scheduledAt}>
                <input id="bc-sch" className="form-control" type="datetime-local" value={f.scheduledAt} onChange={set('scheduledAt')} />
              </Field>
            )}
            <Field label="Expiry date and time (IST)" id="bc-exp" error={errors.expiresAt}>
              <input id="bc-exp" className="form-control" type="datetime-local" value={f.expiresAt} onChange={set('expiresAt')} />
            </Field>
          </div>
          <label className="al-check"><input type="checkbox" checked={f.requires_acknowledgement} onChange={set('requires_acknowledgement')} /> Requires acknowledgement from farmers</label>
          <label className="al-check"><input type="checkbox" checked={f.is_test} onChange={set('is_test')} /> Mark as TEST message (shown to farmers as a test)</label>
          {mode !== 'correct' && (
            <Field label="Supporting image or document (PNG, JPEG or PDF, max 2 MB, optional)" id="bc-file" error={errors.file}>
              <input id="bc-file" className="form-control" type="file" accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                     onChange={(e) => setFile(e.target.files?.[0] || null)} />
              {draft?.attachment && !file && <p className="al-note"><Paperclip size={14} /> {draft.attachment.name}</p>}
            </Field>
          )}
          {mode === 'correct' && (
            <Field label="What was corrected? (shown to farmers)" id="bc-note" error={errors.correctionNote}>
              <input id="bc-note" className="form-control" maxLength={1000} value={correctionNote} onChange={(e) => setCorrectionNote(e.target.value)} />
            </Field>
          )}
        </fieldset>

        {msg.err && <p className="bc-err" role="alert">{msg.err}</p>}
        {msg.ok && <p className="al-ok" role="status">{msg.ok}</p>}
        <div className="bc-actions">
          {mode !== 'correct' && <button type="button" className="btn btn-secondary al-touch" disabled={Boolean(busy)} onClick={saveDraft}>{busy === 'save' ? <Loader2 size={16} className="crop-spin" /> : <Save size={16} />} Save draft</button>}
          <button type="submit" className="btn btn-primary al-touch" disabled={Boolean(busy)}>{busy === 'preview' ? <Loader2 size={16} className="crop-spin" /> : <Eye size={16} />} Review before {mode === 'correct' ? 'correcting' : f.publishMode === 'schedule' ? 'scheduling' : 'publishing'}</button>
          {onCancel && <button type="button" className="btn btn-outline al-touch" onClick={onCancel}>Cancel</button>}
        </div>

        {review && (
          <section className="bc-review" role="region" aria-label="Confirm broadcast" data-testid="broadcast-review">
            <h4><Users size={18} /> Confirm {mode === 'correct' ? 'correction' : f.publishMode === 'schedule' ? 'schedule' : 'broadcast'}</h4>
            <dl className="al-meta">
              <div><dt>Title</dt><dd>{f.title}</dd></div>
              <div><dt>Severity</dt><dd>{at.severity[f.severity]}</dd></div>
              <div><dt>Area</dt><dd>{previewAlert.target_summary}</dd></div>
              <div><dt>Crops</dt><dd>{f.crops.length ? f.crops.join(', ') : 'All crops'}</dd></div>
              <div><dt>Eligible farmers (now)</dt><dd data-testid="eligible-count"><strong>{mode === 'correct' ? `${source.counts?.recipients ?? 0} (original recipients)` : review.eligible_count}</strong></dd></div>
              <div><dt>By district</dt><dd>{Object.entries(review.by_district).map(([d, n]) => `${d}: ${n}`).join(', ') || '—'}</dd></div>
              <div><dt>Publication</dt><dd>{f.publishMode === 'schedule' && mode !== 'correct' ? formatIST(istInputToISO(f.scheduledAt)) : 'Immediately on confirmation'}</dd></div>
              <div><dt>Expiry</dt><dd>{formatIST(istInputToISO(f.expiresAt))}</dd></div>
              <div><dt>Delivery channel</dt><dd>{review.channels.join('; ')}. No SMS, WhatsApp, e-mail or push is sent.</dd></div>
            </dl>
            <div className="bc-review-text"><strong>Exact content:</strong><p>{f.description}</p><p><em>Action:</em> {f.recommended_action}</p></div>
            {review.warnings.map((w) => <p key={w.code} className={w.code === 'NO_ELIGIBLE_FARMERS' ? 'bc-err' : 'al-warn'} role="status"><AlertTriangle size={14} /> {w.text}</p>)}
            {isWeatherDraft && (
              <label className="al-check"><input type="checkbox" checked={reviewedWeather} onChange={(e) => setReviewedWeather(e.target.checked)} />
                I have reviewed this forecast-based draft and checked it against official IMD information.</label>
            )}
            <div className="bc-actions">
              <button type="button" className="btn btn-primary al-touch" data-testid="confirm-broadcast"
                      disabled={Boolean(busy) || (mode !== 'correct' && review.eligible_count === 0) || (isWeatherDraft && !reviewedWeather)} onClick={confirm}>
                {busy === 'publish' ? <Loader2 size={16} className="crop-spin" /> : <Send size={16} />}
                {mode === 'correct' ? ' Publish correction' : f.publishMode === 'schedule' ? ' Confirm schedule' : ` Publish to ${review.eligible_count} farmer${review.eligible_count === 1 ? '' : 's'}`}
              </button>
              <button type="button" className="btn btn-outline al-touch" onClick={() => setReview(null)}>Back to editing</button>
            </div>
          </section>
        )}
      </form>

      <aside className="bc-preview" aria-label="Farmer preview">
        <h4 className="bc-h4"><Eye size={16} /> Farmer preview</h4>
        <AlertCard alert={previewAlert} lang="en" actions={noop} />
        {f.te.enabled && <><h4 className="bc-h4">Telugu preview</h4><AlertCard alert={{ ...previewAlert, content: { ...previewAlert.versions.te, language: 'te', fallback: false } }} lang="te" actions={noop} /></>}
        <p className="al-note"><CheckCircle2 size={14} /> Preview only — buttons are inactive.</p>
      </aside>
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
