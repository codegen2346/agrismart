import React from 'react';
import { Globe, Sun, Moon, LogOut, User, Phone } from 'lucide-react';
import FarmProfileBar from './FarmProfileBar';
import { PageHeader } from './ui';
import { LANGUAGES } from '../utils/translations';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage({ farmProfile, setFarmProfile, currentLang, setLang, darkMode, setDarkMode, onOpenSoilCard }) {
  const { currentUser, logout } = useAuth();

  return (
    <div className="page">
      <PageHeader
        eyebrow="Settings"
        title="Farm & app settings"
        description="Keep your farm details current so crop, irrigation and fertilizer advice stays accurate."
      />

      <div className="split-aside">
        <div className="stack">
          <FarmProfileBar
            farmProfile={farmProfile}
            setFarmProfile={setFarmProfile}
            currentLang={currentLang}
            onOpenSoilCard={onOpenSoilCard}
          />

          <section className="card">
            <div className="card-head">
              <h3><Globe size={18} /> Language & display</h3>
            </div>
            <div className="card-body">
              <div className="field">
                <span className="form-label">App language</span>
                <div className="row wrap" style={{ gap: 8 }}>
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      className={`chip ${currentLang === l.code ? 'active' : ''}`}
                      onClick={() => setLang(l.code)}
                      style={{ padding: '8px 14px', fontSize: '0.86rem' }}
                    >
                      {l.native}
                      {l.native !== l.name && <span style={{ opacity: 0.65 }}>· {l.name}</span>}
                    </button>
                  ))}
                </div>
                <span className="field-hint">Voice advice is read aloud in the selected language where your device supports it.</span>
              </div>

              <div className="field">
                <span className="form-label">Theme</span>
                <div className="seg" role="radiogroup" aria-label="Theme" style={{ alignSelf: 'flex-start' }}>
                  <button className={!darkMode ? 'active' : ''} onClick={() => setDarkMode(false)} role="radio" aria-checked={!darkMode}>
                    <Sun size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />Light
                  </button>
                  <button className={darkMode ? 'active' : ''} onClick={() => setDarkMode(true)} role="radio" aria-checked={darkMode}>
                    <Moon size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />Dark
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        <aside className="stack">
          <section className="card">
            <div className="card-head">
              <h3><User size={18} /> Account</h3>
            </div>
            <div style={{ padding: '6px 22px 8px' }}>
              <div className="kv"><span>Name</span><strong>{currentUser?.name}</strong></div>
              <div className="kv"><span>Email</span><strong style={{ wordBreak: 'break-all' }}>{currentUser?.email}</strong></div>
              <div className="kv"><span>Role</span><strong>{currentUser?.role === 'admin' ? 'Agri Officer' : 'Farmer'}</strong></div>
            </div>
            <div className="card-foot">
              <button className="btn btn-secondary btn-block" onClick={logout}>
                <LogOut size={16} /> Sign out
              </button>
            </div>
          </section>

          <section className="callout">
            <Phone size={18} />
            <div>
              <strong>Need help?</strong> Call the Kisan Call Centre at <strong>1800-180-1551</strong> (toll-free) to speak with an agriculture expert in your language.
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
