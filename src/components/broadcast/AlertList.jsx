import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Ban, Copy, Edit3, History, Loader2, PencilLine, RefreshCw, TimerReset, Undo2 } from 'lucide-react';
import * as api from '../../services/alertsApi';
import { formatIST, istInputToISO, toISTInput } from '../../utils/alertTime';
import { getAlertT, SEVERITY_BADGE } from '../../utils/alertStrings';

const at = getAlertT('en');
const EMPTY = {
  active: 'No active alerts. Published alerts appear here until they expire or are revoked.',
  scheduled: 'No scheduled alerts.', drafts: 'No drafts.', history: 'No alerts have been published yet.',
};

/** Inline (non-modal) action panel: reason / new expiry entry. */
function ActionPanel({ kind, alert, onDone, onClose }) {
  const [reason, setReason] = useState('');
  const [expiry, setExpiry] = useState(toISTInput(new Date(new Date(alert.expires_at).getTime() + 86400e3)));
  const [state, setState] = useState({ busy: false, err: '' });
  const titles = { revoke: 'Revoke this alert', cancel: 'Cancel this scheduled alert', extend: 'Extend validity' };
  const submit = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 5) { setState({ busy: false, err: 'Give a reason (at least 5 characters). It is kept in the audit log.' }); return; }
    setState({ busy: true, err: '' });
    try {
      if (kind === 'revoke') await api.revokeAlert(alert.id, reason.trim());
      if (kind === 'cancel') await api.cancelAlert(alert.id, reason.trim());
      if (kind === 'extend') await api.extendAlert(alert.id, istInputToISO(expiry), reason.trim());
      onDone(kind === 'revoke' ? 'Alert revoked. It has been removed from farmers\' active feeds and a withdrawal notice is shown.' :
        kind === 'cancel' ? 'Scheduled alert cancelled.' : 'Validity extended (recorded in the audit log).');
    } catch (err) { setState({ busy: false, err: err.message }); }
  };
  return (
    <form className="bc-inline" onSubmit={submit} aria-label={titles[kind]}>
      <strong>{titles[kind]}</strong>
      {kind === 'extend' && (
        <label className="bc-label">New expiry (IST)<input className="form-control" type="datetime-local" value={expiry} onChange={(e) => setExpiry(e.target.value)} /></label>
      )}
      <label className="bc-label">Reason<input className="form-control" value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} /></label>
      {state.err && <p className="bc-err" role="alert">{state.err}</p>}
      <div className="bc-actions">
        <button type="submit" className={`btn ${kind === 'revoke' ? 'btn-danger' : 'btn-primary'} al-touch`} disabled={state.busy}>{state.busy ? <Loader2 size={16} className="crop-spin" /> : null} Confirm</button>
        <button type="button" className="btn btn-outline al-touch" onClick={onClose}>Close</button>
      </div>
    </form>
  );
}

function AuditTrail({ id }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { api.officerAlert(id).then((r) => setRows(r.history)).catch(() => setRows([])); }, [id]);
  if (!rows) return <p className="al-note">Loading history…</p>;
  return (
    <ol className="bc-audit">
      {rows.map((h, i) => (
        <li key={i}><strong>{h.action}</strong> · {formatIST(h.timestamp)} · {h.actor}
          {h.previous_status && ` · ${h.previous_status} → ${h.new_status}`}{h.reason && ` · “${h.reason}”`}</li>
      ))}
    </ol>
  );
}

