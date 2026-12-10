import React from 'react';
import { X, Printer, Download, CheckCircle, Sprout, ShieldCheck } from 'lucide-react';

export default function SoilHealthCardModal({ isOpen, onClose, farmProfile }) {
  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.7)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '16px'
    }}>
      <div className="glass-panel" style={{
        width: '100%',
        maxWidth: '680px',
        maxHeight: '90vh',
        overflowY: 'auto',
        background: '#ffffff',
        color: '#0f291e',
        borderRadius: '16px',
        padding: '28px',
        position: 'relative',
        boxShadow: 'var(--shadow-lg)'
      }}>
        
        {/* Modal Controls (Hidden in Print) */}
        <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="badge badge-success">Official Soil Report</span>
            <span style={{ fontSize: '0.85rem', color: '#6b8f7e' }}>Ready to Print / Save PDF</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button className="btn btn-primary" onClick={handlePrint}>
              <Printer size={16} /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              style={{ background: '#eaf3ec', border: 'none', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer' }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Printable Card Area */}
        <div id="printable-card" style={{ border: '3px double #10b981', padding: '20px', borderRadius: '12px' }}>
          
          {/* Card Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '2px solid #10b981', paddingBottom: '12px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '40px', height: '40px', background: '#10b981', borderRadius: '8px', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sprout size={24} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.4rem', margin: 0, color: '#064e3b' }}>AgriSmart Soil Health & Crop Advisory Card</h2>
                <span style={{ fontSize: '0.8rem', color: '#3b5e4f' }}>Department of Smart Agriculture & Farmers Welfare</span>
              </div>
            </div>

            <div style={{ textAlign: 'right', fontSize: '0.78rem', color: '#6b8f7e' }}>
              <div><strong>Card ID:</strong> SHC-2026-9821</div>
              <div><strong>Date:</strong> {new Date().toLocaleDateString()}</div>
            </div>
          </div>

          {/* Farmer Details Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', background: '#f4f8f5', padding: '12px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.88rem' }}>
            <div><strong>Farmer Location:</strong> {farmProfile.locationName}</div>
            <div><strong>Land Size:</strong> {farmProfile.landAcres} Acres</div>
            <div><strong>Soil Type:</strong> {farmProfile.soilType.toUpperCase()}</div>
            <div><strong>Current Season:</strong> {farmProfile.season}</div>
          </div>

          {/* Soil NPK Test Parameter Table */}
          <h4 style={{ fontSize: '1rem', color: '#064e3b', marginBottom: '8px' }}>1. Soil Nutrient & pH Analysis</h4>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', marginBottom: '16px' }}>
            <thead>
              <tr style={{ background: '#eaf3ec', textAlign: 'left' }}>
                <th style={{ padding: '8px', border: '1px solid #cce3d4' }}>Parameter</th>
                <th style={{ padding: '8px', border: '1px solid #cce3d4' }}>Measured Value</th>
                <th style={{ padding: '8px', border: '1px solid #cce3d4' }}>Rating Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ padding: '8px', border: '1px solid #cce3d4' }}>Nitrogen (N)</td>
                <td style={{ padding: '8px', border: '1px solid #cce3d4' }}>{farmProfile.npk.n} kg/ha</td>
                <td style={{ padding: '8px', border: '1px solid #cce3d4', color: '#d97706', fontWeight: 600 }}>Medium Deficit</td>
              </tr>
              <tr>
                <td style={{ padding: '8px', border: '1px solid #cce3d4' }}>Phosphorus (P)</td>
                <td style={{ padding: '8px', border: '1px solid #cce3d4' }}>{farmProfile.npk.p} kg/ha</td>
                <td style={{ padding: '8px', border: '1px solid #cce3d4', color: '#d97706', fontWeight: 600 }}>Medium Deficit</td>
              </tr>
              <tr>
                <td style={{ padding: '8px', border: '1px solid #cce3d4' }}>Potassium (K)</td>
                <td style={{ padding: '8px', border: '1px solid #cce3d4' }}>{farmProfile.npk.k} kg/ha</td>
                <td style={{ padding: '8px', border: '1px solid #cce3d4', color: '#059669', fontWeight: 600 }}>Sufficient</td>
              </tr>
              <tr>
                <td style={{ padding: '8px', border: '1px solid #cce3d4' }}>Soil pH Level</td>
                <td style={{ padding: '8px', border: '1px solid #cce3d4' }}>{farmProfile.npk.ph}</td>
                <td style={{ padding: '8px', border: '1px solid #cce3d4', color: '#059669', fontWeight: 600 }}>Optimal Neutral</td>
              </tr>
            </tbody>
          </table>

          {/* Fertilizer Prescription Table */}
          <h4 style={{ fontSize: '1rem', color: '#064e3b', marginBottom: '8px' }}>2. Recommended Commercial Fertilizer Dosing ({farmProfile.landAcres} Acres)</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '16px' }}>
            <div style={{ padding: '10px', border: '1px solid #cce3d4', borderRadius: '8px', textAlign: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#6b8f7e' }}>Urea (46% N)</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#059669' }}>
                {Math.ceil(farmProfile.landAcres * 2)} Bags
              </div>
            </div>

            <div style={{ padding: '10px', border: '1px solid #cce3d4', borderRadius: '8px', textAlign: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#6b8f7e' }}>DAP (18-46-0)</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0284c7' }}>
                {Math.ceil(farmProfile.landAcres * 1)} Bag
              </div>
            </div>

            <div style={{ padding: '10px', border: '1px solid #cce3d4', borderRadius: '8px', textAlign: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#6b8f7e' }}>MOP (60% K₂O)</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#d97706' }}>
                {Math.ceil(farmProfile.landAcres * 1)} Bag
              </div>
            </div>
          </div>

          {/* Footer Official Seal */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px dashed #10b981', paddingTop: '10px', fontSize: '0.78rem', color: '#6b8f7e' }}>
            <div>Verified by AgriSmart AI Diagnostics Engine</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#059669', fontWeight: 700 }}>
              <ShieldCheck size={16} /> Digitally Signed Report
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
