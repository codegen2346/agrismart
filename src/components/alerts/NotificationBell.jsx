import React, { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { useFarmerAlerts } from '../../hooks/useFarmerAlerts';
import { getAlertT, SEVERITY_BADGE } from '../../utils/alertStrings';
import { formatIST } from '../../utils/alertTime';
import './alerts.css';

export default function NotificationBell({ lang, onOpenInbox }) {
  const { enabled, items, counts, status } = useFarmerAlerts();
  const at = getAlertT(lang);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  if (!enabled) return null;
  const n = counts.unread;
  const label = `${at.bell}: ${n} ${n === 1 ? at.unreadOne : at.unreadMany}`;
  const go = (id) => { setOpen(false); onOpenInbox(id); };

  return (
    <div className="al-bell-wrap" ref={ref}>
      <button type="button" className="btn btn-secondary al-bell" aria-label={label} aria-haspopup="true" aria-expanded={open}
              onClick={() => setOpen((o) => !o)} data-testid="notification-bell" data-status={status}>
        <Bell size={18} />
        {n > 0 && <span className="al-badge-count" data-testid="unread-badge">{n > 99 ? '99+' : n}</span>}
      </button>
      {open && (
        <div className="al-dropdown glass-panel" role="dialog" aria-label={at.recent}>
          <div className="al-dropdown-head">
            <strong>{at.recent}</strong>
            <span className={`al-conn ${status}`}>{status === 'live' ? at.live : status === 'offline' ? at.offline : at.polling}</span>
          </div>
          {items.length === 0 ? <p className="al-empty">{at.none}</p> : (
            <ul className="al-dd-list">
              {items.slice(0, 5).map((a) => (
                <li key={a.id}>
                  <button type="button" className={`al-dd-item ${a.read_at ? '' : 'unread'}`} onClick={() => go(a.id)}>
                    <span className={`badge ${SEVERITY_BADGE[a.severity]}`}>{at.severity[a.severity]}</span>
                    <span className="al-dd-title">{a.content.title}</span>
                    <span className="al-dd-time">{formatIST(a.published_at, lang)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="btn btn-primary al-touch al-full" onClick={() => go(null)}>{at.openInbox}</button>
        </div>
      )}
    </div>
  );
}
