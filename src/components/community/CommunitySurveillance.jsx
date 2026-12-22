import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertOctagon, BellRing, CheckCircle2, ClipboardList, Eye, FileSearch, FlaskConical, Loader2, Megaphone, RotateCcw,
  ShieldCheck, Users, XCircle, Activity, Archive, Search,
} from 'lucide-react';
import * as api from '../../services/alertsApi';
import { formatIST } from '../../utils/alertTime';
import './community.css';

const POLL_MS = 3000;

/** Status → label and colour tone (green normal, yellow monitoring, orange review, red verified, grey closed). */
export function statusInfo(status, count = 0, threshold = 5) {
  switch (status) {
    case 'monitoring':
      return count * 2 < threshold ? { label: 'Normal', tone: 'green' } : { label: 'Monitoring', tone: 'yellow' };
    case 'review_required': return { label: 'Officer Review Required', tone: 'orange' };
    case 'further_review': return { label: 'Further Review Requested', tone: 'orange' };
    case 'verified': return { label: 'Verified Demo Incident', tone: 'red' };
    case 'advisory_published': return { label: 'Advisory Published', tone: 'red' };
    case 'dismissed': return { label: 'Dismissed', tone: 'grey' };
    case 'resolved': return { label: 'Resolved', tone: 'grey' };
    default: return { label: status, tone: 'grey' };
  }
}

function Progress({ count, threshold, tone }) {
  const pct = Math.min(100, Math.round((count / threshold) * 100));
  return (
    <div className="cs-progress" role="progressbar" aria-valuemin={0} aria-valuemax={threshold} aria-valuenow={count}
         aria-label={`${count} of ${threshold} independent reports`}>
      <div className={`cs-progress-fill tone-${tone}`} style={{ width: `${pct}%` }} />
      <div className="cs-progress-steps">
        {Array.from({ length: threshold }, (_, i) => <span key={i} className={i < count ? 'on' : ''} />)}
      </div>
    </div>
  );
}

