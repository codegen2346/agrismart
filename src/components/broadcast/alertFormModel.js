// Officer alert form model: defaults, validation and API payload (kept separate for unit testing).
import { istInputToISO, toISTInput } from '../../utils/alertTime';

export const EXTRA_LANGS = { hi: 'हिन्दी (Hindi)', ta: 'தமிழ் (Tamil)', kn: 'ಕನ್ನಡ (Kannada)', mr: 'मराठी (Marathi)' };

export const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
export const split = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

export function emptyForm(isDemo) {
  return {
    title: isDemo ? 'TEST: ' : '', category: 'agricultural_advisory', description: '', recommended_action: '', severity: 'advisory',
    audience: 'filtered', states: [], districts: [], villagesText: '', region_ids: [], crops: [], seasons: [],
    te: { enabled: false, title: '', message: '', recommended_action: '' }, extra: {},
    source_name: '', source_url: '', publishMode: 'now', scheduledAt: toISTInput(new Date(Date.now() + 3600e3)),
    expiresAt: toISTInput(new Date(Date.now() + 3 * 86400e3)), requires_acknowledgement: false, is_test: Boolean(isDemo),
  };
}

export function formFromAlert(a) {
  const t = a.targeting || {};
  const tr = a.translations || {};
  const extra = Object.fromEntries(Object.entries(tr).filter(([l]) => l !== 'te').map(([l, v]) => [l, { title: v.title, message: v.message, recommended_action: v.recommended_action }]));
  return {
    title: a.title, category: a.category, description: a.description, recommended_action: a.recommended_action, severity: a.severity,
    audience: t.audience || 'filtered', states: t.states || [], districts: t.districts || [], villagesText: (t.villages || []).join(', '),
    region_ids: t.region_ids || [], crops: t.crops || [], seasons: t.seasons || [],
    te: tr.te ? { enabled: true, title: tr.te.title, message: tr.te.message, recommended_action: tr.te.recommended_action } : { enabled: false, title: '', message: '', recommended_action: '' },
    extra, source_name: a.source_name, source_url: a.source_url || '', publishMode: 'now',
    scheduledAt: toISTInput(new Date(Date.now() + 3600e3)), expiresAt: toISTInput(new Date(a.expires_at)),
    requires_acknowledgement: a.requires_acknowledgement, is_test: a.is_test,
  };
}

export function validate(f) {
  const e = {};
  if (f.title.trim().replace(/^TEST:\s*$/, '').length < 3) e.title = 'Enter a title (at least 3 characters).';
  if (f.description.trim().length < 10) e.description = 'Describe the alert (at least 10 characters).';
  if (f.recommended_action.trim().length < 3) e.recommended_action = 'Enter the recommended farmer action.';
  if (f.source_name.trim().length < 2) e.source_name = 'Enter the source (e.g. district agriculture office, IMD bulletin).';
  if (f.source_url && !/^https?:\/\//.test(f.source_url.trim())) e.source_url = 'Source URL must start with http:// or https://';
  const exp = new Date(istInputToISO(f.expiresAt) || 'x');
  if (Number.isNaN(exp.getTime())) e.expiresAt = 'Choose a valid expiry date and time.';
  else if (exp <= new Date()) e.expiresAt = 'Expiry must be in the future.';
  if (f.publishMode === 'schedule') {
    const s = new Date(istInputToISO(f.scheduledAt) || 'x');
    if (Number.isNaN(s.getTime()) || s <= new Date()) e.scheduledAt = 'Scheduled time must be in the future.';
    else if (!e.expiresAt && exp <= s) e.expiresAt = 'Expiry must be after the scheduled publication time.';
  }
  const hasFilters = f.states.length || f.districts.length || split(f.villagesText).length || f.region_ids.length || f.crops.length || f.seasons.length;
  if (f.audience === 'filtered' && !hasFilters) e.audience = 'Choose at least one area, crop or season — or "All farmers in my jurisdiction".';
  if (split(f.villagesText).length && !f.districts.length) e.villagesText = 'Select the district(s) these villages belong to.';
  if (f.te.enabled && (f.te.title.trim().length < 3 || f.te.message.trim().length < 10 || f.te.recommended_action.trim().length < 3)) e.te = 'Complete all Telugu fields or switch the Telugu version off.';
  Object.entries(f.extra).forEach(([l, v]) => {
    if (v.title.trim().length < 3 || v.message.trim().length < 10 || v.recommended_action.trim().length < 3) e[`extra_${l}`] = `Complete all ${EXTRA_LANGS[l]} fields or remove that language.`;
  });
  return e;
}

export function toPayload(f, clientRequestId) {
  const translations = {};
  if (f.te.enabled) translations.te = { title: f.te.title.trim(), message: f.te.message.trim(), recommended_action: f.te.recommended_action.trim() };
  Object.entries(f.extra).forEach(([l, v]) => { translations[l] = { title: v.title.trim(), message: v.message.trim(), recommended_action: v.recommended_action.trim() }; });
  const targeting = f.audience === 'all' ? { audience: 'all' } : {
    audience: 'filtered', states: f.states, districts: f.districts, villages: split(f.villagesText), region_ids: f.region_ids,
    crops: f.crops, seasons: f.seasons };
  return {
    client_request_id: clientRequestId, title: f.title.trim(), category: f.category, description: f.description.trim(),
    recommended_action: f.recommended_action.trim(), severity: f.severity, targeting, translations,
    source_name: f.source_name.trim(), source_url: f.source_url.trim() || null, expires_at: istInputToISO(f.expiresAt),
    requires_acknowledgement: f.requires_acknowledgement, is_test: f.is_test,
  };
}

