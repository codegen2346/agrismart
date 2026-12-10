import React, { useState } from 'react';
import { Landmark, FileText, CheckCircle, ExternalLink, Search, Volume2, ShieldCheck, HelpCircle } from 'lucide-react';
import { GOVT_SCHEMES } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';

export default function GovernmentSchemes({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedScheme, setSelectedScheme] = useState(GOVT_SCHEMES[0]);

  const filteredSchemes = GOVT_SCHEMES.filter(s => 
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    s.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleListenScheme = (scheme) => {
    const text = `${scheme.name}. Benefit: ${scheme.benefit}. Eligibility: ${scheme.eligibility}. Required documents: ${scheme.documentsNeeded.join(', ')}`;
    speakText(text, currentLang);
  };

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      
      {/* Top Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(139, 92, 246, 0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Landmark size={24} style={{ color: 'var(--emerald-500)' }} />
              Government Schemes, Subsidies & Insurance Portal
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Verified directory of central & state agricultural cash transfers, crop insurance & equipment subsidies.
            </p>
          </div>
          <button className="btn btn-accent" onClick={() => handleListenScheme(selectedScheme)}>
            <Volume2 size={18} />
            {t.voice.listen}
          </button>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="glass-card" style={{ padding: '16px', marginBottom: '20px' }}>
        <div style={{ position: 'relative' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search scheme name or benefit (e.g. PM-KISAN, Drip Subsidy, Insurance)..."
            className="form-control"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '38px', width: '100%' }}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '20px' }}>
        
        {/* Scheme Selector List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h3 style={{ fontSize: '1.1rem', margin: 0 }}>Available Agricultural Schemes</h3>

          {filteredSchemes.map((scheme) => (
            <button
              key={scheme.id}
              onClick={() => setSelectedScheme(scheme)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                padding: '14px 16px',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                background: selectedScheme.id === scheme.id ? 'var(--bg-tertiary)' : 'var(--bg-card)',
                cursor: 'pointer',
                transition: 'var(--transition)',
                textAlign: 'left'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: '4px' }}>
                <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>
                  {scheme.category}
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--emerald-600)', fontWeight: 600 }}>
                  {scheme.status}
                </span>
              </div>
              <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', margin: '4px 0' }}>
                {scheme.name}
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                {scheme.benefit}
              </p>
            </button>
          ))}
        </div>

        {/* Scheme Detail & Application Guide */}
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', marginBottom: '16px' }}>
            <div>
              <span className="badge badge-info" style={{ marginBottom: '8px' }}>
                Official Government Program
              </span>
              <h3 style={{ fontSize: '1.5rem', color: 'var(--text-primary)', margin: '4px 0' }}>
                {selectedScheme.name}
              </h3>
              <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Category: <strong>{selectedScheme.category}</strong>
              </span>
            </div>

            <a
              href={selectedScheme.link}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={16} /> Direct Official Portal
            </a>
          </div>

          {/* Scheme Benefit Highlight Box */}
          <div style={{ padding: '16px', background: 'var(--emerald-glow)', borderRadius: '14px', border: '1px solid rgba(16, 185, 129, 0.3)', marginBottom: '20px' }}>
            <h4 style={{ fontSize: '1rem', color: 'var(--emerald-900)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={20} /> Benefit & Subsidy Grant Breakdown:
            </h4>
            <p style={{ fontSize: '0.95rem', color: 'var(--emerald-800)', fontWeight: 600, margin: 0 }}>
              {selectedScheme.benefit}
            </p>
          </div>

          {/* Eligibility Criteria */}
          <div style={{ marginBottom: '20px' }}>
            <h4 style={{ fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <HelpCircle size={18} style={{ color: 'var(--sky-500)' }} />
              Eligibility Criteria:
            </h4>
            <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
              {selectedScheme.eligibility}
            </p>
          </div>

          {/* Required Documents Checklist */}
          <div>
            <h4 style={{ fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={18} style={{ color: 'var(--emerald-500)' }} />
              Required Document Checklist for Application:
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
              {selectedScheme.documentsNeeded.map((doc, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: 'var(--bg-tertiary)',
                    border: '1px solid var(--border-color)',
                    fontSize: '0.88rem',
                    fontWeight: 500
                  }}
                >
                  <CheckCircle size={16} style={{ color: 'var(--emerald-500)', flexShrink: 0 }} />
                  <span>{doc}</span>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