function ReportsPanel({ incident, mode }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.communityIncidentReports(incident.id).then(setData).catch((e) => setErr(e.message));
  }, [incident.id, incident.report_count, incident.status]);
  if (err) return <p className="al-err">{err}</p>;
  if (!data) return <p className="al-note"><Loader2 size={14} className="crop-spin" /> Loading reports…</p>;
  if (mode === 'evidence') {
    const img = data.reports.find((r) => r.image_url)?.image_url;
    return (
      <div className="cs-evidence" data-testid="cs-evidence">
        {img && <img src={img} alt="Rice Blast — Demo Sample (illustration)" />}
        <div className="stack" style={{ gap: 6 }}>
          <strong>Evidence summary</strong>
          <span className="muted">{data.reports.length} independent farmer accounts · same district, crop and suspected disease.</span>
          <span className="muted">Image source: bundled demonstration sample (illustration). The result shown to farmers is a predefined
            fixture — not an AI diagnosis and without a confidence score.</span>
          <span className="muted">Field verification by an agricultural officer is required before any real outbreak can be declared.</span>
        </div>
      </div>
    );
  }
  return (
    <div className="table-wrap">
      <table className="table cs-reports" data-testid="cs-reports">
        <thead><tr><th>Reporter</th><th>Crop</th><th>District</th><th>Suspected disease</th><th>Submitted (IST)</th><th>Sample</th><th>Verification</th></tr></thead>
        <tbody>
          {data.reports.map((r) => (
            <tr key={r.id}>
              <td><span className="cell-main">{r.reporter}</span></td>
              <td>{r.crop_label}</td>
              <td>{r.district}</td>
              <td>{r.disease_label}</td>
              <td style={{ whiteSpace: 'nowrap' }}>{formatIST(r.submitted_at)}</td>
              <td>{r.image_url ? <img className="cs-thumb" src={r.image_url} alt="Demo sample" /> : '—'}</td>
              <td><span className={`badge ${r.verification_status === 'verified' ? 'badge-danger' : r.verification_status === 'dismissed' ? '' : 'badge-warning'}`}>
                {r.verification_status === 'verified' ? 'Verified (demo)' : r.verification_status === 'dismissed' ? 'Dismissed' : 'Pending review'}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Timeline({ incident }) {
  const [reports, setReports] = useState([]);
  useEffect(() => {
    api.communityIncidentReports(incident.id).then((d) => setReports(d.reports)).catch(() => {});
  }, [incident.id, incident.report_count]);
  return (
    <ol className="cs-timeline" aria-label="Observation timeline" data-testid="cs-timeline">
      {reports.map((r, i) => (
        <li key={r.id} className={i === reports.length - 1 && reports.length >= incident.threshold ? 'latest' : ''}>
          <span className="cs-dot">{i + 1}</span>
          <div><strong>{r.reporter}</strong> <span className="muted">· {r.disease_label} · {r.crop_label} · {formatIST(r.submitted_at)}</span></div>
        </li>
      ))}
    </ol>
  );
}

function IncidentCard({ incident, onAction, onPrepareBroadcast, flash }) {
  const [panel, setPanel] = useState(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const info = statusInfo(incident.status);
  const act = async (action) => {
    setBusy(action); setErr('');
    try { await onAction(incident.id, action); } catch (e) { setErr(e.message); }
    setBusy('');
  };
  const open = ['review_required', 'further_review', 'verified', 'advisory_published'].includes(incident.status);
  const adv = incident.advisory;
  return (
    <article className={`cs-incident tone-${info.tone} ${flash ? 'cs-flash' : ''}`} data-testid="cs-incident" data-status={incident.status}>
      <header className="cs-incident-head">
        <div className="cs-incident-title">
          <AlertOctagon size={22} />
          <div>
            <div className="cs-kicker">Potential disease outbreak · Demonstration scenario</div>
            <h4>{incident.disease_label} — {incident.crop_label}, {incident.district}</h4>
          </div>
        </div>
        <span className={`cs-status tone-${info.tone}`} data-testid="cs-incident-status">{incident.status === 'review_required' ? 'Awaiting Officer Verification' : info.label}</span>
      </header>
      <dl className="cs-facts">
        <div><dt>District</dt><dd>{incident.district}</dd></div>
        <div><dt>Crop</dt><dd>{incident.crop_label}</dd></div>
        <div><dt>Suspected disease</dt><dd>{incident.disease_label}</dd></div>
        <div><dt>Independent reports</dt><dd data-testid="cs-incident-count">{incident.report_count}</dd></div>
        <div><dt>Source</dt><dd>{incident.source}</dd></div>
        <div><dt>Raised</dt><dd>{formatIST(incident.created_at)}</dd></div>
      </dl>

      <div className="cs-actions">
        <button type="button" className={`btn btn-secondary btn-sm ${panel === 'reports' ? 'active' : ''}`} onClick={() => setPanel(panel === 'reports' ? null : 'reports')} data-testid="cs-view-reports"><ClipboardList size={14} /> View Reports</button>
        <button type="button" className={`btn btn-secondary btn-sm ${panel === 'evidence' ? 'active' : ''}`} onClick={() => setPanel(panel === 'evidence' ? null : 'evidence')}><FileSearch size={14} /> Review Evidence</button>
        {['review_required', 'further_review'].includes(incident.status) && (
          <button type="button" className="btn btn-primary btn-sm" disabled={Boolean(busy)} onClick={() => act('verify')} data-testid="cs-verify">
            {busy === 'verify' ? <Loader2 size={14} className="crop-spin" /> : <ShieldCheck size={14} />} Verify Demo Incident</button>
        )}
        {['review_required', 'verified'].includes(incident.status) && (
          <button type="button" className="btn btn-outline btn-sm" disabled={Boolean(busy)} onClick={() => act('further_review')}><Search size={14} /> Request Further Review</button>
        )}
        <button type="button" className="btn btn-accent btn-sm" disabled={incident.status !== 'verified'} onClick={() => onPrepareBroadcast(incident)}
                title={incident.status === 'verified' ? '' : 'Verify the incident first'} data-testid="cs-prepare">
          <Megaphone size={14} /> Prepare Broadcast</button>
        {['review_required', 'further_review', 'verified'].includes(incident.status) && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={Boolean(busy)} onClick={() => act('dismiss')}><XCircle size={14} /> Dismiss Incident</button>
        )}
        {incident.status === 'advisory_published' && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={Boolean(busy)} onClick={() => act('resolve')}><Archive size={14} /> Mark resolved</button>
        )}
      </div>
      {err && <p className="al-err" role="alert">{err}</p>}
      {!open && <p className="al-note">This incident is closed ({info.label.toLowerCase()}).</p>}

      {adv && (
        <div className="cs-adv" data-testid="cs-advisory">
          <div className="cs-adv-head"><BellRing size={16} /> <strong>{adv.title}</strong> <span className="muted">· alert #{adv.alert_id} · {adv.status === 'published' ? 'live' : adv.status}</span></div>
          <div className="cs-adv-stats">
            <div><span className="stat-value tnum" data-testid="cs-adv-eligible">{adv.eligible_farmers}</span><span className="stat-label">Eligible farmers</span></div>
            <div><span className="stat-value tnum" data-testid="cs-adv-viewed">{adv.viewed}</span><span className="stat-label">Read</span></div>
            <div><span className="stat-value tnum" data-testid="cs-adv-acks">{adv.acknowledged}</span><span className="stat-label">Acknowledgements</span></div>
            <div><span className="stat-value tnum" data-testid="cs-adv-help">{adv.assistance_requests}</span><span className="stat-label">Assistance requests</span></div>
          </div>
        </div>
      )}

      {panel && <ReportsPanel incident={incident} mode={panel} />}
      <details className="cs-timeline-wrap" open>
        <summary><Activity size={14} /> Timeline of submitted observations</summary>
        <Timeline incident={incident} />
      </details>
    </article>
  );
}

/** Officer dashboard section: community reports grouped by district/crop/disease, incidents and review. */
export default function CommunitySurveillance({ onPrepareBroadcast, canReset }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState(null);
  const [flashKeys, setFlashKeys] = useState({});
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const prev = useRef(null);

  const apply = useCallback((d) => {
    const before = prev.current;
    if (before) {
      const flashes = {};
      d.groups.forEach((g) => {
        const old = before.groups.find((x) => x.key === g.key);
        if (old && g.independent_reports > old.independent_reports) flashes[g.key] = true;
      });
      const knownIds = new Set(before.incidents.map((i) => i.id));
      const fresh = d.incidents.find((i) => !knownIds.has(i.id));
      if (fresh) {
        flashes[`incident-${fresh.id}`] = true;
        setToast(fresh);
      }
      if (Object.keys(flashes).length) {
        setFlashKeys(flashes);
        setTimeout(() => setFlashKeys({}), 2600);
      }
    }
    prev.current = d;
    setData(d);
  }, []);

  const load = useCallback(() => api.communitySummary().then((d) => { setErr(''); apply(d); })
    .catch((e) => setErr(e.message)), [apply]);
  useEffect(() => {
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const onAction = async (id, action) => { await api.communityIncidentAction(id, action); await load(); };
  const reset = async () => {
    setResetBusy(true);
    try {
      const r = await api.communityResetDemo();
      prev.current = null;
      setToast(null);
      apply(r.summary);
      setNotice(`Demo scenario reset: ${r.removed_reports} report(s), ${r.removed_incidents} incident(s) and ${r.removed_alerts} test advisory(ies) removed; the four initial observations were restored.`);
    } catch (e) { setErr(e.message); }
    setResetBusy(false);
    setConfirmReset(false);
  };

  if (!data) {
    return (
      <section className="card community-surveillance"><div className="card-body">
        {err ? <p className="al-err">{err}</p> : <p className="al-note"><Loader2 size={14} className="crop-spin" /> Loading community surveillance…</p>}
      </div></section>
    );
  }
  const C = data.cards;
  const cards = [
    ['Total community reports', C.total_reports, Users, ''], ['Potential incidents', C.potential_incidents, AlertOctagon, 'orange'],
    ['Pending officer reviews', C.pending_reviews, Eye, C.pending_reviews ? 'orange' : 'neutral'], ['Verified incidents', C.verified, ShieldCheck, 'danger'],
    ['Published advisories', C.published_advisories, Megaphone, 'water'], ['Resolved incidents', C.resolved, CheckCircle2, 'neutral'],
  ];

  return (
    <section className="card community-surveillance" aria-labelledby="cs-title" data-testid="community-surveillance">
      <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h3 id="cs-title"><Activity size={18} /> Community Disease Surveillance</h3>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {data.demo_mode && <span className="badge badge-warning"><FlaskConical size={12} /> Demonstration scenario · test data</span>}
          {data.demo_mode && canReset && !confirmReset && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmReset(true)} data-testid="cs-reset"><RotateCcw size={14} /> Reset Demo Scenario</button>
          )}
          {confirmReset && (
            <span className="cs-confirm" role="group" aria-label="Confirm reset">
              <span className="muted">Remove demo reports, incidents and test advisories?</span>
              <button type="button" className="btn btn-danger btn-sm" disabled={resetBusy} onClick={reset} data-testid="cs-reset-confirm">
                {resetBusy ? <Loader2 size={14} className="crop-spin" /> : <RotateCcw size={14} />} Confirm reset</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(false)}>Cancel</button>
            </span>
          )}
        </div>
      </div>
      <div className="card-body stack">
        {toast && (
          <div className="callout cs-toast" role="alert" data-testid="cs-toast">
            <BellRing size={18} />
            <div><strong>New potential incident for officer review.</strong> {toast.report_count} independent farmers reported {toast.disease_label} in {toast.crop_label}, {toast.district}.</div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setToast(null)}>Dismiss</button>
          </div>
        )}
        {notice && <div className="callout bc-callout-ok" role="status" data-testid="cs-notice"><CheckCircle2 size={16} /><div>{notice}</div></div>}
        {err && <p className="al-err" role="alert">{err}</p>}

        <div className="cs-cards">
          {cards.map(([label, value, Icon, tile]) => (
            <div key={label} className="cs-card">
              <div className="row-between"><span className="stat-label">{label}</span><div className={`icon-tile sm ${tile}`}><Icon size={15} /></div></div>
              <div className="stat-value tnum" data-testid={`cs-card-${label}`}>{value}</div>
            </div>
          ))}
        </div>

        {data.groups.length === 0 && <p className="empty">No community reports in your jurisdiction yet.</p>}
        {data.groups.map((g) => {
          const info = statusInfo(g.status, g.independent_reports, g.threshold);
          return (
            <div key={g.key} className={`cs-group tone-${info.tone} ${flashKeys[g.key] ? 'cs-flash' : ''}`} data-testid="cs-group" data-status={g.status}>
              <div className="cs-group-main">
                <div className="cs-group-what">
                  <strong>{g.disease_label}</strong>
                  <span className="muted">{g.crop_label} · {g.district}, {g.state}{g.is_demo ? ' · demo data' : ''}</span>
                </div>
                <div className="cs-group-count">
                  <span className="cs-count tnum" data-testid="cs-count">{g.independent_reports}/{g.threshold}</span>
                  <span className="stat-label">independent test reports</span>
                </div>
                <span className={`cs-status tone-${info.tone}`} data-testid="cs-group-status">{info.label}</span>
              </div>
              <Progress count={g.independent_reports} threshold={g.threshold} tone={info.tone} />
              <p className="cs-threshold-note">Demo threshold: {g.threshold} independent farmer reports — {data.threshold_note.toLowerCase()}</p>
            </div>
          );
        })}

        {data.incidents.map((i) => (
          <IncidentCard key={i.id} incident={i} onAction={onAction} onPrepareBroadcast={onPrepareBroadcast} flash={flashKeys[`incident-${i.id}`]} />
        ))}
      </div>
    </section>
  );
}
