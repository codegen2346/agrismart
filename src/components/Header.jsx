import React, { useState } from 'react';
import { Sprout, Sun, Moon, Globe, Mic, Volume2, Search, Check, Sparkles, User, LogOut, ShieldCheck, LogIn } from 'lucide-react';
import { LANGUAGES, TRANSLATIONS } from '../utils/translations';
import { startListening, speakText } from '../utils/speech';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './alerts/NotificationBell';

export default function Header({ currentLang, setLang, darkMode, setDarkMode, farmProfile, onVoiceSearch, onOpenAlerts }) {
  const { currentUser, logout } = useAuth();
  const [isListening, setIsListening] = useState(false);
  const [voiceQuery, setVoiceQuery] = useState('');
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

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

  return (
    <header className="glass-panel" style={{ margin: '16px 16px 8px 16px', padding: '14px 24px', borderRadius: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        
        {/* Brand & Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #10b981, #047857)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 16px rgba(16, 185, 129, 0.3)',
            color: '#ffffff'
          }}>
            <Sprout size={28} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h1 style={{ fontSize: '1.6rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
                {t.appName}
              </h1>
              <span className="badge badge-success" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={12} /> AI Advisory
              </span>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0, fontWeight: 500 }}>
              {t.tagline}
            </p>
          </div>
        </div>

        {/* Live Weather Ticker */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '6px 14px',
          background: 'var(--bg-tertiary)',
          borderRadius: '24px',
          border: '1px solid var(--border-color)',
          fontSize: '0.85rem'
        }}>
          <Sun size={18} style={{ color: '#f59e0b' }} />
          <span><strong>{farmProfile?.locationName || 'Ludhiana, Punjab'}</strong>: 27°C, Clear</span>
          <span style={{ color: 'var(--text-muted)' }}>|</span>
          <span className="badge badge-info" style={{ padding: '2px 8px' }}>Humidity 62%</span>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          
          {/* Officer alert notifications (farmers with a server session) */}
          {currentUser?.role === 'farmer' && onOpenAlerts && <NotificationBell lang={currentLang} onOpenInbox={onOpenAlerts} />}

          {/* User Auth Profile Pill / Sign Out Button */}
          {currentUser && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 12px',
                background: 'var(--bg-tertiary)',
                borderRadius: '20px',
                border: '1px solid var(--border-color)',
                fontSize: '0.85rem'
              }}>
                {currentUser.role === 'admin' ? (
                  <ShieldCheck size={18} style={{ color: 'var(--sky-500)' }} />
                ) : (
                  <User size={18} style={{ color: 'var(--emerald-500)' }} />
                )}
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.85rem', lineHeight: 1.1 }}>{currentUser.name}</div>
                  <span style={{ fontSize: '0.7rem', color: currentUser.role === 'admin' ? 'var(--sky-600)' : 'var(--emerald-600)', fontWeight: 600 }}>
                    {currentUser.role === 'admin' ? 'Agri Officer' : 'Farmer'}
                  </span>
                </div>
              </div>

              <button
                className="btn btn-secondary"
                onClick={logout}
                title="Sign Out to Entry Page"
                style={{ padding: '6px 10px', fontSize: '0.8rem' }}
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          )}

          {/* Voice Search Button */}
          <button 
            className={`btn ${isListening ? 'btn-accent' : 'btn-secondary'}`}
            onClick={handleVoiceListen}
            title={t.voice.voiceSearch}
          >
            <Mic size={18} className={isListening ? 'pulse-dot' : ''} />
          </button>

          {/* Language Selector */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Globe size={18} style={{ position: 'absolute', left: '10px', color: 'var(--emerald-600)', pointerEvents: 'none' }} />
            <select
              className="form-select"
              value={currentLang}
              onChange={(e) => setLang(e.target.value)}
              style={{ paddingLeft: '34px', fontWeight: 600, cursor: 'pointer' }}
            >
              {LANGUAGES.map(l => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.name})
                </option>
              ))}
            </select>
          </div>

          {/* Dark / Light Toggle */}
          <button
            className="btn btn-secondary btn-icon"
            onClick={() => setDarkMode(!darkMode)}
            title="Toggle Theme"
          >
            {darkMode ? <Sun size={20} style={{ color: '#f59e0b' }} /> : <Moon size={20} style={{ color: '#0284c7' }} />}
          </button>
        </div>

      </div>

      {voiceQuery && (
        <div style={{
          marginTop: '10px',
          padding: '8px 14px',
          background: 'var(--emerald-glow)',
          borderRadius: '8px',
          fontSize: '0.85rem',
          color: 'var(--emerald-700)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <Volume2 size={16} /> Spoken Search: "{voiceQuery}"
        </div>
      )}
    </header>
  );
}
