import React, { useState, useEffect, useRef } from 'react';
import { Sprout, Sun, Moon, Globe, Mic, Volume2, MapPin, LogOut, ShieldCheck, Settings, ChevronDown, X } from 'lucide-react';
import { LANGUAGES, TRANSLATIONS } from '../utils/translations';
import { startListening, speakText } from '../utils/speech';
import { useAuth } from '../context/AuthContext';
import { findNavItem } from './Navigation';
import NotificationBell from './alerts/NotificationBell';

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

export default function Header({
  currentLang,
  setLang,
  darkMode,
  setDarkMode,
  farmProfile,
  onVoiceSearch,
  activeTab,
  pageTitle,
  onOpenSettings,
  onOpenAlerts
}) {
  const { currentUser, logout } = useAuth();
  const [isListening, setIsListening] = useState(false);
  const [voiceQuery, setVoiceQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const current = findNavItem(activeTab, currentLang);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const handleVoiceListen = () => {
    setIsListening(true);
    startListening(
      (transcript) => {
        setIsListening(false);
        setVoiceQuery(transcript);
        speakText(`Searching for ${transcript}`, currentLang);
        if (onVoiceSearch) onVoiceSearch(transcript);
      },
      (error) => {
        setIsListening(false);
        console.error('Speech error:', error);
      },
      currentLang
    );
  };

  const shortLocation = (farmProfile?.locationName || 'Ludhiana, Punjab').split('(')[0].trim();
  const isAdmin = currentUser?.role === 'admin';

  return (
    <>
      <header className="topbar">
        {/* Mobile brand */}
        <div className="topbar-mobile-brand">
          <div className="brand-mark" style={{ background: 'var(--forest)', color: '#fff', width: 34, height: 34 }}>
            <Sprout size={18} />
          </div>
          <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.08rem', letterSpacing: '-0.02em' }}>{t.appName}</strong>
        </div>

        {/* Desktop page title */}
        <div className="topbar-title">
          <div className="crumb">{isAdmin ? 'Extension Officer Portal' : t.appName}</div>
          <div className="here">{pageTitle || (isAdmin ? 'Regional Command Centre' : current?.label || 'Dashboard')}</div>
        </div>

        <div className="topbar-actions">
          {!isAdmin && farmProfile && (
            <button className="farm-pill" onClick={onOpenSettings} title="Edit farm details">
              <MapPin size={15} style={{ color: 'var(--green)', flexShrink: 0 }} />
              <span className="loc">{shortLocation}</span>
              <span className="dot" />
              <span>{farmProfile.season}</span>
              <span className="dot" />
              <span className="tnum">{farmProfile.landAcres} ac</span>
            </button>
          )}

          {/* Officer alert notifications (farmers with a server session) */}
          {currentUser?.role === 'farmer' && onOpenAlerts && <NotificationBell lang={currentLang} onOpenInbox={onOpenAlerts} />}

          {!isAdmin && (
            <button
              className={`icon-btn ${isListening ? 'is-live' : ''}`}
              onClick={handleVoiceListen}
              title={t.voice.voiceSearch}
              aria-label={t.voice.voiceSearch}
            >
              <Mic size={18} className={isListening ? 'pulse-dot' : ''} />
            </button>
          )}

          <div className="lang-select hide-sm">
            <Globe size={15} />
            <select value={currentLang} onChange={(e) => setLang(e.target.value)} aria-label="Language">
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native}
                </option>
              ))}
            </select>
          </div>

          <button
            className="icon-btn hide-sm"
            onClick={() => setDarkMode(!darkMode)}
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {currentUser && (
            <div className="user-menu" ref={menuRef}>
              <button className="user-trigger" onClick={() => setMenuOpen((o) => !o)} aria-haspopup="menu" aria-expanded={menuOpen}>
                <div className="avatar">{isAdmin ? <ShieldCheck size={18} /> : initials(currentUser.name)}</div>
                <div className="who">
                  <b>{currentUser.name}</b>
                  <span>{isAdmin ? 'Agri Officer' : 'Farmer'}</span>
                </div>
                <ChevronDown size={15} className="hide-md" style={{ color: 'var(--muted)' }} />
              </button>

              {menuOpen && (
                <div className="menu" role="menu">
                  <div className="menu-head">
                    <b>{currentUser.name}</b>
                    <span>{currentUser.email}</span>
                  </div>
                  {!isAdmin && (
                    <button role="menuitem" className="menu-item" onClick={() => { setMenuOpen(false); onOpenSettings?.(); }}>
                      <Settings size={16} /> Farm & app settings
                    </button>
                  )}
                  <button role="menuitem" className="menu-item" onClick={() => setDarkMode(!darkMode)}>
                    {darkMode ? <Sun size={16} /> : <Moon size={16} />} {darkMode ? 'Light theme' : 'Dark theme'}
                  </button>
                  <button role="menuitem" className="menu-item" onClick={logout} title="Sign Out to Entry Page">
                    <LogOut size={16} /> Sign out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {voiceQuery && (
        <div className="voice-strip">
          <Volume2 size={16} />
          <span>
            You said: <strong>“{voiceQuery}”</strong>
          </span>
          <button className="btn btn-ghost btn-sm" onClick={() => setVoiceQuery('')} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}
    </>
  );
}
