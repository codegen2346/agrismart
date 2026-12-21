import React, { useState } from 'react';
import { Users, AlertTriangle, TrendingUp, Cpu, Plus, MapPin, FilePlus, Send, Megaphone, LayoutDashboard } from 'lucide-react';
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

  const kpis = [
    { label: 'Registered farmers', value: '1,248', icon: Users, tile: '', note: '+14% this month', badge: 'badge-success' },
    { label: 'Disease outbreaks', value: '3 active', icon: AlertTriangle, tile: 'danger', note: '2 high severity', badge: 'badge-danger', valueClass: 'text-danger' },
    { label: 'Mandis monitored', value: `${mandiPrices.length} APMCs`, icon: TrendingUp, tile: 'water', note: 'Live rates synced', badge: 'badge-info' },
    { label: 'IoT sensor nodes', value: '48 online', icon: Cpu, tile: 'neutral', note: '99.4% uptime', badge: 'badge-success' }
  ];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Agricultural extension officer</div>
          <h1>Regional command centre</h1>
          <p>Disease surveillance, mandi price management and emergency broadcasts for farmers in your region.</p>
        </div>
        <div className="page-actions">
          <span className="badge badge-success" style={{ padding: '8px 12px' }}>
            <span className="pulse-dot" /> Surveillance active
          </span>
        </div>
      </header>

      <div className="seg" role="tablist" aria-label="Officer portal sections" style={{ alignSelf: 'flex-start' }}>
        <button type="button" role="tab" aria-selected={section === 'overview'} className={section === 'overview' ? 'active' : ''} onClick={() => setSection('overview')}>
          <LayoutDashboard size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />Regional Overview
        </button>
        <button type="button" role="tab" aria-selected={section === 'broadcast'} className={section === 'broadcast' ? 'active' : ''} onClick={() => setSection('broadcast')}>
          <Megaphone size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />Broadcast Alerts
        </button>
      </div>

      {section === 'broadcast' ? <BroadcastCenter prefill={broadcastPrefill} /> : (
      <>
      {/* KPI row */}
      <div className="grid-4 keep-2">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <section key={k.label} className="card card-pad">
              <div className="row-between">
                <span className="stat-label">{k.label}</span>
                <div className={`icon-tile sm ${k.tile}`}><Icon size={17} /></div>
              </div>
              <div className={`stat-value ${k.valueClass || ''}`} style={{ fontSize: '1.6rem', marginTop: 10 }}>{k.value}</div>
              <span className={`badge ${k.badge}`} style={{ marginTop: 8 }}>{k.note}</span>
            </section>
          );
        })}
      </div>

      <div className="split-aside">
        <div className="stack">
          {/* Outbreak surveillance */}
          <section className="card">
            <div className="card-head" style={{ flexWrap: 'wrap' }}>
              <h3><AlertTriangle size={18} style={{ color: 'var(--danger)' }} /> Disease outbreak surveillance</h3>
              <span className="badge badge-warning">Sample surveillance data</span>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Disease / crop</th>
                    <th>District</th>
                    <th>Severity</th>
                    <th className="num">Cases</th>
                    <th className="num">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {outbreaks.map((ob) => (
                    <tr key={ob.id}>
                      <td>
                        <div className="cell-main">{ob.disease}</div>
                        <div className="cell-sub">{ob.crop} · {ob.status}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span className="row" style={{ gap: 5 }}>
                          <MapPin size={13} className="muted" /> {ob.region}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${ob.severity === 'High' ? 'badge-danger' : 'badge-warning'}`}>
                          {ob.severity}
                        </span>
                      </td>
                      <td className="num"><strong>{ob.reportedCases}</strong> <span className="muted">farms</span></td>
                      <td className="num">
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleBroadcastAlert(ob)}
                        >
                          <Send size={13} /> Create alert
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Farmer directory */}
          <section className="card">
            <div className="card-head">
              <h3><Users size={18} /> Registered farmers</h3>
              <span className="sub">{farmers.length} shown</span>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Farmer</th>
                    <th>Location</th>
                    <th className="num">Land</th>
                    <th>Soil</th>
                    <th>Primary crop</th>
                  </tr>
                </thead>
                <tbody>
                  {farmers.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <div className="cell-main">{f.name}</div>
                        <div className="cell-sub">{f.id} · {f.phone}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{f.location}</td>
                      <td className="num">{f.acres} ac</td>
                      <td className="muted" style={{ whiteSpace: 'nowrap' }}>{f.soil}</td>
                      <td><span className="badge badge-neutral">{f.mainCrop}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="stack">
          {/* Mandi price control */}
          <section className="card">
            <div className="card-head">
              <h3><TrendingUp size={18} /> Publish mandi rate</h3>
            </div>
            <form onSubmit={handleAddMandiPrice}>
              <div className="card-body">
                <div className="form-group">
                  <label className="form-label" htmlFor="ad-crop">Commodity</label>
                  <select
                    id="ad-crop"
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
                  <label className="form-label" htmlFor="ad-mandi">APMC mandi name</label>
                  <input
                    id="ad-mandi"
                    type="text"
                    required
                    placeholder="e.g. Ludhiana Grain Market"
                    className="form-control"
                    value={newMandi}
                    onChange={(e) => setNewMandi(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="ad-state">State</label>
                  <select
                    id="ad-state"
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
                  <label className="form-label" htmlFor="ad-price">Modal price</label>
                  <div className="input-suffix">
                    <input
                      id="ad-price"
                      type="number"
                      required
                      min="500"
                      max="20000"
                      className="form-control"
                      value={newModalPrice}
                      onChange={(e) => setNewModalPrice(e.target.value)}
                    />
                    <span>₹ / qtl</span>
                  </div>
                </div>
              </div>
              <div className="card-foot">
                <button type="submit" className="btn btn-primary btn-block">
                  <Plus size={16} /> Publish rate
                </button>
              </div>
            </form>
          </section>

          {/* Advisory publisher */}
          <section className="card card-pad">
            <div className="row" style={{ gap: 10 }}>
              <div className="icon-tile sm orange"><FilePlus size={17} /></div>
              <h3 style={{ fontSize: '0.98rem' }}>Publish advisory</h3>
            </div>
            <p className="muted" style={{ fontSize: '0.84rem', margin: '10px 0 14px' }}>
              Opens the Broadcast Alerts form. Alerts reach farmers’ AgriSmart inboxes in your jurisdiction after you review and confirm.
            </p>
            <button className="btn btn-secondary btn-block" onClick={openWeatherAdvisory}>
              <Megaphone size={15} /> Create weather advisory
            </button>
          </section>
        </aside>
      </div>
      </>
      )}
    </div>
  );
}
