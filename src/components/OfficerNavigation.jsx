import React, { useState } from 'react';
import {
  LayoutDashboard, PlusCircle, Radio, CalendarClock, Archive, FileEdit, BarChart3, ShieldCheck, LayoutGrid, Megaphone,
} from 'lucide-react';

/** Officer portal sections. Broadcast ids double as BroadcastCenter tab ids. */
export const OFFICER_NAV = {
  command: [
    { id: 'overview', label: 'Regional Overview', short: 'Overview', icon: LayoutDashboard },
  ],
  broadcast: [
    { id: 'create', label: 'Create Alert', short: 'Create', icon: PlusCircle },
    { id: 'active', label: 'Active Alerts', short: 'Active', icon: Radio },
    { id: 'scheduled', label: 'Scheduled Alerts', short: 'Scheduled', icon: CalendarClock },
    { id: 'drafts', label: 'Drafts', short: 'Drafts', icon: FileEdit },
    { id: 'history', label: 'Broadcast History', short: 'History', icon: Archive },
  ],
  insights: [
    { id: 'analytics', label: 'Analytics & Responses', short: 'Analytics', icon: BarChart3 },
  ],
};

const ALL = [...OFFICER_NAV.command, ...OFFICER_NAV.broadcast, ...OFFICER_NAV.insights];
export const findOfficerNavItem = (id) => ALL.find((i) => i.id === id);

function NavButton({ item, active, onSelect }) {
  const Icon = item.icon;
  return (
    <button className={`nav-item ${active ? 'active' : ''}`} onClick={() => onSelect(item.id)} aria-current={active ? 'page' : undefined}>
      <Icon size={18} strokeWidth={active ? 2.2 : 1.9} />
      <span>{item.label}</span>
    </button>
  );
}

/** Desktop sidebar for the Extension Officer portal (same look as the farmer sidebar). */
export default function OfficerNavigation({ activeView, setActiveView }) {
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
        <div className="nav-label">Command centre</div>
        {OFFICER_NAV.command.map((item) => <NavButton key={item.id} item={item} active={activeView === item.id} onSelect={setActiveView} />)}
      </nav>
      <nav className="nav-group">
        <div className="nav-label">Broadcast alerts</div>
        {OFFICER_NAV.broadcast.map((item) => <NavButton key={item.id} item={item} active={activeView === item.id} onSelect={setActiveView} />)}
      </nav>
      <nav className="nav-group">
        <div className="nav-label">Insights</div>
        {OFFICER_NAV.insights.map((item) => <NavButton key={item.id} item={item} active={activeView === item.id} onSelect={setActiveView} />)}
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

/** Mobile bottom bar + "More" sheet for officers. */
export function OfficerMobileNav({ activeView, setActiveView }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const pinnedIds = ['overview', 'create', 'active', 'analytics'];
  const pinned = pinnedIds.map(findOfficerNavItem);
  const go = (id) => { setActiveView(id); setSheetOpen(false); };

  return (
    <>
      <nav className="bottom-nav" aria-label="Officer portal">
        {pinned.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} className={activeView === item.id ? 'active' : ''} onClick={() => go(item.id)}>
              <Icon size={21} />
              {item.short}
            </button>
          );
        })}
        <button className={!pinnedIds.includes(activeView) ? 'active' : ''} onClick={() => setSheetOpen(true)}>
          <LayoutGrid size={21} />
          More
        </button>
      </nav>
      {sheetOpen && (
        <>
          <div className="sheet-backdrop" onClick={() => setSheetOpen(false)} />
          <div className="sheet" role="dialog" aria-label="All sections">
            <div className="sheet-grip" />
            <div className="sheet-grid">
              {ALL.map((item) => {
                const Icon = item.icon;
                return (
                  <button key={item.id} className={`sheet-item ${activeView === item.id ? 'active' : ''}`} onClick={() => go(item.id)}>
                    <Icon size={22} />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </>
  );
}
