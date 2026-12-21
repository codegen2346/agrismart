import React, { useState } from 'react';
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
  Tractor
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LANGUAGES } from '../utils/translations';
import fieldPhoto from '../assets/photos/paddy-field-india.jpg';

export default function AuthPage({ currentLang, setLang }) {
  const { login, signup } = useAuth();
  const [activeTab, setActiveTab] = useState('farmer'); // 'farmer', 'admin', 'register'

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [location, setLocation] = useState('Ludhiana, Punjab');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (activeTab === 'register') {
      signup({ name, email, role: 'farmer', location });
    } else if (activeTab === 'admin') {
      login(email, password, 'admin');
    } else {
      login(email, password, 'farmer');
    }
  };

  const handleDemoFarmer = () => {
    login('farmer@agrismart.in', 'demo123', 'farmer');
  };

  const handleDemoAdmin = () => {
    login('admin@agrismart.in', 'admin123', 'admin');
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
                  placeholder="••••••••"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-block" style={{ marginTop: 6 }}>
              {activeTab === 'register' ? 'Create account' : activeTab === 'admin' ? 'Enter officer dashboard' : 'Sign in'}
              <ArrowRight size={17} />
            </button>
          </form>

          <div className="or-sep">or try a demo account</div>

          {/* Quick 1-Click Demo Buttons */}
          <div className="grid-2" style={{ gap: 10 }}>
            <button className="btn btn-secondary" onClick={handleDemoFarmer} style={{ height: 46 }}>
              <Tractor size={16} /> Enter as Farmer
            </button>
            <button className="btn btn-secondary" onClick={handleDemoAdmin} style={{ height: 46 }}>
              <ShieldCheck size={16} /> Enter as Officer
            </button>
          </div>

          <p className="muted" style={{ fontSize: '0.78rem', marginTop: 24, textAlign: 'center' }}>
            Kisan Call Centre <strong style={{ color: 'var(--ink-2)' }}>1800-180-1551</strong> · toll-free
          </p>
        </div>
      </section>
    </div>
  );
}
