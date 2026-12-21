// AgriSmart crop recommendation API client.
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details = [] } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function request(path, { method = 'GET', body, headers = {}, timeoutMs = 60000, signal } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort('timeout'), timeoutMs);
  if (signal) signal.addEventListener('abort', () => ctrl.abort('cancelled'));
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      // Session cookie (HttpOnly) is sent to the API; the client header is the CSRF guard for writes.
      headers: { ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), 'X-AgriSmart-Client': 'web', ...headers },
      body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
      credentials: 'include',
      signal: ctrl.signal,
    });
  } catch {
    clearTimeout(timer);
    if (ctrl.signal.aborted && ctrl.signal.reason === 'timeout') {
      throw new ApiError('The server took too long to respond.', { code: 'TIMEOUT' });
    }
    throw new ApiError('Cannot reach the AgriSmart server. Check your internet connection or that the backend is running.', { code: 'NETWORK_ERROR' });
  }
  clearTimeout(timer);
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok) {
    const e = data?.error || {};
    throw new ApiError(e.message || `Request failed (${res.status})`, { status: res.status, code: e.code || 'HTTP_ERROR', details: e.details || [] });
  }
  return data;
}

export const getHealth = () => request('/api/health', { timeoutMs: 8000 });
export const getCrops = () => request('/api/crops');
export const getModelInfo = () => request('/api/model/info');
export const recommendCrops = (payload, opts) => request('/api/crop/recommend', { method: 'POST', body: payload, timeoutMs: 90000, ...opts });
export const compareCrops = (payload, cropIds) => request('/api/crop/compare', { method: 'POST', body: { request: payload, crop_ids: cropIds }, timeoutMs: 90000 });
export const estimateEconomics = (payload) => request('/api/economics/estimate', { method: 'POST', body: payload });

// ---- History (owner token kept on this device only) ----
const TOKEN_KEY = 'agrismart.historyOwnerToken';

export async function getOwnerToken() {
  let t = window.localStorage.getItem(TOKEN_KEY);
  if (!t) {
    t = (await request('/api/history/token', { method: 'POST' })).token;
    window.localStorage.setItem(TOKEN_KEY, t);
  }
  return t;
}

const withToken = async (path, opts = {}) => {
  const token = await getOwnerToken();
  return request(path, { ...opts, headers: { 'X-Owner-Token': token } });
};

export const saveRecommendation = (recommendationId, selectedCrop) =>
  withToken('/api/recommendations/history', { method: 'POST', body: { recommendation_id: recommendationId, selected_crop: selectedCrop || null } });
export const listHistory = () => withToken('/api/recommendations/history');
export const updateHistory = (id, body) => withToken(`/api/recommendations/history/${encodeURIComponent(id)}`, { method: 'PATCH', body });
export const deleteHistory = (id) => withToken(`/api/recommendations/history/${encodeURIComponent(id)}`, { method: 'DELETE' });
