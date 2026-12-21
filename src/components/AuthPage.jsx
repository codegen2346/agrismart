import React, { useEffect, useState } from 'react';
import {
  Sprout,
  ShieldCheck,
  Mail,
  Lock,
  User,
  ArrowRight,
  ScanLine,
  CloudSun,
  TrendingUp,
  Globe,
  Landmark,
  Tractor,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { demoAccounts } from '../services/alertsApi';
import { LANGUAGES } from '../utils/translations';
import fieldPhoto from '../assets/photos/paddy-field-india.jpg';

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

  const heading = activeTab === 'admin' ? 'Officer sign in' : activeTab === 'register' ? 'Create your account' : 'Welcome back';
  const sub = activeTab === 'admin'
    ? 'Access regional disease surveillance and mandi price controls.'
    : activeTab === 'register'
      ? 'Free for every farmer. Get advice for your own field in minutes.'
      : 'Sign in for crop advice, weather alerts and mandi prices for your farm.';

  return (
    <div className="auth">
      {/* Visual */}
      <section className="auth-visual">
        <img src={fieldPhoto} alt="Farmers ploughing a paddy field" />
        <div className="row" style={{ gap: 11 }}>
          <div className="brand-mark"><Sprout size={20} strokeWidth={2.2} /></div>
          <div>
            <div className="brand-name">AgriSmart</div>
            <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.7)' }}>AI crop advisory for India</div>
          </div>
        </div>

        <div>
          <h2>Better decisions for every field, every season.</h2>
          <p className="hide-sm">
            Crop recommendations, leaf disease diagnosis, irrigation and fertilizer guidance, live mandi prices and government schemes — in your language.
          </p>
          <div className="auth-features hide-sm">
            <span><Sprout size={14} /> Crop advice</span>
            <span><ScanLine size={14} /> Disease scan</span>
            <span><CloudSun size={14} /> Weather alerts</span>
            <span><TrendingUp size={14} /> Mandi prices</span>
            <span><Landmark size={14} /> Schemes</span>
          </div>
        </div>
      </section>

      {/* Form */}
      <section className="auth-form-col">
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <div className="lang-select">
            <Globe size={15} />
            <select value={currentLang} onChange={(e) => setLang(e.target.value)} aria-label="Language">
              {LANGUAGES.map(l => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.name})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="auth-form-wrap">
          <h1>{heading}</h1>
          <p>{sub}</p>

          {/* Tab Selector */}
          <div className="seg" style={{ display: 'flex', marginTop: 24 }} role="tablist">
            {[
              ['farmer', 'Farmer'],
              ['admin', 'Agri Officer'],
              ['register', 'Register']
            ].map(([id, label]) => (
              <button
                key={id}
                className={activeTab === id ? 'active' : ''}
                onClick={() => setActiveTab(id)}
                style={{ flex: 1 }}
                role="tab"
                aria-selected={activeTab === id}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Auth Form */}
          <form onSubmit={handleSubmit} style={{ marginTop: 22 }}>
            {activeTab === 'register' && (
              <>
                <div className="form-group">
                  <label className="form-label" htmlFor="auth-name">Full name</label>
                  <div className="input-icon">
                    <User size={16} />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      placeholder="e.g. Ramesh Singh"
                      className="form-control"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="auth-email">Email address</label>
              <div className="input-icon">
                <Mail size={16} />
                <input
                  id="auth-email"
                  type="email"
                  required
                  placeholder={activeTab === 'admin' ? 'officer@agrismart.in' : 'farmer@agrismart.in'}
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auth-password">Password</label>
              <div className="input-icon">
                <Lock size={16} />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={activeTab === 'register' ? 8 : 1}
                  autoComplete={activeTab === 'register' ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" disabled={busy} className="btn btn-primary btn-lg btn-block" style={{ marginTop: 6 }}>
              {busy && <Loader2 size={17} className="spin" />}
              {activeTab === 'register' ? 'Create account' : activeTab === 'admin' ? 'Enter officer dashboard' : 'Sign in'}
              <ArrowRight size={17} />
            </button>
          </form>

          <div className="or-sep">or try a demo account</div>

          {/* Quick 1-Click Demo Buttons */}
          <div className="grid-2" style={{ gap: 10 }}>
            <button className="btn btn-secondary" onClick={handleDemoFarmer} disabled={busy} style={{ height: 46 }}>
              <Tractor size={16} /> Enter as Farmer
            </button>
            <button className="btn btn-secondary" onClick={handleDemoAdmin} disabled={busy} style={{ height: 46 }}>
              <ShieldCheck size={16} /> Enter as Officer
            </button>
          </div>

          {demo.enabled && demo.accounts.length > 0 && (
            <details className="auth-demo-list">
              <summary>Local test accounts (development only)</summary>
              <div className="stack" style={{ gap: 6, marginTop: 10 }}>
                {demo.accounts.map((a) => (
                  <button key={a.email} type="button" className="btn btn-ghost btn-sm" disabled={busy}
                          onClick={() => run(() => demoLogin(a.email))}
                          style={{ justifyContent: 'flex-start', textAlign: 'left', border: '1px solid var(--line)', background: 'var(--surface)' }}>
                    {a.role === 'officer' ? <ShieldCheck size={14} /> : <User size={14} />} {a.name} — {a.summary}
                  </button>
                ))}
              </div>
            </details>
          )}
          {backendDown && (
            <div className="callout" role="status" style={{ marginTop: 14, fontSize: '0.82rem' }}>
              <AlertTriangle size={16} style={{ color: 'var(--orange-700)' }} />
              <div>AgriSmart server not reachable. "Enter as Farmer" opens offline mode (no officer alerts); sign-in and the officer portal need the server.</div>
            </div>
          )}
          {authError && (
            <div className="callout" role="alert" style={{ marginTop: 14, fontSize: '0.84rem', borderColor: 'var(--danger)', background: 'var(--danger-50)' }}>
              <AlertTriangle size={16} style={{ color: 'var(--danger)' }} />
              <div>{authError}</div>
            </div>
          )}

          <p className="muted" style={{ fontSize: '0.78rem', marginTop: 24, textAlign: 'center' }}>
            Kisan Call Centre <strong style={{ color: 'var(--ink-2)' }}>1800-180-1551</strong> · toll-free
          </p>
        </div>
      </section>
    </div>
  );
}
