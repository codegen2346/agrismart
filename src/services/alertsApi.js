// Auth, farmer alert and officer broadcast API clients (session cookie based).
import { API_BASE, request } from './cropApi';

// ---- auth
export const authMe = () => request('/api/auth/me', { timeoutMs: 8000 });
export const authLogin = (email, password) => request('/api/auth/login', { method: 'POST', body: { email, password } });
export const authRegister = (body) => request('/api/auth/register', { method: 'POST', body });
export const authLogout = () => request('/api/auth/logout', { method: 'POST', timeoutMs: 8000 });
export const demoAccounts = () => request('/api/auth/demo-accounts', { timeoutMs: 8000 });
export const demoLogin = (email) => request('/api/auth/demo-login', { method: 'POST', body: { email } });

// ---- farmer
export const getFarmerProfile = () => request('/api/farmer/profile');
export const saveFarmerProfile = (body) => request('/api/farmer/profile', { method: 'PUT', body });
export const listMyAlerts = (params = {}) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));
  return request(`/api/farmer/alerts?${q}`, { timeoutMs: 15000 });
};
export const unreadCount = () => request('/api/farmer/alerts/unread-count', { timeoutMs: 10000 });
export const getMyAlert = (id) => request(`/api/farmer/alerts/${id}`);
export const markRead = (id) => request(`/api/farmer/alerts/${id}/read`, { method: 'POST' });
export const acknowledgeAlert = (id) => request(`/api/farmer/alerts/${id}/acknowledge`, { method: 'POST' });
export const dismissAlert = (id) => request(`/api/farmer/alerts/${id}/dismiss`, { method: 'POST' });
export const readAll = () => request('/api/farmer/alerts/read-all', { method: 'POST' });
export const markDelivered = (ids) => request('/api/farmer/alerts/delivered', { method: 'POST', body: { alert_ids: ids } });
export const sendFeedback = (id, type, description) => request(`/api/farmer/alerts/${id}/feedback`, { method: 'POST', body: { type, description: description || null } });
export const myFeedback = (id) => request(`/api/farmer/alerts/${id}/feedback`);
export const streamUrl = () => `${API_BASE}/api/farmer/alerts/stream`;
export const attachmentUrl = (id) => `${API_BASE}/api/alerts/${id}/attachment`;

// ---- officer
export const officerMeta = () => request('/api/officer/meta');
export const officerStats = () => request('/api/officer/alerts/statistics');
export const officerAnalytics = () => request('/api/officer/analytics');
export const officerAlerts = (status, page = 1) => request(`/api/officer/alerts?status=${status}&page=${page}&page_size=50`);
export const officerAlert = (id) => request(`/api/officer/alerts/${id}`);
export const alertAnalytics = (id) => request(`/api/officer/alerts/${id}/analytics`);
export const previewAlert = (body) => request('/api/officer/alerts/preview', { method: 'POST', body });
export const createAlert = (body) => request('/api/officer/alerts', { method: 'POST', body });
export const updateDraft = (id, body) => request(`/api/officer/alerts/${id}`, { method: 'PATCH', body });
export const publishAlert = (id, reviewedWeather = false) => request(`/api/officer/alerts/${id}/publish`, { method: 'POST', body: { confirm: true, confirm_reviewed_weather_draft: reviewedWeather } });
export const scheduleAlert = (id, scheduledAt) => request(`/api/officer/alerts/${id}/schedule`, { method: 'POST', body: { scheduled_at: scheduledAt, confirm: true } });
export const cancelAlert = (id, reason) => request(`/api/officer/alerts/${id}/cancel`, { method: 'POST', body: { reason } });
export const revokeAlert = (id, reason) => request(`/api/officer/alerts/${id}/revoke`, { method: 'POST', body: { reason } });
export const correctAlert = (id, alert, note) => request(`/api/officer/alerts/${id}/correct`, { method: 'POST', body: { alert, correction_note: note, confirm: true } });
export const extendAlert = (id, expiresAt, reason) => request(`/api/officer/alerts/${id}/extend`, { method: 'POST', body: { expires_at: expiresAt, reason } });
export const duplicateAlert = (id) => request(`/api/officer/alerts/${id}/duplicate`, { method: 'POST' });
export const weatherDraft = (body) => request('/api/officer/alerts/weather-draft', { method: 'POST', body, timeoutMs: 30000 });
export const uploadAttachment = (id, file) => {
  const fd = new FormData();
  fd.append('file', file);
  return request(`/api/officer/alerts/${id}/attachment`, { method: 'POST', body: fd });
};
export const officerFeedback = (status) => request(`/api/officer/feedback${status ? `?status=${status}` : ''}`);
export const updateFeedback = (id, body) => request(`/api/officer/feedback/${id}`, { method: 'PATCH', body });

// ---- Community disease early warning
export const communitySamples = () => request('/api/farmer/community/demo-samples');
export const communityAnalyze = (sampleId) => request('/api/farmer/community/analyze', { method: 'POST', body: { sample_id: sampleId } });
export const communityReport = (sampleId, consent) => request('/api/farmer/community/reports', { method: 'POST', body: { sample_id: sampleId, consent } });
export const communitySummary = () => request('/api/officer/community/summary', { timeoutMs: 8000 });
export const communityIncidentReports = (id) => request(`/api/officer/community/incidents/${id}/reports`);
export const communityIncidentAction = (id, action, note) => request(`/api/officer/community/incidents/${id}/action`, { method: 'POST', body: { action, note } });
export const communityLinkAdvisory = (id, alertId) => request(`/api/officer/community/incidents/${id}/advisory`, { method: 'POST', body: { alert_id: alertId } });
export const communityResetDemo = () => request('/api/officer/community/demo/reset', { method: 'POST', body: { confirm: true } });