export default function AlertList({ scope, onEdit, onCorrect, onAnalytics, onChanged, refreshKey }) {
  const [data, setData] = useState({ items: [], total: 0 });
  const [state, setState] = useState({ loading: true, err: '' });
  const [panel, setPanel] = useState(null);   // {id, kind}
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setState({ loading: true, err: '' });
    try { setData(await api.officerAlerts(scope)); setState({ loading: false, err: '' }); }
    catch (e) { setState({ loading: false, err: e.message }); }
  }, [scope]);
  useEffect(() => { load(); }, [load, refreshKey]);

  const done = (text) => { setPanel(null); setNotice(text); load(); onChanged?.(); };
  const dup = async (a) => {
    try { const r = await api.duplicateAlert(a.id); setNotice(`Copied as draft #${r.alert.id}.`); onChanged?.(); }
    catch (e) { setNotice(e.message); }
  };

  return (
    <div className="bc-list">
      <div className="bc-row bc-list-head">
        <span className="al-note">{data.total} alert{data.total === 1 ? '' : 's'}</span>
        <button type="button" className="btn btn-outline al-touch" onClick={load}><RefreshCw size={14} /> Refresh</button>
      </div>
      {notice && <p className="al-ok" role="status">{notice}</p>}
      {state.err && <p className="bc-err" role="alert">{state.err}</p>}
      {state.loading && !data.items.length && <p className="al-note">Loading…</p>}
      {!state.loading && !state.err && !data.items.length && <p className="al-empty glass-card">{EMPTY[scope]}</p>}
      {data.items.map((a) => (
        <article key={a.id} className={`glass-card bc-item sev-${a.severity}`} data-testid={`officer-alert-${a.id}`}>
          <div className="al-badges">
            <span className={`badge ${SEVERITY_BADGE[a.severity]}`}>{at.severity[a.severity]}</span>
            <span className="badge badge-info">{at.categories[a.category]}</span>
            <span className="badge">{a.status}</span>
            {a.is_test && <span className="badge badge-warning">TEST</span>}
            {a.origin === 'weather_assisted' && <span className="badge badge-info">Forecast-based</span>}
            {a.version > 1 && <span className="badge">v{a.version}</span>}
          </div>
          <h4 className="al-title">#{a.id} · {a.title}</h4>
          <p className="al-note">{a.target_summary}{a.targeting.crops?.length ? ` · crops: ${a.targeting.crops.join(', ')}` : ''}</p>
          <dl className="al-meta">
            {a.published_at && <div><dt>Published</dt><dd>{formatIST(a.published_at)}</dd></div>}
            {a.scheduled_at && a.status === 'scheduled' && <div><dt>Scheduled</dt><dd>{formatIST(a.scheduled_at)}</dd></div>}
            <div><dt>Expires</dt><dd>{formatIST(a.expires_at)}</dd></div>
            {a.revoked_at && <div><dt>Revoked</dt><dd>{formatIST(a.revoked_at)} — {a.revoke_reason}</dd></div>}
            {a.published_at && (
              <div><dt>Inbox / delivered / viewed / acknowledged</dt>
                <dd data-testid={`counts-${a.id}`}>{a.counts.recipients} / {a.counts.delivered} / {a.counts.viewed} / {a.counts.acknowledged}</dd></div>
            )}
          </dl>
          <div className="al-actions">
            {a.status === 'draft' && <button type="button" className="btn btn-primary al-touch" onClick={() => onEdit(a)}><Edit3 size={15} /> Edit / publish</button>}
            {a.status === 'published' && <button type="button" className="btn btn-danger al-touch" onClick={() => setPanel({ id: a.id, kind: 'revoke' })}><Undo2 size={15} /> Revoke</button>}
            {a.status === 'published' && <button type="button" className="btn btn-outline al-touch" onClick={() => onCorrect(a)}><PencilLine size={15} /> Issue correction</button>}
            {a.status === 'published' && <button type="button" className="btn btn-outline al-touch" onClick={() => setPanel({ id: a.id, kind: 'extend' })}><TimerReset size={15} /> Extend</button>}
            {a.status === 'scheduled' && <button type="button" className="btn btn-danger al-touch" onClick={() => setPanel({ id: a.id, kind: 'cancel' })}><Ban size={15} /> Cancel</button>}
            {a.published_at && <button type="button" className="btn btn-secondary al-touch" onClick={() => onAnalytics(a.id)}><BarChart3 size={15} /> Analytics</button>}
            <button type="button" className="btn btn-outline al-touch" onClick={() => dup(a)}><Copy size={15} /> Duplicate as draft</button>
            <button type="button" className="btn btn-outline al-touch" aria-expanded={panel?.id === a.id && panel.kind === 'audit'}
                    onClick={() => setPanel(panel?.id === a.id && panel.kind === 'audit' ? null : { id: a.id, kind: 'audit' })}><History size={15} /> History</button>
          </div>
          {panel?.id === a.id && panel.kind === 'audit' && <AuditTrail id={a.id} />}
          {panel?.id === a.id && panel.kind !== 'audit' && <ActionPanel kind={panel.kind} alert={a} onDone={done} onClose={() => setPanel(null)} />}
        </article>
      ))}
    </div>
  );
}
