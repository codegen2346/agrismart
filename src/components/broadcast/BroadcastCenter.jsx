import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertOctagon, CheckCheck, Eye, FlaskConical, LifeBuoy, PlusCircle, Radio, RefreshCw, ShieldAlert, Users,
} from 'lucide-react';
import * as api from '../../services/alertsApi';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../ui';
import AlertForm from './AlertForm';
import AlertList from './AlertList';
import BroadcastAnalytics from './BroadcastAnalytics';
import '../alerts/alerts.css';
import './broadcast.css';

/** Filter chips on the Alerts page (scope sent to /api/officer/alerts). */
const FILTERS = [['active', 'Live'], ['scheduled', 'Scheduled'], ['drafts', 'Drafts'], ['history', 'All sent']];

const PAGE = {
  create: ['New alert', 'Write the message, choose who gets it, pick when, then review the recipient count and publish.'],
  alerts: ['Alerts', 'Everything you have sent or prepared. Withdraw or correct live alerts here.'],
  responses: ['Responses', 'How farmers received your alerts, and replies that need follow-up. Counted from database records.'],
};

/** Old view ids (bookmarks, earlier navigation) mapped onto the simplified pages. */
const LEGACY = { active: ['alerts', 'active'], scheduled: ['alerts', 'scheduled'], drafts: ['alerts', 'drafts'], history: ['alerts', 'history'], analytics: ['responses'] };

/**
 * Officer Broadcast Alerts: three pages driven by the portal sidebar — New alert, Alerts, Responses.
 * `prefill.autoCreate` (from the overview's "Broadcast alert" buttons) creates the alert immediately
 * and opens the confirmation step; publishing still needs the officer's confirm tap.
 */
