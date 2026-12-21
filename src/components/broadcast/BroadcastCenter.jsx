import React, { useCallback, useEffect, useState } from 'react';
import { AlertOctagon, Archive, BarChart3, CalendarClock, CheckCheck, Eye, FileEdit, Megaphone, PlusCircle, Radio, RefreshCw, Send, ShieldAlert, Timer, Users } from 'lucide-react';
import * as api from '../../services/alertsApi';
import { useAuth } from '../../context/AuthContext';
import AlertForm from './AlertForm';
import AlertList from './AlertList';
import BroadcastAnalytics from './BroadcastAnalytics';
import '../alerts/alerts.css';
import './broadcast.css';

const TABS = [
  ['create', 'Create Alert', PlusCircle], ['active', 'Active Alerts', Radio], ['scheduled', 'Scheduled Alerts', CalendarClock],
  ['history', 'Broadcast History', Archive], ['drafts', 'Drafts', FileEdit], ['analytics', 'Analytics', BarChart3],
];

export default function BroadcastCenter({ prefill }) {
  const { currentUser } = useAuth();
  const [tab, setTab] = useState('create');
  const [meta, setMeta] = useState(null);
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ mode: 'create', source: null, key: 0 });
  const [notice, setNotice] = useState('');
  const [focusAlert, setFocusAlert] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadStats = useCallback(() => {
    api.officerStats().then((s) => { setStats(s); setErr(''); }).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => {
    api.officerMeta().then(setMeta).catch((e) => setErr(e.message));
    loadStats();
    const t = setInterval(loadStats, 30000);
    return () => clearInterval(t);
  }, [loadStats]);

  // A surveillance-row "Create alert" prefills a new form (nothing is sent until the officer confirms).
  useEffect(() => {
    if (!prefill) return;
    setForm((f) => ({ mode: 'create', source: { ...prefill, prefillOnly: true }, key: f.key + 1 }));
    setTab('create');
  }, [prefill]);

  const changed = () => { loadStats(); setRefreshKey((k) => k + 1); };
  const startNew = () => { setForm((f) => ({ mode: 'create', source: null, key: f.key + 1 })); setTab('create'); };

  const unverified = currentUser?.verificationStatus && currentUser.verificationStatus !== 'verified';
  const S = stats || {};
  const cards = [
    ['Total published alerts', S.total_published, Send], ['Active alerts', S.active, Radio], ['Critical (active)', S.critical_active, AlertOctagon],
    ['Scheduled alerts', S.scheduled, CalendarClock], ['Expired alerts', S.expired, Timer], ['Eligible farmers in jurisdiction', S.eligible_farmers, Users],
    ['Viewed (records)', S.viewed, Eye], ['Acknowledged (records)', S.acknowledged, CheckCheck], ['Unread on active alerts', S.unread_active, ShieldAlert],
  ];

  return (
    <section className="bc-center" aria-labelledby="bc-center-title">
      <div className="glass-panel bc-head">
        <div>
          <h2 id="bc-center-title" className="al-h2"><Megaphone size={24} /> Broadcast Alerts</h2>
          <p className="al-sub">
            Persistent in-app alerts to farmers in your jurisdiction{meta ? `: ${(meta.jurisdiction.districts || ['whole state']).join(', ')}, ${meta.jurisdiction.state}` : ''}.
            Delivery channel: AgriSmart inbox only (no SMS, WhatsApp, e-mail or push).
          </p>
        </div>
        <button type="button" className="btn btn-outline al-touch" onClick={changed}><RefreshCw size={15} /> Refresh</button>
      </div>
      {unverified && <p className="al-warn" role="status">Your officer account is awaiting verification. You can prepare drafts, but publishing is disabled until an administrator verifies the account.</p>}
      {err && <p className="bc-err" role="alert">{err}</p>}

      <div className="bc-stats" aria-label="Broadcast statistics">
        {cards.map(([label, value, Icon]) => (
          <div key={label} className="glass-card bc-stat-card">
            <span>{label}</span><Icon size={18} aria-hidden="true" />
            <strong data-testid={`stat-${label}`}>{value ?? '—'}</strong>
          </div>
        ))}
      </div>
      {stats && (
        <p className="al-note">
          {stats.inbox_records} inbox records · {stats.delivered} delivered to farmers' apps · {stats.pending_follow_ups} pending follow-up request(s)
          {stats.farmers_unconfirmed_location ? ` · ${stats.farmers_unconfirmed_location} farmer(s) in your state have not confirmed a farm location and cannot be targeted` : ''}.
        </p>
      )}

      <div className="bc-tabs" role="tablist" aria-label="Broadcast sections">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`bc-tab ${tab === id ? 'on' : ''}`}
                  onClick={() => (id === 'create' && tab !== 'create' && form.mode !== 'create' ? startNew() : setTab(id))}>
            <Icon size={16} /> {label}
            {id === 'drafts' && S.drafts ? <span className="bc-count">{S.drafts}</span> : null}
            {id === 'scheduled' && S.scheduled ? <span className="bc-count">{S.scheduled}</span> : null}
          </button>
        ))}
      </div>
      {notice && <p className="al-ok" role="status" data-testid="broadcast-notice">{notice}</p>}

      <div role="tabpanel">
        {tab === 'create' && meta && (
          <AlertForm key={form.key} meta={meta} user={currentUser} mode={form.mode}
                     source={form.source?.prefillOnly ? null : form.source}
                     prefill={form.source?.prefillOnly ? form.source : null}
                     onCancel={form.mode !== 'create' ? startNew : null}
                     onDone={(a, text) => { setNotice(text); changed(); setTab(a.status === 'scheduled' ? 'scheduled' : 'active'); setForm((f) => ({ mode: 'create', source: null, key: f.key + 1 })); }} />
        )}
        {['active', 'scheduled', 'history', 'drafts'].includes(tab) && (
          <AlertList scope={tab} refreshKey={refreshKey} onChanged={changed}
                     onEdit={(a) => { setForm((f) => ({ mode: 'edit', source: a, key: f.key + 1 })); setTab('create'); }}
                     onCorrect={(a) => { setForm((f) => ({ mode: 'correct', source: a, key: f.key + 1 })); setTab('create'); }}
                     onAnalytics={(id) => { setFocusAlert(id); setTab('analytics'); }} />
        )}
        {tab === 'analytics' && <BroadcastAnalytics focusAlertId={focusAlert} refreshKey={refreshKey} />}
      </div>
    </section>
  );
}
