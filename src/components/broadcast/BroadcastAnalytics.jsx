import React, { useCallback, useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Title, Tooltip } from 'chart.js';
import { CheckCircle2, Info, RefreshCw } from 'lucide-react';
import * as api from '../../services/alertsApi';
import { formatIST } from '../../utils/alertTime';
import { getAlertT } from '../../utils/alertStrings';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);
const at = getAlertT('en');
const C = { recipients: '#94a3b8', delivered: '#0284c7', viewed: '#10b981', acknowledged: '#047857' };
const opts = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } },
  scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } };

function Engagement({ rows, title }) {
  if (!rows?.length) return <p className="al-note">{title}: no recipients yet.</p>;
  const data = { labels: rows.map((r) => r.key), datasets: ['recipients', 'delivered', 'viewed', 'acknowledged'].map((k) => ({
    label: { recipients: 'Inbox records', delivered: 'Delivered to app', viewed: 'Viewed', acknowledged: 'Acknowledged' }[k],
    data: rows.map((r) => r[k]), backgroundColor: C[k] })) };
  return <div className="bc-chart"><h5>{title}</h5><div className="bc-chart-box"><Bar data={data} options={opts} aria-label={title} role="img" /></div></div>;
}

function Simple({ obj, title, color = '#10b981', labeler = (k) => k }) {
  const keys = Object.keys(obj || {});
  if (!keys.length) return <p className="al-note">{title}: no data yet.</p>;
  return (
    <div className="bc-chart"><h5>{title}</h5><div className="bc-chart-box">
      <Bar data={{ labels: keys.map(labeler), datasets: [{ label: 'Alerts', data: keys.map((k) => obj[k]), backgroundColor: color }] }}
           options={{ ...opts, plugins: { legend: { display: false } } }} aria-label={title} role="img" />
    </div></div>
  );
}

function Definitions({ d }) {
  return (
    <details className="bc-defs"><summary><Info size={14} /> What these numbers mean</summary>
      <ul>{Object.entries(d).map(([k, v]) => <li key={k}><strong>{k.replace(/_/g, ' ')}:</strong> {v}</li>)}</ul>
    </details>
  );
}

