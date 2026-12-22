import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as api from '../services/alertsApi';

/**
 * Farmer alert synchronisation.
 *
 * * The database is the source of truth: every change event (or poll) refetches
 *   the active feed. Events carry only ids, so a lost event costs one poll.
 * * Server-Sent Events: EventSource reconnects by itself; on every (re)open we
 *   refetch, which picks up anything published while disconnected.
 * * Polling fallback every POLL_MS when SSE is unavailable or erroring, and
 *   when the tab becomes visible again.
 * * Duplicate suppression: notifications are keyed by alert id; the "new alert"
 *   toast is shown once per id.
 * * The provider is mounted per signed-in farmer; logout unmounts it, which
 *   closes the stream and drops all of that farmer's data from memory.
 */
const AlertsContext = createContext(null);
export const POLL_MS = 60000;

export function AlertsProvider({ user, children, pollMs = POLL_MS }) {
  const [items, setItems] = useState([]);
  const [withdrawn, setWithdrawn] = useState([]);
  const [counts, setCounts] = useState({ unread: 0, critical_unacknowledged: 0 });
  const [status, setStatus] = useState('loading'); // loading | live | polling | offline
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const seen = useRef(null);         // ids already known (no toast for these)
  const delivered = useRef(new Set());
  const enabled = Boolean(user && !user.offline && user.role === 'farmer');

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const [feed, c] = await Promise.all([api.listMyAlerts({ scope: 'active', page_size: 100 }), api.unreadCount()]);
      setItems(feed.items);
      setWithdrawn(feed.withdrawn || []);
      setCounts(c);
      setError('');
      const ids = feed.items.map((i) => i.id);
      if (seen.current === null) {
        seen.current = new Set(ids);
      } else {
        const fresh = feed.items.filter((i) => !seen.current.has(i.id));
        // Forget ids that left the feed (e.g. removed by a demo reset) so a re-used id counts as new.
        seen.current = new Set(ids);
        if (fresh.length) setToast(fresh[0]);
      }
      delivered.current = new Set([...delivered.current].filter((id) => ids.includes(id)));
      // Delivery receipt: this device fetched and displays these alerts.
      const undelivered = ids.filter((id) => !delivered.current.has(id));
      if (undelivered.length) {
        undelivered.forEach((id) => delivered.current.add(id));
        api.markDelivered(undelivered).catch(() => undelivered.forEach((id) => delivered.current.delete(id)));
      }
      setStatus((s) => (s === 'live' ? 'live' : 'polling'));  // 'live' is set by the stream's hello event
    } catch (e) {
      setError(e.message);
      setStatus('offline');
    }
  }, [enabled]);

  // Server-Sent Events with automatic reconnect + resync.
  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    let es = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource(api.streamUrl(), { withCredentials: true });
      es.addEventListener('hello', () => { setStatus('live'); refresh(); });
      es.addEventListener('alert', () => refresh());
      es.addEventListener('logout', () => es.close());
      es.onerror = () => setStatus((s) => (s === 'offline' ? s : 'polling'));
    }
    const poll = setInterval(refresh, pollMs);
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    const onOnline = () => refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      if (es) es.close();
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [enabled, refresh, pollMs]);

  const apply = useCallback(async (fn) => {
    const r = await fn();
    await refresh();
    return r;
  }, [refresh]);

  const value = {
    enabled, items, withdrawn, counts, status, error, toast, refresh,
    clearToast: () => setToast(null),
    markRead: (id) => apply(() => api.markRead(id)),
    acknowledge: (id) => apply(() => api.acknowledgeAlert(id)),
    dismiss: (id) => apply(() => api.dismissAlert(id)),
    readAll: () => apply(() => api.readAll()),
  };
  return <AlertsContext.Provider value={value}>{children}</AlertsContext.Provider>;
}

const EMPTY = { enabled: false, items: [], withdrawn: [], counts: { unread: 0, critical_unacknowledged: 0 }, status: 'offline',
  error: '', toast: null, refresh: () => {}, clearToast: () => {}, markRead: async () => {}, acknowledge: async () => {},
  dismiss: async () => {}, readAll: async () => {} };

export const useFarmerAlerts = () => useContext(AlertsContext) || EMPTY;
