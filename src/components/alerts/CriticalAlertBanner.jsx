import React, { useEffect } from 'react';
import { AlertOctagon, Bell, X } from 'lucide-react';
import { useFarmerAlerts } from '../../hooks/useFarmerAlerts';
import { getAlertT } from '../../utils/alertStrings';
import './alerts.css';

/**
 * Prominent but non-modal: critical alerts stay visible until acknowledged or
 * expired; acknowledged ones stop interrupting (they remain in the inbox).
 * No audio plays automatically.
 */
export default function CriticalAlertBanner({ lang, onOpen }) {
  const { enabled, items, toast, clearToast } = useFarmerAlerts();
  const at = getAlertT(lang);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(clearToast, 10000);
    return () => clearTimeout(t);
  }, [toast, clearToast]);
  if (!enabled) return null;
  const critical = items.filter((a) => a.severity === 'critical' && !a.acknowledged_at);

  return (
    <>
      {critical.length > 0 && (
        <section className="al-critical" role="region" aria-label={at.criticalBanner} data-testid="critical-banner">
          <AlertOctagon size={22} aria-hidden="true" />
          <div className="al-critical-body">
            <strong>{at.criticalBanner}: {critical[0].content.title}</strong>
            {critical.length > 1 && <span> (+{critical.length - 1})</span>}
            <p>{critical[0].content.recommended_action}</p>
          </div>
          <button type="button" className="btn btn-secondary al-touch" onClick={() => onOpen(critical[0].id)}>{at.viewAlert}</button>
        </section>
      )}
      {toast && (
        <div className="al-toast glass-panel" role="status" aria-live="polite" data-testid="new-alert-toast">
          <Bell size={18} aria-hidden="true" />
          <div><strong>{at.newAlert}</strong><div>{toast.content.title}</div></div>
          <button type="button" className="btn btn-primary al-touch" onClick={() => { clearToast(); onOpen(toast.id); }}>{at.viewAlert}</button>
          <button type="button" className="al-icon-btn" aria-label="Close" onClick={clearToast}><X size={16} /></button>
        </div>
      )}
    </>
  );
}
