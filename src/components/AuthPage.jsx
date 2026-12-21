import React, { useEffect, useState } from 'react';
import { 
  Sprout, 
  UserCheck, 
  ShieldCheck, 
  Mail, 
  Lock, 
  User, 
  MapPin, 
  Zap, 
  ArrowRight, 
  Compass, 
  Scan, 
  CloudSun, 
  TrendingUp, 
  Globe, 
  Cpu 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { demoAccounts } from '../services/alertsApi';
import { LANGUAGES } from '../utils/translations';

export default function AuthPage({ currentLang, setLang }) {
  const { login, signup, demoLogin, enterOffline } = useAuth();
  const [activeTab, setActiveTab] = useState('farmer'); // 'farmer', 'admin', 'register'

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [backendDown, setBackendDown] = useState(false);
  const [demo, setDemo] = useState({ enabled: false, accounts: [] });

  // Test accounts are listed only when the server runs in development mode.
  useEffect(() => {
    demoAccounts().then(setDemo).catch(() => setBackendDown(true));
  }, []);

  const run = async (fn) => {
    setBusy(true); setAuthError('');
    try { await fn(); }
    catch (err) {
      if (err.code === 'NETWORK_ERROR' || err.code === 'TIMEOUT') setBackendDown(true);
      setAuthError(err.message);
    } finally { setBusy(false); }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (activeTab === 'register') run(() => signup({ name, email, password, preferredLanguage: currentLang === 'te' ? 'te' : 'en' }));
    else run(() => login(email, password, activeTab === 'admin' ? 'admin' : 'farmer'));
  };

  const firstDemo = (role) => demo.accounts.find((a) => a.role === role);

  const handleDemoFarmer = () => {
    const acc = firstDemo('farmer');
    if (acc) run(() => demoLogin(acc.email));
    else if (backendDown) enterOffline();   // earlier frontend-only mode; no alerts, no officer access
    else setAuthError('No test farmer account is available on this server.');
  };

  const handleDemoAdmin = () => {
    const acc = firstDemo('officer');
    if (acc) run(() => demoLogin(acc.email));
    else setAuthError(backendDown ? 'The officer portal needs the AgriSmart server. Start the backend and try again.'
      : 'No test officer account is available on this server.');
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #09140e 0%, #112219 50%, #064e3b 100%)',
      color: '#e8f5ee',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      padding: '24px 16px'
    }}>
      
      {/* Top Brand Bar */}
      <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #10b981, #047857)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: '0 0 20px rgba(16, 185, 129, 0.4)'
          }}>
            <Sprout size={26} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', margin: 0, fontWeight: 800, color: '#ffffff' }}>AgriSmart</h1>
            <p style={{ fontSize: '0.8rem', margin: 0, color: '#a3ccb8' }}>AI-Powered Smart Agriculture & Crop Advisory Platform</p>
          </div>
        </div>

        {/* Language Picker */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Globe size={16} style={{ position: 'absolute', left: '10px', color: '#10b981', pointerEvents: 'none' }} />
          <select
            className="form-select"
            value={currentLang}
            onChange={(e) => setLang(e.target.value)}
            style={{ paddingLeft: '32px', background: 'rgba(17, 34, 25, 0.8)', color: '#fff', borderColor: 'rgba(52, 211, 153, 0.3)', fontWeight: 600 }}
          >
            {LANGUAGES.map(l => (
              <option key={l.code} value={l.code} style={{ background: '#112219', color: '#fff' }}>
                {l.native} ({l.name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Hero Grid */}
      <div style={{ maxWidth: '1100px', margin: '0 auto', width: '100%', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '32px', alignItems: 'center' }}>
        
        {/* Left Side: Platform Highlights */}
        <div>
          <span className="badge badge-success" style={{ padding: '6px 12px', fontSize: '0.8rem', marginBottom: '16px' }}>
            Unified Agricultural Intelligence
          </span>
          <h2 style={{ fontSize: '2.4rem', lineHeight: 1.2, fontWeight: 800, color: '#ffffff', marginBottom: '16px' }}>
            Single Platform for All Farming Guidance & Governance
          </h2>
          <p style={{ fontSize: '1rem', color: '#a3ccb8', lineHeight: 1.6, marginBottom: '24px' }}>
            Empowering farmers with AI crop recommendations, leaf disease diagnosis, smart irrigation, Mandi prices, and real-time agricultural officer surveillance.
          </p>

          {/* Quick Feature Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div style={{ padding: '12px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '12px', border: '1px solid rgba(52, 211, 153, 0.2)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Compass size={20} style={{ color: '#10b981' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Crop Suitability AI</span>
            </div>

            <div style={{ padding: '12px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '12px', border: '1px solid rgba(52, 211, 153, 0.2)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Scan size={20} style={{ color: '#0284c7' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Leaf Vision Scanner</span>
            </div>

            <div style={{ padding: '12px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '12px', border: '1px solid rgba(52, 211, 153, 0.2)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <TrendingUp size={20} style={{ color: '#f59e0b' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Live Mandi Rates</span>
            </div>

            <div style={{ padding: '12px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '12px', border: '1px solid rgba(52, 211, 153, 0.2)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Cpu size={20} style={{ color: '#8b5cf6' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>IoT Field Telemetry</span>
            </div>
          </div>
        </div>

        {/* Right Side: Authentication Box */}
        <div className="glass-panel" style={{
          padding: '32px',
          borderRadius: '24px',
          background: 'rgba(17, 34, 25, 0.85)',
          border: '1px solid rgba(52, 211, 153, 0.3)',
          boxShadow: '0 12px 40px rgba(0, 0, 0, 0.6)'
        }}>
          
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <h3 style={{ fontSize: '1.5rem', color: '#ffffff', margin: '0 0 6px 0' }}>
              {activeTab === 'admin' ? 'Agri Officer Portal Sign In' : activeTab === 'register' ? 'Farmer Registration' : 'Farmer Portal Sign In'}
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#a3ccb8', margin: 0 }}>
              {activeTab === 'admin' ? 'Access regional disease surveillance & Mandi controls' : 'Access localized crop advisories & soil health tools'}
            </p>
          </div>

          {/* Tab Selector */}
          <div style={{
            display: 'flex',
            background: 'rgba(255, 255, 255, 0.08)',
            padding: '4px',
            borderRadius: '12px',
            marginBottom: '20px'
          }}>
            <button
              onClick={() => setActiveTab('farmer')}
              style={{
                flex: 1,
                padding: '8px',
                borderRadius: '8px',
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: activeTab === 'farmer' ? '#10b981' : 'transparent',
                color: activeTab === 'farmer' ? '#ffffff' : '#a3ccb8'
              }}
            >
              Farmer Login
            </button>

            <button
              onClick={() => setActiveTab('admin')}
              style={{
                flex: 1,
                padding: '8px',
                borderRadius: '8px',
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: activeTab === 'admin' ? '#0284c7' : 'transparent',
                color: activeTab === 'admin' ? '#ffffff' : '#a3ccb8'
              }}
            >
              Agri Officer
            </button>

            <button
              onClick={() => setActiveTab('register')}
              style={{
                flex: 1,
                padding: '8px',
                borderRadius: '8px',
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: activeTab === 'register' ? '#10b981' : 'transparent',
                color: activeTab === 'register' ? '#ffffff' : '#a3ccb8'
              }}
            >
              Register
            </button>
          </div>

          {/* Quick 1-Click Demo Buttons */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '20px' }}>
            <button
              className="btn"
              onClick={handleDemoFarmer}
              disabled={busy}
              style={{
                padding: '10px',
                fontSize: '0.82rem',
                background: 'rgba(16, 185, 129, 0.2)',
                color: '#34d399',
                border: '1px solid #10b981'
              }}
            >
              <Zap size={14} /> ⚡ Enter as Farmer
            </button>

            <button
              className="btn"
              onClick={handleDemoAdmin}
              disabled={busy}
              style={{
                padding: '10px',
                fontSize: '0.82rem',
                background: 'rgba(2, 132, 199, 0.2)',
                color: '#38bdf8',
                border: '1px solid #0284c7'
              }}
            >
              <Zap size={14} /> ⚡ Enter as Officer
            </button>
          </div>

          {demo.enabled && demo.accounts.length > 0 && (
            <details style={{ marginBottom: '14px', fontSize: '0.8rem', color: '#a3ccb8' }}>
              <summary style={{ cursor: 'pointer' }}>Local test accounts (development only)</summary>
              <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'grid', gap: '6px' }}>
                {demo.accounts.map((a) => (
                  <li key={a.email}>
                    <button type="button" className="btn" disabled={busy} onClick={() => run(() => demoLogin(a.email))}
                            style={{ width: '100%', justifyContent: 'flex-start', padding: '8px 10px', fontSize: '0.78rem',
                                     background: 'rgba(255,255,255,0.05)', color: '#e8f5ee', border: '1px solid rgba(52,211,153,0.3)' }}>
                      {a.role === 'officer' ? <ShieldCheck size={14} /> : <User size={14} />} {a.name} — {a.summary}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {backendDown && (
            <p role="status" style={{ fontSize: '0.78rem', color: '#fbbf24', margin: '0 0 12px' }}>
              AgriSmart server not reachable. "Enter as Farmer" opens offline mode (no officer alerts); sign-in and the officer portal need the server.
            </p>
          )}
          {authError && <p role="alert" style={{ fontSize: '0.82rem', color: '#fca5a5', margin: '0 0 12px' }}>{authError}</p>}

          <div style={{ textAlign: 'center', margin: '14px 0', fontSize: '0.78rem', color: '#6b9e85', position: 'relative' }}>
            <span>OR SIGN IN WITH EMAIL</span>
          </div>

          {/* Auth Form */}
          <form onSubmit={handleSubmit}>
            {activeTab === 'register' && (
              <div className="form-group">
                <label className="form-label" style={{ color: '#a3ccb8' }}>Full Name:</label>
                <div style={{ position: 'relative' }}>
                  <User size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#6b9e85' }} />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Singh"
                    className="form-control"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    style={{ paddingLeft: '36px', background: 'rgba(255,255,255,0.05)', color: '#fff', borderColor: 'rgba(52, 211, 153, 0.3)' }}
                  />
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" style={{ color: '#a3ccb8' }}>Email Address:</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#6b9e85' }} />
                <input
                  type="email"
                  required
                  placeholder={activeTab === 'admin' ? 'officer@agrismart.in' : 'farmer@agrismart.in'}
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ paddingLeft: '36px', background: 'rgba(255,255,255,0.05)', color: '#fff', borderColor: 'rgba(52, 211, 153, 0.3)' }}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" style={{ color: '#a3ccb8' }}>Password:</label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#6b9e85' }} />
                <input
                  type="password"
                  required
                  minLength={activeTab === 'register' ? 8 : 1}
                  autoComplete={activeTab === 'register' ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingLeft: '36px', background: 'rgba(255,255,255,0.05)', color: '#fff', borderColor: 'rgba(52, 211, 153, 0.3)' }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className={`btn ${activeTab === 'admin' ? 'btn-accent' : 'btn-primary'}`}
              style={{ width: '100%', padding: '12px', marginTop: '10px', fontSize: '0.95rem' }}
            >
              {activeTab === 'register' ? 'Register Account' : activeTab === 'admin' ? 'Enter Officer Dashboard' : 'Enter Farmer Advisory'}
              <ArrowRight size={16} />
            </button>
          </form>

        </div>

      </div>

    </div>
  );
}
