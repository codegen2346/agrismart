import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AlertsProvider } from '../hooks/useFarmerAlerts';
import NotificationBell from '../components/alerts/NotificationBell';
import AlertCard from '../components/alerts/AlertCard';
import { formatIST, istInputToISO, toISTInput } from '../utils/alertTime';
import { emptyForm, toPayload, validate } from '../components/broadcast/alertFormModel';

const alert = (id, over = {}) => ({
  id, active: true, status: 'published', category: 'pest_warning', severity: 'warning', is_test: true,
  content: { language: 'en', title: `TEST alert ${id}`, description: 'Brown planthopper seen in nearby fields.', recommended_action: 'Inspect plants.', fallback: false },
  versions: { en: { title: `TEST alert ${id}`, description: 'Brown planthopper seen in nearby fields.', recommended_action: 'Inspect plants.' },
    te: { title: `పరీక్ష హెచ్చరిక ${id}`, description: 'సమీప పొలాల్లో దోమ కనిపించింది.', recommended_action: 'మొక్కలను పరిశీలించండి.' } },
  issuing_officer: { name: 'Test Officer', designation: 'AEO' }, target_summary: 'Srikakulam, Andhra Pradesh', crops: ['rice'],
  published_at: '2026-12-21T04:30:00+00:00', expires_at: '2026-12-24T04:30:00+00:00', source_name: 'District office',
  source_url: null, requires_acknowledgement: true, read_at: null, acknowledged_at: null, can_dismiss: false, version: 1,
  correction_note: null, origin: 'manual', weather_basis: null, has_attachment: false, ...over,
});

/** Fake backend for one farmer: tracks which URLs were called. */
function backend(state) {
  const calls = [];
  globalThis.fetch = vi.fn(async (url, opts = {}) => {
    const u = String(url);
    calls.push([opts.method || 'GET', u]);
    let body = {};
    if (u.includes('/api/farmer/alerts/unread-count')) body = { unread: state.items.filter((i) => !i.read_at).length, critical_unacknowledged: 0 };
    else if (u.includes('/api/farmer/alerts/delivered')) body = { updated: 1 };
    else if (u.includes('/api/farmer/alerts?')) body = { items: state.items, withdrawn: [], total: state.items.length };
    else if (/\/api\/farmer\/alerts\/\d+\/acknowledge/.test(u)) {
      const id = Number(u.match(/alerts\/(\d+)/)[1]);
      state.items = state.items.map((i) => (i.id === id ? { ...i, acknowledged_at: '2026-12-21T05:00:00Z', read_at: '2026-12-21T05:00:00Z' } : i));
      body = { ok: true };
    }
    return { ok: true, status: 200, json: async () => body };
  });
  return calls;
}

class FakeEventSource {
  static instances = [];
  constructor(url, opts) { this.url = url; this.opts = opts; this.listeners = {}; this.closed = false; FakeEventSource.instances.push(this); }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  emit(type) { (this.listeners[type] || []).forEach((fn) => fn({ data: '{}' })); }
  close() { this.closed = true; }
}

const farmer = { id: 11, role: 'farmer', name: 'Test Farmer A' };

describe('farmer alerts', () => {
  beforeEach(() => { FakeEventSource.instances = []; globalThis.EventSource = FakeEventSource; });
  afterEach(() => { delete globalThis.EventSource; vi.restoreAllMocks(); });

  it('shows the unread count on the bell and lists alerts in the dropdown', async () => {
    backend({ items: [alert(1), alert(2, { read_at: '2026-12-21T05:00:00Z' })] });
    render(<AlertsProvider user={farmer}><NotificationBell lang="en" onOpenInbox={() => {}} /></AlertsProvider>);
    expect(await screen.findByTestId('unread-badge')).toHaveTextContent('1');
    expect(screen.getByTestId('notification-bell')).toHaveAccessibleName('Notifications: 1 unread notification');
    fireEvent.click(screen.getByTestId('notification-bell'));
    expect(screen.getByRole('dialog', { name: 'Recent alerts' })).toBeInTheDocument();
    expect(screen.getByText('TEST alert 1')).toBeInTheDocument();
  });

  it('uses Telugu labels when the language is Telugu', async () => {
    backend({ items: [alert(1)] });
    render(<AlertsProvider user={farmer}><NotificationBell lang="te" onOpenInbox={() => {}} /></AlertsProvider>);
    fireEvent.click(await screen.findByTestId('notification-bell'));
    expect(screen.getByRole('button', { name: 'హెచ్చరికల ఇన్‌బాక్స్ తెరవండి' })).toBeInTheDocument();
  });

  it('opens the stream with credentials and resyncs on reconnect without duplicating alerts', async () => {
    const state = { items: [alert(1)] };
    const calls = backend(state);
    render(<AlertsProvider user={farmer}><NotificationBell lang="en" onOpenInbox={() => {}} /></AlertsProvider>);
    await screen.findByTestId('unread-badge');
    const es = FakeEventSource.instances[0];
    expect(es.opts).toEqual({ withCredentials: true });
    state.items = [alert(2), alert(1)];                       // published while disconnected
    await act(async () => { es.emit('hello'); });              // reconnect → full refetch
    await waitFor(() => expect(screen.getByTestId('unread-badge')).toHaveTextContent('2'));
    await act(async () => { es.emit('alert'); });              // a duplicate event must not double-count
    await waitFor(() => expect(screen.getByTestId('unread-badge')).toHaveTextContent('2'));
    const receipts = calls.filter(([m, u]) => m === 'POST' && u.includes('/delivered'));
    expect(receipts).toHaveLength(2);                          // one receipt per new alert id, not per event
  });

  it('closes the stream and clears the data when the farmer logs out (provider unmounts)', async () => {
    backend({ items: [alert(1)] });
    const { rerender } = render(<AlertsProvider key="11" user={farmer}><NotificationBell lang="en" onOpenInbox={() => {}} /></AlertsProvider>);
    await screen.findByTestId('unread-badge');
    rerender(<AlertsProvider key="offline" user={null}><NotificationBell lang="en" onOpenInbox={() => {}} /></AlertsProvider>);
    expect(FakeEventSource.instances[0].closed).toBe(true);
    expect(screen.queryByTestId('notification-bell')).not.toBeInTheDocument();
  });

  it('does not fetch alerts for offline guests', async () => {
    backend({ items: [alert(1)] });
    render(<AlertsProvider user={{ role: 'farmer', offline: true }}><NotificationBell lang="en" onOpenInbox={() => {}} /></AlertsProvider>);
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(screen.queryByTestId('notification-bell')).not.toBeInTheDocument();
  });
});