export function FeedbackPanel({ onChanged }) {
  const [status, setStatus] = useState('pending');
  const [items, setItems] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    api.officerFeedback(status || undefined).then((r) => { setItems(r.items); setErr(''); }).catch((e) => setErr(e.message));
  }, [status]);
  useEffect(() => { load(); }, [load]);
  const update = async (id, body) => {
    try { await api.updateFeedback(id, body); load(); onChanged?.(); } catch (e) { setErr(e.message); }
  };
  const label = { received: 'Alert received', understood: 'Understood', need_assistance: 'Needs assistance', affected: 'Affected', observation: 'Local observation' };
  return (
    <section className="glass-card bc-feedback" aria-labelledby="bc-fb-title">
      <div className="bc-row"><h4 id="bc-fb-title">Farmer responses & follow-up</h4>
        <select className="form-select bc-small" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter responses">
          <option value="pending">Pending follow-up</option><option value="resolved">Resolved</option><option value="">All responses</option>
        </select></div>
      <p className="al-note">Names are shown only for assistance requests (farmers are told this when asking for help). Observations are unverified until you review them; no outbreak is declared automatically.</p>
      {err && <p className="bc-err" role="alert">{err}</p>}
      {items && !items.length && <p className="al-empty">No responses in this view.</p>}
      <ul className="bc-fb-list">
        {items?.map((f) => (
          <li key={f.id} className="bc-fb-item" data-testid={`feedback-${f.id}`}>
            <div className="al-badges">
              <span className={`badge ${f.type === 'need_assistance' || f.type === 'affected' ? 'badge-warning' : 'badge-info'}`}>{label[f.type]}</span>
              {f.type === 'observation' && <span className="badge">{f.review_status === 'unverified' ? 'Unverified observation' : f.review_status}</span>}
              {f.follow_up_status !== 'none' && <span className="badge">{f.follow_up_status}</span>}
            </div>
            <p><strong>{f.farmer_name || f.farmer_ref}</strong> · {[f.village, f.district].filter(Boolean).join(', ')} · alert #{f.alert_id} “{f.alert_title}” · {formatIST(f.created_at)}</p>
            {f.description && <p className="bc-quote">“{f.description}”</p>}
            {f.officer_note && <p className="al-note">Officer note: {f.officer_note}</p>}
            <div className="al-actions">
              {f.follow_up_status === 'pending' && <button type="button" className="btn btn-primary al-touch" onClick={() => update(f.id, { follow_up_status: 'resolved' })}><CheckCircle2 size={15} /> Mark resolved</button>}
              {f.type === 'observation' && f.review_status === 'unverified' && <>
                <button type="button" className="btn btn-outline al-touch" onClick={() => update(f.id, { review_status: 'verified' })}>Mark verified</button>
                <button type="button" className="btn btn-outline al-touch" onClick={() => update(f.id, { review_status: 'not_confirmed' })}>Not confirmed</button>
              </>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function BroadcastAnalytics({ focusAlertId, refreshKey }) {
  const [overview, setOverview] = useState(null);
  const [alertA, setAlertA] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    try {
      setOverview(await api.officerAnalytics());
      setAlertA(focusAlertId ? await api.alertAnalytics(focusAlertId) : null);
      setErr('');
    } catch (e) { setErr(e.message); }
  }, [focusAlertId]);
  useEffect(() => { load(); }, [load, refreshKey]);

  return (
    <div className="bc-analytics">
      <div className="bc-row"><p className="al-note">Computed from database records{overview ? ` at ${formatIST(overview.computed_at)}` : ''}.</p>
        <button type="button" className="btn btn-outline al-touch" onClick={load}><RefreshCw size={14} /> Refresh</button></div>
      {err && <p className="bc-err" role="alert">{err}</p>}
      {alertA && (
        <section className="glass-card bc-section" aria-label={`Analytics for alert ${alertA.alert_id}`} data-testid="alert-analytics">
          <h4>Alert #{alertA.alert_id} ({alertA.status})</h4>
          <div className="bc-funnel">
            {[['Published inbox records', alertA.funnel.published_inbox_records], ['Delivered to app', alertA.funnel.delivered_to_app],
              ['Viewed', alertA.funnel.viewed], ['Acknowledged', alertA.funnel.acknowledged], ['Unread', alertA.funnel.unread],
              ['Read %', alertA.read_pct == null ? '—' : `${alertA.read_pct}%`], ['Acknowledged %', alertA.ack_pct == null ? '—' : `${alertA.ack_pct}%`]]
              .map(([k, v]) => <div key={k} className="bc-stat"><span>{k}</span><strong data-testid={`funnel-${k}`}>{v}</strong></div>)}
          </div>
          <div className="bc-charts">
            <Engagement rows={alertA.by_district} title="District-wise engagement" />
            <Engagement rows={alertA.by_crop} title="Crop-wise engagement" />
          </div>
          <p className="al-note">Responses: {Object.entries(alertA.feedback.by_type).map(([k, v]) => `${k.replace('_', ' ')} ${v}`).join(' · ') || 'none yet'} · pending follow-ups {alertA.feedback.pending_follow_ups} · resolved {alertA.feedback.resolved_follow_ups}</p>
          <Definitions d={alertA.definitions} />
        </section>
      )}
      {overview && (
        <section className="glass-card bc-section" aria-label="All my alerts">
          <h4>All my alerts</h4>
          <div className="bc-charts">
            <Simple obj={overview.by_category} title="Alert category distribution" labeler={(k) => at.categories[k] || k} />
            <Simple obj={Object.fromEntries(overview.timeline.map((t) => [t.date, t.published]))} title="Alert timeline (published per day, IST)" color="#0284c7" />
            <Simple obj={overview.by_status} title="Alerts by status (incl. expired & revoked)" color="#f59e0b" />
            <Engagement rows={overview.by_district} title="District-wise engagement (all alerts)" />
            <Engagement rows={overview.by_crop} title="Crop-wise engagement (all alerts)" />
          </div>
          <p className="al-note">Farmer responses (all alerts): {Object.entries(overview.feedback.by_type).map(([k, v]) => `${k.replace('_', ' ')} ${v}`).join(' · ') || 'none yet'}
            {' · '}by district: {overview.feedback.by_district.map((d) => `${d.district} (${['need_assistance', 'affected', 'observation'].map((t) => `${t.replace('_', ' ')} ${d[t] || 0}`).join(', ')})`).join('; ') || '—'}</p>
          <Definitions d={overview.definitions} />
        </section>
      )}
      <FeedbackPanel onChanged={load} />
    </div>
  );
}
