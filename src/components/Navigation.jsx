import React from 'react';
import { 
  Compass, 
  Scan, 
  CloudSun, 
  Droplets, 
  FlaskConical, 
  TrendingUp, 
  Landmark, 
  Cpu,
  ShieldCheck,
  BarChart3,
  Layers
} from 'lucide-react';
import { TRANSLATIONS } from '../utils/translations';
import { useAuth } from '../context/AuthContext';

export default function Navigation({ activeTab, setActiveTab, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const { currentUser } = useAuth();

  const NAV_ITEMS = [
    { id: 'cropRec', label: t.tabs.cropRec, icon: Compass, badge: 'Popular' },
    { id: 'disease', label: t.tabs.disease, icon: Scan, badge: 'AI Vision' },
    { id: 'weather', label: t.tabs.weather, icon: CloudSun },
    { id: 'irrigation', label: t.tabs.irrigation, icon: Droplets },
    { id: 'fertilizer', label: t.tabs.fertilizer, icon: FlaskConical },
    { id: 'market', label: t.tabs.market, icon: TrendingUp, badge: 'Live' },
    { id: 'harvest', label: 'Harvest Tracker', icon: BarChart3 },
    { id: 'ndvi', label: 'Satellite NDVI', icon: Layers, badge: 'Space AI' },
    { id: 'schemes', label: t.tabs.schemes, icon: Landmark },
    { id: 'iot', label: t.tabs.iot, icon: Cpu, badge: 'Live' }
  ];

  // Strictly enforce: Only show Admin Command Center if logged in as an Agri Officer / Admin!
  if (currentUser?.role === 'admin') {
    NAV_ITEMS.push({
      id: 'admin',
      label: 'Admin Command Center',
      icon: ShieldCheck,
      badge: 'Officer Only'
    });
  }

  return (
    <nav style={{ padding: '0 16px 12px 16px', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '6px',
        background: 'var(--bg-glass)',
        borderRadius: '16px',
        border: '1px solid var(--border-color)',
        minWidth: 'max-content'
      }}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const isAdminTab = item.id === 'admin';
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 16px',
                borderRadius: '12px',
                border: 'none',
                background: isActive 
                  ? isAdminTab 
                    ? 'linear-gradient(135deg, #0284c7, #0369a1)' 
                    : 'linear-gradient(135deg, #10b981, #059669)' 
                  : 'transparent',
                color: isActive ? '#ffffff' : 'var(--text-secondary)',
                fontWeight: isActive ? 700 : 500,
                fontSize: '0.9rem',
                cursor: 'pointer',
                transition: 'var(--transition)',
                boxShadow: isActive ? '0 4px 14px rgba(16, 185, 129, 0.3)' : 'none',
                whiteSpace: 'nowrap'
              }}
            >
              <Icon size={18} style={{ color: isActive ? '#ffffff' : isAdminTab ? 'var(--sky-600)' : 'var(--emerald-600)' }} />
              <span>{item.label}</span>
              {item.badge && (
                <span style={{
                  fontSize: '0.65rem',
                  padding: '2px 6px',
                  borderRadius: '10px',
                  background: isActive ? 'rgba(255,255,255,0.25)' : isAdminTab ? 'rgba(2, 132, 199, 0.15)' : 'var(--emerald-glow)',
                  color: isActive ? '#ffffff' : isAdminTab ? 'var(--sky-600)' : 'var(--emerald-700)',
                  fontWeight: 700,
                  textTransform: 'uppercase'
                }}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