export default function BroadcastCenter({ view, setView, prefill, onPrefillUsed }) {
  const { currentUser } = useAuth();
  const [localView, setLocalView] = useState('create');
  const rawView = view || localView;
  const [page, legacyFilter] = LEGACY[rawView] || [rawView];
  const go = setView || setLocalView;
  const [filter, setFilter] = useState(legacyFilter || 'active');
  useEffect(() => { if (legacyFilter) setFilter(legacyFilter); }, [legacyFilter]);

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

  // A "Broadcast alert" tap on the overview hands over a prefilled (and possibly auto-created) alert.
  useEffect(() => {
    if (!prefill || prefill === lastPrefill.current) return;
    lastPrefill.current = prefill;
    setNotice('');
    setForm((f) => ({ mode: 'create', source: { ...prefill, prefillOnly: true }, key: f.key + 1 }));
    onPrefillUsed?.();
  }, [prefill, onPrefillUsed]);

  // Development helper: a TEST alert that only Test Farmer A matches (Srikakulam · Amadalavalasa · rice).
  // One tap creates it (as a draft) and opens the confirmation; the officer still confirms publishing.
  const canTargetFarmerA = Boolean(currentUser?.isDemo && meta && meta.jurisdiction.state === 'Andhra Pradesh'
    && (!meta.jurisdiction.districts || meta.jurisdiction.districts.includes('Srikakulam')));
  const createTestAlert = () => {
    const stamp = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    setForm((f) => ({ mode: 'create', key: f.key + 1, source: { prefillOnly: true, autoCreate: true, fields: {
      title: `TEST: Paddy pest watch (${stamp} IST)`, category: 'pest_warning', severity: 'warning',
      description: 'TEST MESSAGE — not a real advisory. Brown planthopper activity is being checked in paddy fields near Srikakulam.',
      recommended_action: 'No action needed — this is a test. In a real alert: inspect the base of rice plants and contact your Agricultural Extension Officer before spraying.',
      audience: 'filtered', districts: ['Srikakulam'], villagesText: 'Amadalavalasa', crops: ['rice'], source_name: 'AgriSmart test message',
      requires_acknowledgement: true, is_test: true, publishMode: 'now',
    } } }));
    setNotice('');
    go('create');
  };

  const changed = () => { loadStats(); setRefreshKey((k) => k + 1); };
  const startNew = () => { setForm((f) => ({ mode: 'create', source: null, key: f.key + 1 })); go('create'); };

  const unverified = currentUser?.verificationStatus && currentUser.verificationStatus !== 'verified';
  const S = stats || {};
  const cards = [
    ['Live alerts', S.active, Radio, '', 'alerts'],
    ['Farmers in your area', S.eligible_farmers, Users, 'water', null],
    ['Read by farmers', S.viewed, Eye, '', 'responses'],
    ['Need follow-up', S.pending_follow_ups, LifeBuoy, S.pending_follow_ups ? 'orange' : 'neutral', 'responses'],
  ];
  const [title, description] = PAGE[page] || PAGE.create;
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
              <button type="button" className="btn btn-accent" onClick={createTestAlert} data-testid="fill-test-alert">
                <FlaskConical size={16} /> Create test alert for Farmer A
              </button>
            )}
            {page !== 'create' && <button type="button" className="btn btn-primary" onClick={startNew}><PlusCircle size={16} /> New alert</button>}
            <button type="button" className="btn btn-secondary" onClick={changed} aria-label="Refresh"><RefreshCw size={16} /></button>
          </>
        )}
      />

      {unverified && (
        <div className="callout" role="status"><ShieldAlert size={16} /><div>Your officer account is awaiting verification. You can prepare drafts, but publishing is disabled until an administrator verifies the account.</div></div>
      )}
      {err && <div className="callout bc-callout-danger" role="alert"><AlertOctagon size={16} /><div>{err}</div></div>}

      {page !== 'create' && (
        <div className="bc-stats" aria-label="Broadcast statistics">
          {cards.map(([label, value, Icon, tile, target]) => {
            const body = (
              <>
                <div className="row-between">
                  <span className="stat-label">{label}</span>
                  <div className={`icon-tile sm ${tile}`}><Icon size={16} aria-hidden="true" /></div>
                </div>
                <div className="stat-value tnum" data-testid={`stat-${label}`}>{value ?? '—'}</div>
              </>
            );
            return target && target !== page
              ? <button key={label} type="button" className="card card-pad-sm bc-stat-card bc-stat-link" onClick={() => { if (target === 'alerts') setFilter('active'); go(target); }}>{body}</button>
              : <section key={label} className="card card-pad-sm bc-stat-card">{body}</section>;
          })}
        </div>
      )}

      {notice && <div className="callout bc-callout-ok" role="status" data-testid="broadcast-notice"><CheckCheck size={16} /><div>{notice}</div></div>}

      {page === 'create' && meta && (
        <AlertForm key={form.key} meta={meta} user={currentUser} mode={form.mode}
                   source={form.source?.prefillOnly ? null : form.source}
                   prefill={form.source?.prefillOnly ? form.source : null}
                   onCancel={form.mode !== 'create' ? startNew : null}
                   onDone={async (a, text) => {
                     const incidentId = form.source?.incidentId;
                     setForm((f) => ({ mode: 'create', source: null, key: f.key + 1 }));
                     changed();
                     if (incidentId && a.status === 'published') {
                       // Advisory prepared from a community incident: link it, then return to the surveillance view.
                       try { await api.communityLinkAdvisory(incidentId, a.id); } catch (e) { setErr(`Published, but linking to the incident failed: ${e.message}`); }
                       go('overview');
                       return;
                     }
                     setNotice(text); setFilter(a.status === 'scheduled' ? 'scheduled' : 'active'); go('alerts');
                   }} />
      )}

      {page === 'alerts' && (
        <>
          <div className="row bc-filters" role="group" aria-label="Show alerts">
            {FILTERS.map(([id, label]) => (
              <button key={id} type="button" className={`chip ${filter === id ? 'active' : ''}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {label}
                {id === 'drafts' && S.drafts ? <span className="bc-count">{S.drafts}</span> : null}
                {id === 'scheduled' && S.scheduled ? <span className="bc-count">{S.scheduled}</span> : null}
              </button>
            ))}
          </div>
          <AlertList scope={filter} refreshKey={refreshKey} onChanged={changed}
                     onEdit={(a) => { setNotice(''); setForm((f) => ({ mode: 'edit', source: a, key: f.key + 1 })); go('create'); }}
                     onCorrect={(a) => { setNotice(''); setForm((f) => ({ mode: 'correct', source: a, key: f.key + 1 })); go('create'); }}
                     onAnalytics={(id) => { setFocusAlert(id); go('responses'); }} />
        </>
      )}

      {page === 'responses' && <BroadcastAnalytics focusAlertId={focusAlert} refreshKey={refreshKey} />}

      {stats && page !== 'create' && (
        <p className="muted bc-stats-note">
          {stats.total_published} published in total · {stats.inbox_records} inbox records · {stats.acknowledged} confirmed by farmers
          {stats.farmers_unconfirmed_location ? ` · ${stats.farmers_unconfirmed_location} farmer(s) in your state have not confirmed a farm location and cannot be targeted` : ''}.
          {' '}Delivery: AgriSmart in-app inbox only (no SMS, WhatsApp, e-mail or push).
        </p>
      )}
    </div>
  );
}