describe('alert card', () => {
  const actions = { markRead: vi.fn(async () => {}), acknowledge: vi.fn(async () => {}), dismiss: vi.fn(async () => {}) };
  afterEach(() => { delete window.speechSynthesis; });

  it('keeps the card short: message, action, sender and validity, with one "Got it" button', () => {
    render(<AlertCard alert={alert(1)} lang="en" actions={actions} />);
    expect(screen.getByText('TEST alert 1')).toBeInTheDocument();
    expect(screen.getByText(/valid until/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Got it/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark as read' })).not.toBeInTheDocument();
    expect(screen.queryByText('District office')).not.toBeInTheDocument();   // source is under Details
  });

  it('shows every required field under Details, including officer, area, crops, IST times and source', () => {
    render(<AlertCard alert={alert(1)} lang="en" actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: /Details/ }));
    expect(screen.getByText('TEST alert 1')).toBeInTheDocument();
    expect(screen.getAllByText(/Test Officer/).length).toBeGreaterThan(0);
    expect(screen.getByText('Srikakulam, Andhra Pradesh')).toBeInTheDocument();
    expect(screen.getByText('District office')).toBeInTheDocument();
    expect(screen.getAllByText(/IST/).length).toBeGreaterThan(0);
    expect(screen.getByText('TEST MESSAGE')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument(); // can_dismiss false
  });

  it('acknowledges through the API action', async () => {
    render(<AlertCard alert={alert(1)} lang="en" actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: /Got it/ }));
    await waitFor(() => expect(actions.acknowledge).toHaveBeenCalledWith(1));
  });

  it('explains when voice playback is unsupported and never plays automatically', () => {
    delete window.speechSynthesis;
    render(<AlertCard alert={alert(1)} lang="en" actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    expect(screen.getByText('Voice playback is not supported in this browser.')).toBeInTheDocument();
  });

  it('shows the Telugu version for a Telugu farmer', () => {
    const a = alert(1, { content: { language: 'te', title: 'పరీక్ష హెచ్చరిక 1', description: 'సమీప పొలాల్లో దోమ కనిపించింది.', recommended_action: 'మొక్కలను పరిశీలించండి.', fallback: false } });
    render(<AlertCard alert={a} lang="te" actions={actions} />);
    expect(screen.getByText('పరీక్ష హెచ్చరిక 1')).toBeInTheDocument();
  });
});

describe('IST time helpers', () => {
  it('formats UTC timestamps in IST', () => {
    expect(formatIST('2026-12-21T04:30:00Z')).toMatch(/10:00/);
  });
  it('round-trips IST input values through UTC', () => {
    expect(istInputToISO('2026-12-21T10:00')).toBe('2026-12-21T10:00:00+05:30');
    expect(toISTInput(new Date('2026-12-21T04:30:00Z'))).toBe('2026-12-21T10:00');
  });
});

describe('officer alert form model', () => {
  it('requires targeting and complete content', () => {
    const e = validate(emptyForm(true));
    expect(Object.keys(e)).toEqual(expect.arrayContaining(['title', 'description', 'recommended_action', 'source_name', 'audience']));
  });
  it('requires a district when villages are targeted and rejects past schedules', () => {
    const f = { ...emptyForm(false), title: 'Pest watch', description: 'Planthopper activity seen.', recommended_action: 'Inspect plants', source_name: 'DAO',
      villagesText: 'Palasa', publishMode: 'schedule', scheduledAt: '2020-01-01T10:00' };
    const e = validate(f);
    expect(e.villagesText).toBeTruthy();
    expect(e.scheduledAt).toBeTruthy();
  });
  it('builds the API payload with officer-entered translations only', () => {
    const f = { ...emptyForm(true), title: 'TEST: Pest watch', description: 'Planthopper activity seen.', recommended_action: 'Inspect plants',
      source_name: 'DAO', districts: ['Srikakulam'], crops: ['rice'], te: { enabled: true, title: 'పరీక్ష', message: 'దోమ కనిపించింది ఇక్కడ.', recommended_action: 'చూడండి' } };
    expect(validate(f)).toEqual({});
    const p = toPayload(f, 'req-1');
    expect(p.targeting).toMatchObject({ audience: 'filtered', districts: ['Srikakulam'], crops: ['rice'] });
    expect(Object.keys(p.translations)).toEqual(['te']);
    expect(p.is_test).toBe(true);
    expect(p.expires_at).toMatch(/\+05:30$/);
  });
});
