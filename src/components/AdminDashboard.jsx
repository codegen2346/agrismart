import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Users, 
  AlertTriangle, 
  TrendingUp, 
  Cpu, 
  Plus, 
  Radio, 
  CheckCircle, 
  Search, 
  Volume2, 
  MapPin, 
  DollarSign, 
  FilePlus, 
  Send,
  Megaphone,
  LayoutDashboard
} from 'lucide-react';
import { speakText } from '../utils/speech';
import BroadcastCenter from './broadcast/BroadcastCenter';

// Map surveillance crop labels to crop-catalogue ids used for alert targeting.
const CROP_IDS = { Paddy: 'rice', 'Bt Cotton': 'cotton', Wheat: null };

export default function AdminDashboard({ mandiPrices, setMandiPrices, currentLang }) {
  // Demo Outbreak Alerts
  const [outbreaks, setOutbreaks] = useState([
    { id: 1, disease: 'Yellow Stripe Rust', crop: 'Wheat', region: 'Ludhiana, Punjab', severity: 'High', reportedCases: 42, status: 'Active Warning' },
    { id: 2, disease: 'Bacterial Leaf Blight', crop: 'Paddy', region: 'Karnal, Haryana', severity: 'Moderate', reportedCases: 18, status: 'Under Control' },
    { id: 3, disease: 'Cotton Leaf Curl Virus', crop: 'Bt Cotton', region: 'Rajkot, Gujarat', severity: 'High', reportedCases: 65, status: 'Broadcast Alert Sent' }
  ]);

  // Demo Farmer Directory
  const farmers = [
    { id: 'F-101', name: 'Gurpreet Singh', location: 'Ludhiana, Punjab', acres: 5.5, soil: 'Alluvial Loam', mainCrop: 'Wheat & Paddy', phone: '+91 98765-43210' },
    { id: 'F-102', name: 'Ramesh Patel', location: 'Rajkot, Gujarat', acres: 8.0, soil: 'Black Cotton Soil', mainCrop: 'Bt Cotton', phone: '+91 98123-45678' },
    { id: 'F-103', name: 'Sunil Verma', location: 'Karnal, Haryana', acres: 3.2, soil: 'Clay Loam', mainCrop: 'Paddy / Rice', phone: '+91 97654-32109' },
    { id: 'F-104', name: 'Ananda Rao', location: 'Guntur, Andhra Pradesh', acres: 4.0, soil: 'Red Loam', mainCrop: 'Chilli & Maize', phone: '+91 96543-21098' }
  ];

  // New Mandi Form State
  const [newCrop, setNewCrop] = useState('Wheat (गेहूं)');
  const [newMandi, setNewMandi] = useState('');
  const [newState, setNewState] = useState('Punjab');
  const [newModalPrice, setNewModalPrice] = useState(2350);

  // Portal section: existing regional overview, or the persistent Broadcast Alerts system.
  const [section, setSection] = useState('overview');
  const [broadcastPrefill, setBroadcastPrefill] = useState(null);

  const handleAddMandiPrice = (e) => {
    e.preventDefault();
    if (!newMandi) return;

    const newEntry = {
      crop: newCrop,
      mandi: newMandi,
      state: newState,
      modalPrice: parseInt(newModalPrice),
      minPrice: parseInt(newModalPrice) - 50,
      maxPrice: parseInt(newModalPrice) + 80,
      arrivalsQtl: 3500,
      trend: 'up',
      changePct: 1.5
    };

    setMandiPrices([newEntry, ...mandiPrices]);
    speakText(`New Mandi Price updated for ${newCrop} at ${newMandi}: ${newModalPrice} Rupees per Quintal.`, currentLang);
    setNewMandi('');
  };

  // Opens a real alert draft form prefilled from the row. Nothing is sent until the officer reviews and confirms.
  const handleBroadcastAlert = (ob) => {
    setBroadcastPrefill({
      title: `${ob.disease} risk in ${ob.crop}`,
      category: 'crop_disease',
      description: '',
      crops: CROP_IDS[ob.crop] ? [CROP_IDS[ob.crop]] : [],
      nonce: Date.now(),
    });
    setSection('broadcast');
  };

  const openWeatherAdvisory = () => {
    setBroadcastPrefill({ title: '', category: 'weather', description: '', crops: [], nonce: Date.now() });
    setSection('broadcast');
  };

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      <div className="adm-sections" role="tablist" aria-label="Officer portal sections">
        <button type="button" role="tab" aria-selected={section === 'overview'} className={`bc-tab ${section === 'overview' ? 'on' : ''}`} onClick={() => setSection('overview')}>
          <LayoutDashboard size={16} /> Regional Overview
        </button>
        <button type="button" role="tab" aria-selected={section === 'broadcast'} className={`bc-tab ${section === 'broadcast' ? 'on' : ''}`} onClick={() => setSection('broadcast')}>
          <Megaphone size={16} /> Broadcast Alerts
        </button>
      </div>

      {section === 'broadcast' ? <BroadcastCenter prefill={broadcastPrefill} /> : (
      <>
      
      {/* Admin Top Header Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.15), rgba(6, 78, 59, 0.08))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <span className="badge badge-info" style={{ marginBottom: '6px' }}>
              Agricultural Extension Officer Portal
            </span>
            <h2 style={{ fontSize: '1.5rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px', margin: '2px 0' }}>
              <ShieldCheck size={28} style={{ color: 'var(--sky-500)' }} />
              AgriSmart Regional Command & Advisory Dashboard
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Real-time regional disease surveillance, Mandi price manager, and emergency farmer broadcast center.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="badge badge-success" style={{ padding: '6px 12px' }}>
              <Radio size={14} className="pulse-dot" /> Regional Surveillance Active
            </span>
          </div>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid-4" style={{ marginBottom: '20px' }}>
        
        <div className="glass-card" style={{ padding: '18px', borderTop: '4px solid var(--emerald-500)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Registered Farmers</span>
            <Users size={20} style={{ color: 'var(--emerald-500)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--text-primary)', margin: '4px 0' }}>
            1,248
          </div>
          <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>+14% this month</span>
        </div>

        <div className="glass-card" style={{ padding: '18px', borderTop: '4px solid var(--rose-500)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Disease Outbreak Alerts</span>
            <AlertTriangle size={20} style={{ color: 'var(--rose-500)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--rose-600)', margin: '4px 0' }}>
            3 Active
          </div>
          <span className="badge badge-danger" style={{ fontSize: '0.65rem' }}>2 High Severity</span>
        </div>

        <div className="glass-card" style={{ padding: '18px', borderTop: '4px solid var(--sky-500)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Mandis Monitored</span>
            <TrendingUp size={20} style={{ color: 'var(--sky-500)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--sky-600)', margin: '4px 0' }}>
            {mandiPrices.length} APMCs
          </div>
          <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>Live Rates Synced</span>
        </div>

        <div className="glass-card" style={{ padding: '18px', borderTop: '4px solid #8b5cf6' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>IoT Telemetry Nodes</span>
            <Cpu size={20} style={{ color: '#8b5cf6' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#8b5cf6', margin: '4px 0' }}>
            48 Online
          </div>
          <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>99.4% Uptime</span>
        </div>

      </div>

      {/* Main Admin Content Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '20px' }}>
        
        {/* Left Column: Outbreak Surveillance Radar & Farmer Directory */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Outbreak Surveillance Radar Table */}
          <div className="glass-card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '1.15rem', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={20} style={{ color: 'var(--rose-500)' }} />
                Regional Disease Outbreak Surveillance Radar
              </h3>

              <span className="badge badge-warning" style={{ padding: '4px 10px', fontSize: '0.7rem' }}>
                Sample surveillance data
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-tertiary)', textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '10px' }}>Disease / Crop</th>
                    <th style={{ padding: '10px' }}>Affected District</th>
                    <th style={{ padding: '10px' }}>Severity</th>
                    <th style={{ padding: '10px' }}>Cases</th>
                    <th style={{ padding: '10px' }}>Action Broadcast</th>
                  </tr>
                </thead>
                <tbody>
                  {outbreaks.map((ob) => (
                    <tr key={ob.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '10px', fontWeight: 600 }}>
                        {ob.disease}
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{ob.crop}</div>
                      </td>
                      <td style={{ padding: '10px' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <MapPin size={14} style={{ color: 'var(--emerald-500)' }} /> {ob.region}
                        </span>
                      </td>
                      <td style={{ padding: '10px' }}>
                        <span className={`badge ${ob.severity === 'High' ? 'badge-danger' : 'badge-warning'}`}>
                          {ob.severity}
                        </span>
                      </td>
                      <td style={{ padding: '10px', fontWeight: 700 }}>{ob.reportedCases} Farms</td>
                      <td style={{ padding: '10px' }}>
                        <button
                          className="btn btn-outline"
                          onClick={() => handleBroadcastAlert(ob)}
                          style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                        >
                          <Send size={12} /> Create alert
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Registered Farmers Directory */}
          <div className="glass-card" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '1.15rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={20} style={{ color: 'var(--emerald-500)' }} />
              Registered Regional Farmer Directory
            </h3>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-tertiary)', textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '10px' }}>Farmer ID / Name</th>
                    <th style={{ padding: '10px' }}>Location</th>
                    <th style={{ padding: '10px' }}>Land Size</th>
                    <th style={{ padding: '10px' }}>Soil Type</th>
                    <th style={{ padding: '10px' }}>Primary Crop</th>
                  </tr>
                </thead>
                <tbody>
                  {farmers.map((f) => (
                    <tr key={f.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '10px', fontWeight: 600 }}>
                        {f.name}
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{f.id} • {f.phone}</div>
                      </td>
                      <td style={{ padding: '10px' }}>{f.location}</td>
                      <td style={{ padding: '10px', fontWeight: 700 }}>{f.acres} Acres</td>
                      <td style={{ padding: '10px' }}>{f.soil}</td>
                      <td style={{ padding: '10px' }}>
                        <span className="badge badge-success">{f.mainCrop}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Right Column: Mandi Price Control & Advisory Publisher Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Admin Live Mandi Price Update Control */}
          <div className="glass-panel" style={{ padding: '20px', borderRadius: '18px' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingUp size={20} style={{ color: 'var(--sky-500)' }} />
              Update / Add Live Mandi Commodity Rate
            </h3>

            <form onSubmit={handleAddMandiPrice}>
              <div className="form-group">
                <label className="form-label">Commodity / Crop:</label>
                <select
                  className="form-select"
                  value={newCrop}
                  onChange={(e) => setNewCrop(e.target.value)}
                >
                  <option value="Wheat (गेहूं)">Wheat (गेहूं)</option>
                  <option value="Paddy Dhan (धान)">Paddy Dhan (धान)</option>
                  <option value="Bt Cotton (कपास)">Bt Cotton (कपास)</option>
                  <option value="Tomato (टमाटर)">Tomato (टमाटर)</option>
                  <option value="Soyabean (सोयाबीन)">Soyabean (सोयाबीन)</option>
                  <option value="Mustard (सरसों)">Mustard (सरसों)</option>
                  <option value="Potato (आलू)">Potato (आलू)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">APMC Mandi Name:</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ludhiana Grain Market"
                  className="form-control"
                  value={newMandi}
                  onChange={(e) => setNewMandi(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">State:</label>
                <select
                  className="form-select"
                  value={newState}
                  onChange={(e) => setNewState(e.target.value)}
                >
                  <option value="Punjab">Punjab</option>
                  <option value="Haryana">Haryana</option>
                  <option value="Gujarat">Gujarat</option>
                  <option value="Madhya Pradesh">Madhya Pradesh</option>
                  <option value="Rajasthan">Rajasthan</option>
                  <option value="Uttar Pradesh">Uttar Pradesh</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Modal Wholesale Price (₹ / Qtl):</label>
                <input
                  type="number"
                  required
                  min="500"
                  max="20000"
                  className="form-control"
                  value={newModalPrice}
                  onChange={(e) => setNewModalPrice(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: '10px', marginTop: '6px' }}
              >
                <Plus size={16} /> Publish Updated Mandi Rate
              </button>
            </form>
          </div>

          {/* Quick Advisory Publisher */}
          <div className="glass-card" style={{ padding: '18px', background: 'var(--bg-tertiary)' }}>
            <h4 style={{ fontSize: '0.98rem', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <FilePlus size={16} style={{ color: 'var(--emerald-600)' }} />
              Publish Weather Advisory / Subsidy Notice
            </h4>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '10px' }}>
              Opens the Broadcast Alerts form. Alerts reach farmers' AgriSmart inboxes in your jurisdiction after you review and confirm.
            </p>
            <button
              className="btn btn-secondary"
              onClick={openWeatherAdvisory}
              style={{ width: '100%', fontSize: '0.85rem' }}
            >
              <Megaphone size={15} /> Create weather advisory
            </button>
          </div>

        </div>

      </div>
      </>
      )}

    </div>
  );
}
