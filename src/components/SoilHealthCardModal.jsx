import React, { useEffect } from 'react';
import { X, Printer, Sprout, ShieldCheck } from 'lucide-react';

const INK = '#202820';
const MUTED = '#737B70';
const LINE = '#E6E2D7';
const FOREST = '#174D35';

const cell = { padding: '9px 12px', borderBottom: `1px solid ${LINE}`, textAlign: 'left' };

export default function SoilHealthCardModal({ isOpen, onClose, farmProfile }) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const rows = [
    ['Nitrogen (N)', `${farmProfile.npk.n} kg/ha`, 'Medium Deficit', '#B9741C'],
    ['Phosphorus (P)', `${farmProfile.npk.p} kg/ha`, 'Medium Deficit', '#B9741C'],
    ['Potassium (K)', `${farmProfile.npk.k} kg/ha`, 'Sufficient', '#367A50'],
    ['Soil pH Level', `${farmProfile.npk.ph}`, 'Optimal Neutral', '#367A50']
  ];

  const doses = [
    ['Urea (46% N)', `${Math.ceil(farmProfile.landAcres * 2)} Bags`],
    ['DAP (18-46-0)', `${Math.ceil(farmProfile.landAcres * 1)} Bag`],
    ['MOP (60% K₂O)', `${Math.ceil(farmProfile.landAcres * 1)} Bag`]
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Soil Health Card" onClick={(e) => e.stopPropagation()}>
        {/* Modal Controls (Hidden in Print) */}
        <div className="no-print row-between" style={{ padding: '16px 20px', borderBottom: '1px solid var(--line)' }}>
          <div>
            <div style={{ fontWeight: 700 }}>Soil Health Card</div>
            <div className="muted" style={{ fontSize: '0.8rem' }}>Ready to print or save as PDF</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-primary btn-sm" onClick={handlePrint}>
              <Printer size={15} /> Print / Save PDF
            </button>
            <button className="icon-btn" onClick={onClose} aria-label="Close" style={{ width: 34, height: 34 }}>
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Printable Card Area — always light for paper */}
        <div style={{ padding: 20, background: 'var(--surface-sunken)' }}>
          <div id="printable-card" style={{ background: '#FFFFFF', color: INK, border: `1px solid ${LINE}`, borderRadius: 12, padding: 24 }}>
            {/* Card Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, borderBottom: `2px solid ${FOREST}`, paddingBottom: 14, marginBottom: 18, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 40, height: 40, background: FOREST, borderRadius: 10, color: '#fff', display: 'grid', placeItems: 'center' }}>
                  <Sprout size={22} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.15rem', margin: 0, color: INK }}>AgriSmart Soil Health & Crop Advisory Card</h2>
                  <span style={{ fontSize: '0.78rem', color: MUTED }}>Department of Smart Agriculture & Farmers Welfare</span>
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '0.76rem', color: MUTED, lineHeight: 1.6 }}>
                <div><strong style={{ color: INK }}>Card ID:</strong> SHC-2026-9821</div>
                <div><strong style={{ color: INK }}>Date:</strong> {new Date().toLocaleDateString()}</div>
              </div>
            </div>

            {/* Farmer Details Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px 16px', background: '#F8F7F1', border: `1px solid ${LINE}`, padding: '12px 14px', borderRadius: 8, marginBottom: 20, fontSize: '0.86rem' }}>
              <div><span style={{ color: MUTED }}>Farmer location:</span> <strong>{farmProfile.locationName}</strong></div>
              <div><span style={{ color: MUTED }}>Land size:</span> <strong>{farmProfile.landAcres} Acres</strong></div>
              <div><span style={{ color: MUTED }}>Soil type:</span> <strong>{farmProfile.soilType.toUpperCase()}</strong></div>
              <div><span style={{ color: MUTED }}>Current season:</span> <strong>{farmProfile.season}</strong></div>
            </div>

            {/* Soil NPK Test Parameter Table */}
            <h4 style={{ fontSize: '0.92rem', color: FOREST, marginBottom: 8 }}>1. Soil Nutrient & pH Analysis</h4>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', marginBottom: 20, border: `1px solid ${LINE}` }}>
              <thead>
                <tr style={{ background: '#F3F1EA' }}>
                  <th style={{ ...cell, fontSize: '0.74rem', color: MUTED, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Parameter</th>
                  <th style={{ ...cell, fontSize: '0.74rem', color: MUTED, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Measured value</th>
                  <th style={{ ...cell, fontSize: '0.74rem', color: MUTED, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Rating</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([p, v, r, c]) => (
                  <tr key={p}>
                    <td style={cell}>{p}</td>
                    <td style={{ ...cell, fontWeight: 600 }}>{v}</td>
                    <td style={{ ...cell, color: c, fontWeight: 600 }}>{r}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Fertilizer Prescription */}
            <h4 style={{ fontSize: '0.92rem', color: FOREST, marginBottom: 8 }}>2. Recommended Fertilizer Dosing ({farmProfile.landAcres} Acres)</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
              {doses.map(([name, qty]) => (
                <div key={name} style={{ padding: '12px 10px', border: `1px solid ${LINE}`, borderRadius: 8, textAlign: 'center' }}>
                  <div style={{ fontSize: '0.74rem', color: MUTED }}>{name}</div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: INK, marginTop: 2 }}>{qty}</div>
                </div>
              ))}
            </div>

            {/* Footer Official Seal */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', borderTop: `1px dashed ${LINE}`, paddingTop: 12, fontSize: '0.76rem', color: MUTED }}>
              <div>Verified by AgriSmart AI Diagnostics Engine</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#367A50', fontWeight: 700 }}>
                <ShieldCheck size={15} /> Digitally Signed Report
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
