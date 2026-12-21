import React, { useState } from 'react';
import {
  LayoutDashboard,
  Sprout,
  ScanLine,
  CloudSun,
  Droplets,
  FlaskConical,
  TrendingUp,
  Landmark,
  Settings,
  BarChart3,
  Layers,
  Cpu,
  LayoutGrid,
  Phone,
  Bell
} from 'lucide-react';
import { TRANSLATIONS } from '../utils/translations';

// English labels follow the product IA; other languages use existing translations.
export function getNavItems(currentLang) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const isEn = currentLang === 'en';
  const tr = (key, en) => (isEn ? en : (t.tabs && t.tabs[key]) || en);

  return {
    primary: [
      { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
      { id: 'cropRec', label: tr('cropRec', 'Crop Recommendation'), short: 'Crops', icon: Sprout },
      { id: 'disease', label: tr('disease', 'Disease Detection'), short: 'Scan', icon: ScanLine, tag: 'AI' },
      { id: 'weather', label: tr('weather', 'Weather & Alerts'), short: 'Weather', icon: CloudSun },
      { id: 'irrigation', label: tr('irrigation', 'Irrigation Advisor'), short: 'Water', icon: Droplets },
      { id: 'fertilizer', label: tr('fertilizer', 'Fertilizer & Pest Guide'), short: 'Fertilizer', icon: FlaskConical },
      { id: 'market', label: tr('market', 'Market Prices'), short: 'Market', icon: TrendingUp },
      { id: 'schemes', label: tr('schemes', 'Government Schemes'), short: 'Schemes', icon: Landmark }
    ],
    tools: [
      { id: 'harvest', label: 'Harvest Tracker', short: 'Harvest', icon: BarChart3 },
      { id: 'ndvi', label: 'Satellite NDVI', short: 'NDVI', icon: Layers },
      { id: 'iot', label: tr('iot', 'IoT Sensors'), short: 'Sensors', icon: Cpu, tag: 'Live' }
    ],
    alerts: { id: 'alerts', label: 'Officer Alerts', short: 'Alerts', icon: Bell },
    settings: { id: 'settings', label: 'Settings', short: 'Settings', icon: Settings }
  };
}

export function findNavItem(id, currentLang) {
  const { primary, tools, alerts, settings } = getNavItems(currentLang);
  return [...primary, ...tools, alerts, settings].find((i) => i.id === id);
}

function NavButton({ item, active, onSelect }) {
  const Icon = item.icon;
  return (
    <button
      className={`nav-item ${active ? 'active' : ''}`}
      onClick={() => onSelect(item.id)}
      aria-current={active ? 'page' : undefined}
    >
      <Icon size={18} strokeWidth={active ? 2.2 : 1.9} />
      <span>{item.label}</span>
      {item.tag && <span className="nav-tag">{item.tag}</span>}
    </button>
  );
}

/** Desktop sidebar */
export default function Navigation({ activeTab, setActiveTab, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const { primary, tools, alerts, settings } = getNavItems(currentLang);

  return (
    <aside className="sidebar" aria-label="Primary">
      <div className="brand">
        <div className="brand-mark">
          <Sprout size={20} strokeWidth={2.2} />
        </div>
        <div>
          <div className="brand-name">{t.appName}</div>
          <div className="brand-sub">Crop advisory platform</div>
        </div>
      </div>

      <nav className="nav-group">
        <div className="nav-label">Advisory</div>
        {primary.map((item) => (
          <NavButton key={item.id} item={item} active={activeTab === item.id} onSelect={setActiveTab} />
        ))}
      </nav>

      <nav className="nav-group">
        <div className="nav-label">Farm tools</div>
        {tools.map((item) => (
          <NavButton key={item.id} item={item} active={activeTab === item.id} onSelect={setActiveTab} />
        ))}
      </nav>

      <nav className="nav-group">
        <div className="nav-label">Account</div>
        <NavButton item={alerts} active={activeTab === alerts.id} onSelect={setActiveTab} />
        <NavButton item={settings} active={activeTab === settings.id} onSelect={setActiveTab} />
      </nav>

      <div className="sidebar-foot">
        <div className="helpline">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Phone size={13} /> Kisan Call Centre
          </span>
          <strong>1800-180-1551</strong>
          Toll-free · 6 AM to 10 PM
        </div>
      </div>
    </aside>
  );
}

/** Mobile bottom bar + "More" sheet */
export function MobileNav({ activeTab, setActiveTab, currentLang }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const { primary, tools, alerts, settings } = getNavItems(currentLang);

  const pinnedIds = ['dashboard', 'cropRec', 'disease', 'market'];
  const pinned = pinnedIds.map((id) => primary.find((p) => p.id === id));
  const all = [...primary, ...tools, alerts, settings];
  const moreActive = !pinnedIds.includes(activeTab);

  const go = (id) => {
    setActiveTab(id);
    setSheetOpen(false);
  };

  return (
    <>
      <nav className="bottom-nav" aria-label="Primary">
        {pinned.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} className={activeTab === item.id ? 'active' : ''} onClick={() => go(item.id)}>
              <Icon size={21} />
              {item.short}
            </button>
          );
        })}
        <button className={moreActive ? 'active' : ''} onClick={() => setSheetOpen(true)}>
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
              {all.map((item) => {
                const Icon = item.icon;
                return (
                  <button key={item.id} className={`sheet-item ${activeTab === item.id ? 'active' : ''}`} onClick={() => go(item.id)}>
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
