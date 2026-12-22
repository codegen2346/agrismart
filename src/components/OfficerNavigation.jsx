import React from 'react';
import { LayoutDashboard, PlusCircle, Inbox, MessageSquareReply, ShieldCheck, Megaphone } from 'lucide-react';

/** The four officer sections. Broadcast ids are BroadcastCenter page ids. */
export const OFFICER_NAV = [
  { id: 'overview', label: 'Overview', short: 'Overview', icon: LayoutDashboard },
  { id: 'create', label: 'New alert', short: 'New alert', icon: PlusCircle },
  { id: 'alerts', label: 'Alerts', short: 'Alerts', icon: Inbox },
  { id: 'responses', label: 'Responses', short: 'Responses', icon: MessageSquareReply },
];

/** Older view ids still resolve to the section that now contains them. */
const ALIAS = { active: 'alerts', scheduled: 'alerts', drafts: 'alerts', history: 'alerts', analytics: 'responses' };
const sectionOf = (id) => ALIAS[id] || id;
export const findOfficerNavItem = (id) => OFFICER_NAV.find((i) => i.id === sectionOf(id));

/** Desktop sidebar for the Extension Officer portal (same look as the farmer sidebar). */
export default function OfficerNavigation({ activeView, setActiveView, badges = {} }) {
  const current = sectionOf(activeView);
  return (
    <aside className="sidebar" aria-label="Officer portal">
      <div className="brand">
        <div className="brand-mark"><ShieldCheck size={20} strokeWidth={2.2} /></div>
        <div>
          <div className="brand-name">AgriSmart</div>
          <div className="brand-sub">Extension officer portal</div>
        </div>
      </div>

      <nav className="nav-group">
        {OFFICER_NAV.map((item) => {
          const Icon = item.icon;
          const active = current === item.id;
          return (
            <button key={item.id} className={`nav-item ${active ? 'active' : ''}`} onClick={() => setActiveView(item.id)} aria-current={active ? 'page' : undefined}>
              <Icon size={18} strokeWidth={active ? 2.2 : 1.9} />
              <span>{item.label}</span>
              {badges[item.id] ? <span className="nav-badge" data-testid={`nav-badge-${item.id}`} aria-label={`${badges[item.id]} pending review`}>{badges[item.id]}</span> : null}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-foot">
        <div className="helpline">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Megaphone size={13} /> Delivery channel</span>
          <strong>AgriSmart in-app inbox</strong>
          No SMS, WhatsApp, e-mail or push
        </div>
      </div>
    </aside>
  );
}

/** Mobile bottom bar for officers: all four sections fit, so there is no "More" sheet. */
export function OfficerMobileNav({ activeView, setActiveView, badges = {} }) {
  const current = sectionOf(activeView);
  return (
    <nav className="bottom-nav" aria-label="Officer portal">
      {OFFICER_NAV.map((item) => {
        const Icon = item.icon;
        return (
          <button key={item.id} className={current === item.id ? 'active' : ''} onClick={() => setActiveView(item.id)}>
            <span className="bn-icon"><Icon size={21} />{badges[item.id] ? <span className="nav-badge dot">{badges[item.id]}</span> : null}</span>
            {item.short}
          </button>
        );
      })}
    </nav>
  );
}
