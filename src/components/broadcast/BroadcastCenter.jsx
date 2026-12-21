import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertOctagon, Archive, BarChart3, CalendarClock, CheckCheck, Eye, FileEdit, FlaskConical, PlusCircle, Radio, RefreshCw, Send,
  ShieldAlert, Timer, Users,
} from 'lucide-react';
import * as api from '../../services/alertsApi';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../ui';
import AlertForm from './AlertForm';
import AlertList from './AlertList';
import BroadcastAnalytics from './BroadcastAnalytics';
import '../alerts/alerts.css';
import './broadcast.css';

const TABS = [
  ['create', 'Create', PlusCircle], ['active', 'Active', Radio], ['scheduled', 'Scheduled', CalendarClock],
  ['drafts', 'Drafts', FileEdit], ['history', 'History', Archive], ['analytics', 'Analytics', BarChart3],
];

const PAGE = {
  create: ['Create alert', 'Write an advisory, choose who receives it, preview it as a farmer and publish after reviewing the recipient count.'],
  active: ['Active alerts', 'Published alerts that farmers can currently see. Revoke, correct or extend them here.'],
  scheduled: ['Scheduled alerts', 'Alerts that the server will publish automatically at the chosen time (IST).'],
  drafts: ['Drafts', 'Saved alerts that have not been sent to anyone.'],
  history: ['Broadcast history', 'Every alert you have published, including expired, revoked and superseded ones.'],
  analytics: ['Analytics & responses', 'Delivery and engagement counted from database records, and farmer responses that need follow-up.'],
};

/**
 * Officer Broadcast Alerts. The current view comes from the portal sidebar (`view` / `setView`);
 * the segmented control below the statistics offers the same switch inside the page.
 */
export default function BroadcastCenter({ view, setView, prefill, onPrefillUsed }) {
  const { currentUser } = useAuth();
  const [localTab, setLocalTab] = useState('create');
  const tab = view || localTab;
  const setTab = setView || setLocalTab;
  const [meta, setMeta] = useState(null);
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ mode: 'create', source: null, key: 0 });
  const [notice, setNotice] = useState('');
  const [focusAlert, setFocusAlert] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const lastPrefill = useRef(null);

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
    if (!prefill || prefill === lastPrefill.current) return;
    lastPrefill.current = prefill;
    setForm((f) => ({ mode: 'create', source: { ...prefill, prefillOnly: true }, key: f.key + 1 }));
    onPrefillUsed?.();
  }, [prefill, onPrefillUsed]);

  // Development helper: a TEST alert that only Test Farmer A matches (Srikakulam + rice).
  // It only fills the form — the officer still reviews the recipient count and confirms.
  const canTargetFarmerA = Boolean(currentUser?.isDemo && meta && meta.jurisdiction.state === 'Andhra Pradesh'
    && (!meta.jurisdiction.districts || meta.jurisdiction.districts.includes('Srikakulam')));
  const fillTestAlert = () => {
    const stamp = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    setForm((f) => ({ mode: 'create', key: f.key + 1, source: { prefillOnly: true, fields: {
      title: `TEST: Paddy pest watch (${stamp} IST)`, category: 'pest_warning', severity: 'warning',
      description: 'TEST MESSAGE — not a real advisory. Brown planthopper activity is being checked in paddy fields near Srikakulam.',
      recommended_action: 'No action needed — this is a test. In a real alert: inspect the base of rice plants and contact your Agricultural Extension Officer before spraying.',
      audience: 'filtered', districts: ['Srikakulam'], crops: ['rice'], source_name: 'AgriSmart test message',
      requires_acknowledgement: true, is_test: true, publishMode: 'now',
    } } }));
    setNotice('Test alert filled in for Test Farmer A (Srikakulam · rice). Press "Review before publishing", check that 1 farmer is eligible, then publish.');
    setTab('create');
  };

  const changed = () => { loadStats(); setRefreshKey((k) => k + 1); };
  const startNew = () => { setForm((f) => ({ mode: 'create', source: null, key: f.key + 1 })); setTab('create'); };

  const unverified = currentUser?.verificationStatus && currentUser.verificationStatus !== 'verified';
  const S = stats || {};
  const cards = [
    ['Total published alerts', S.total_published, Send, ''], ['Active alerts', S.active, Radio, ''],
    ['Critical (active)', S.critical_active, AlertOctagon, 'danger'], ['Scheduled alerts', S.scheduled, CalendarClock, 'water'],
    ['Expired alerts', S.expired, Timer, 'neutral'], ['Eligible farmers in jurisdiction', S.eligible_farmers, Users, ''],
    ['Viewed (records)', S.viewed, Eye, 'water'], ['Acknowledged (records)', S.acknowledged, CheckCheck, ''],
    ['Unread on active alerts', S.unread_active, ShieldAlert, 'orange'],
  ];
  const [title, description] = PAGE[tab] || PAGE.create;
  const area = meta ? `${(meta.jurisdiction.districts || ['Whole state']).join(', ')} · ${meta.jurisdiction.state}` : '';

  return (
    <div className="page bc-center">
      <PageHeader
        eyebrow={area ? `Broadcast alerts · ${area}` : 'Broadcast alerts'}
        title={title}
        description={description}
        actions={(
          <>
            {canTargetFarmerA && (
              <button type="button" className="btn btn-accent" onClick={fillTestAlert} data-testid="fill-test-alert">
                <FlaskConical size={16} /> Create test alert for Farmer A
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={changed}><RefreshCw size={16} /> Refresh</button>
          </>
        )}
      />

      {unverified && (
        <div className="callout" role="status"><ShieldAlert size={16} /><div>Your officer account is awaiting verification. You can prepare drafts, but publishing is disabled until an administrator verifies the account.</div></div>
      )}
      {err && <div className="callout bc-callout-danger" role="alert"><AlertOctagon size={16} /><div>{err}</div></div>}

      <div className="bc-stats" aria-label="Broadcast statistics">
        {cards.map(([label, value, Icon, tile]) => (
          <section key={label} className="card card-pad-sm bc-stat-card">
            <div className="row-between">
              <span className="stat-label">{label}</span>
              <div className={`icon-tile sm ${tile}`}><Icon size={16} aria-hidden="true" /></div>
            </div>
            <div className="stat-value tnum" data-testid={`stat-${label}`}>{value ?? '—'}</div>
          </section>
        ))}
      </div>
      {stats && (
        <p className="muted bc-stats-note">
          {stats.inbox_records} inbox records · {stats.delivered} delivered to farmers' apps · {stats.pending_follow_ups} pending follow-up request(s)
          {stats.farmers_unconfirmed_location ? ` · ${stats.farmers_unconfirmed_location} farmer(s) in your state have not confirmed a farm location and cannot be targeted` : ''}.
          {' '}Delivery channel: AgriSmart in-app inbox only (no SMS, WhatsApp, e-mail or push).
        </p>
      )}

      <div className="seg bc-tabs-seg" role="tablist" aria-label="Broadcast sections">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''}
                  onClick={() => (id === 'create' && tab !== 'create' && form.mode !== 'create' ? startNew() : setTab(id))}>
            <Icon size={15} /> {label}
            {id === 'drafts' && S.drafts ? <span className="bc-count">{S.drafts}</span> : null}
            {id === 'scheduled' && S.scheduled ? <span className="bc-count">{S.scheduled}</span> : null}
          </button>
        ))}
      </div>
      {notice && <div className="callout bc-callout-ok" role="status" data-testid="broadcast-notice"><CheckCheck size={16} /><div>{notice}</div></div>}

      <div role="tabpanel" aria-label={title}>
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
    </div>
  );
}
