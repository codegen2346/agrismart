import React, { useState } from 'react';
import { X, UserCheck, ShieldCheck, Mail, Lock, User, MapPin, Zap, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal({ isOpen, onClose }) {
  const { login, signup } = useAuth();
  const [activeMode, setActiveMode] = useState('farmer_login'); // 'farmer_login', 'admin_login', 'signup'
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (activeMode === 'signup') {
      signup({ name, email, role: 'farmer', location });
    } else if (activeMode === 'admin_login') {
      login(email, password, 'admin');
    } else {
      login(email, password, 'farmer');
    }
    onClose();
  };

  const handleDemoFarmer = () => {
    login('farmer@agrismart.in', 'demo123', 'farmer');
    onClose();
  };

  const handleDemoAdmin = () => {
    login('admin@agrismart.in', 'admin123', 'admin');
    onClose();
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.65)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '16px'
    }}>
      <div className="glass-panel" style={{
        width: '100%',
        maxWidth: '460px',
        background: 'var(--bg-card)',
        borderRadius: '20px',
        padding: '24px',
        position: 'relative',
        boxShadow: 'var(--shadow-lg)',
        border: '1px solid var(--border-strong)'
      }}>
        
        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            right: '16px',
            top: '16px',
            background: 'var(--bg-tertiary)',
            border: 'none',
            borderRadius: '50%',
            width: '32px',
            height: '32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: 'var(--text-secondary)'
          }}
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: activeMode === 'admin_login' ? 'linear-gradient(135deg, #0284c7, #0369a1)' : 'linear-gradient(135deg, #10b981, #047857)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 10px auto',
            color: '#ffffff'
          }}>
            {activeMode === 'admin_login' ? <ShieldCheck size={26} /> : <UserCheck size={26} />}
          </div>
          <h3 style={{ fontSize: '1.4rem', margin: '4px 0' }}>
            {activeMode === 'admin_login' ? 'Agri Officer / Admin Portal' : activeMode === 'signup' ? 'Create Farmer Account' : 'Farmer Sign In'}
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
            {activeMode === 'admin_login' ? 'Access regional outbreak management & Mandi rates control' : 'Sign in to access personalized crop advisories'}
          </p>
        </div>

        {/* Mode Switcher Tabs */}
        <div style={{
          display: 'flex',
          background: 'var(--bg-tertiary)',
          padding: '4px',
          borderRadius: '12px',
          marginBottom: '20px'
        }}>
          <button
            onClick={() => setActiveMode('farmer_login')}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
              background: activeMode === 'farmer_login' ? 'var(--bg-card)' : 'transparent',
              color: activeMode === 'farmer_login' ? 'var(--emerald-600)' : 'var(--text-secondary)'
            }}
          >
            Farmer Sign In
          </button>

          <button
            onClick={() => setActiveMode('admin_login')}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
              background: activeMode === 'admin_login' ? 'var(--bg-card)' : 'transparent',
              color: activeMode === 'admin_login' ? 'var(--sky-600)' : 'var(--text-secondary)'
            }}
          >
            Agri Officer / Admin
          </button>

          <button
            onClick={() => setActiveMode('signup')}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
              background: activeMode === 'signup' ? 'var(--bg-card)' : 'transparent',
              color: activeMode === 'signup' ? 'var(--emerald-600)' : 'var(--text-secondary)'
            }}
          >
            Sign Up
          </button>
        </div>

        {/* Quick Demo Login Shortcuts */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '18px' }}>
          <button
            className="btn btn-secondary"
            onClick={handleDemoFarmer}
            style={{ padding: '8px 10px', fontSize: '0.78rem', border: '1px solid var(--emerald-500)' }}
          >
            <Zap size={14} style={{ color: 'var(--emerald-500)' }} /> Demo Farmer
          </button>

          <button
            className="btn btn-secondary"
            onClick={handleDemoAdmin}
            style={{ padding: '8px 10px', fontSize: '0.78rem', border: '1px solid var(--sky-500)' }}
          >
            <Zap size={14} style={{ color: 'var(--sky-500)' }} /> Demo Admin
          </button>
        </div>

        {/* Form Inputs */}
        <form onSubmit={handleSubmit}>
          {activeMode === 'signup' && (
            <div className="form-group">
              <label className="form-label">Full Name:</label>
              <div style={{ position: 'relative' }}>
                <User size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Singh"
                  className="form-control"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{ paddingLeft: '36px', width: '100%' }}
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email Address:</label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
              <input
                type="email"
                required
                placeholder={activeMode === 'admin_login' ? 'officer@agrismart.in' : 'farmer@agrismart.in'}
                className="form-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ paddingLeft: '36px', width: '100%' }}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password:</label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
              <input
                type="password"
                required
                placeholder="••••••••"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingLeft: '36px', width: '100%' }}
              />
            </div>
          </div>

          <button
            type="submit"
            className={`btn ${activeMode === 'admin_login' ? 'btn-accent' : 'btn-primary'}`}
            style={{ width: '100%', padding: '12px', marginTop: '10px', fontSize: '0.95rem' }}
          >
            {activeMode === 'signup' ? 'Create Account' : activeMode === 'admin_login' ? 'Sign In as Officer' : 'Sign In as Farmer'}
            <ArrowRight size={16} />
          </button>
        </form>

      </div>
    </div>
  );
}
