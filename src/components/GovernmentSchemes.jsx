import React, { useState } from 'react';
import { Landmark, FileText, CheckCircle2, ExternalLink, Search, Gift, UserCheck, ChevronRight, Volume2 } from 'lucide-react';
import { GOVT_SCHEMES } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import { PageHeader, ListenButton } from './ui';

export default function GovernmentSchemes({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedScheme, setSelectedScheme] = useState(GOVT_SCHEMES[0]);
  const [category, setCategory] = useState('All'); // UI filter

  const categories = ['All', ...Array.from(new Set(GOVT_SCHEMES.map(s => s.category)))];

  const filteredSchemes = GOVT_SCHEMES.filter(s =>
    (s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.category.toLowerCase().includes(searchQuery.toLowerCase())) &&
    (category === 'All' || s.category === category)
  );

  const handleListenScheme = (scheme) => {
    const text = `${scheme.name}. Benefit: ${scheme.benefit}. Eligibility: ${scheme.eligibility}. Required documents: ${scheme.documentsNeeded.join(', ')}`;
    speakText(text, currentLang);
  };

  const shortName = (name) => name.split('(')[0].split(' - ')[0].trim();

  return (
    <div className="page">
      <PageHeader
        eyebrow="Government schemes"
        title="Subsidies & support for your farm"
        description="Central government schemes for income support, crop insurance, irrigation and equipment — with eligibility and the documents you need."
        actions={<ListenButton onClick={() => handleListenScheme(selectedScheme)} label={t.voice.listen} />}
      />

      {/* Search & filter */}
      <section className="card card-pad-sm">
        <div className="input-icon">
          <Search size={17} />
          <input
            type="text"
            placeholder="Search schemes — e.g. PM-KISAN, insurance, drip subsidy"
            className="form-control"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search schemes"
          />
        </div>
        <div className="row" style={{ gap: 8, marginTop: 12, overflowX: 'auto', paddingBottom: 2 }}>
          {categories.map(c => (
            <button
              key={c}
              className={`chip ${category === c ? 'active' : ''}`}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      <div className="split wide-left">
        {/* Scheme cards */}
        <div className="stack-sm">
          <div className="stat-label">{filteredSchemes.length} scheme{filteredSchemes.length === 1 ? '' : 's'}</div>

          {filteredSchemes.length === 0 && (
            <div className="card empty">No schemes match your search.</div>
          )}

          {filteredSchemes.map((scheme) => {
            const active = selectedScheme.id === scheme.id;
            return (
              <button
                key={scheme.id}
                onClick={() => setSelectedScheme(scheme)}
                className={`card card-interactive ${active ? 'is-active' : ''}`}
                style={{
                  textAlign: 'left',
                  padding: 18,
                  color: 'var(--ink)',
                  borderColor: active ? 'var(--green)' : undefined,
                  boxShadow: active ? 'inset 0 0 0 1px var(--green)' : undefined
                }}
                aria-pressed={active}
              >
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <span className="badge badge-neutral">{scheme.category}</span>
                  <span className="row" style={{ gap: 6, fontSize: '0.74rem', fontWeight: 600, color: 'var(--green)' }}>
                    <span className="dot" /> {scheme.status}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.98rem', marginTop: 12, lineHeight: 1.35, fontFamily: 'var(--font-display)' }}>
                  {shortName(scheme.name)}
                </div>
                <p className="muted" style={{ fontSize: '0.84rem', marginTop: 6, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                  {scheme.benefit}
                </p>
                <div className="row" style={{ gap: 4, marginTop: 12, fontSize: '0.8rem', fontWeight: 600, color: active ? 'var(--green)' : 'var(--ink-2)' }}>
                  {active ? 'Viewing details' : 'View details'} <ChevronRight size={14} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Scheme detail */}
        <section className="card sticky-col">
          <div className="card-body" style={{ paddingTop: 24 }}>
            <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
              <div className="icon-tile lg"><Landmark size={22} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="eyebrow" style={{ color: 'var(--muted)' }}>{selectedScheme.category}</div>
                <h2 style={{ fontSize: '1.3rem', marginTop: 4, letterSpacing: '-0.02em' }}>{selectedScheme.name}</h2>
                <span className="badge badge-success" style={{ marginTop: 10 }}><span className="dot" /> {selectedScheme.status}</span>
              </div>
            </div>
          </div>

          {/* Benefits */}
          <div className="card-body" style={{ borderTop: '1px solid var(--line)' }}>
            <div className="fieldset-title" style={{ marginBottom: 12 }}><Gift size={13} /> Benefits</div>
            <div className="panel-green" style={{ padding: '14px 16px', fontWeight: 600, fontSize: '0.95rem', lineHeight: 1.5 }}>
              {selectedScheme.benefit}
            </div>
          </div>

          {/* Eligibility */}
          <div className="card-body" style={{ borderTop: '1px solid var(--line)' }}>
            <div className="fieldset-title" style={{ marginBottom: 12 }}><UserCheck size={13} /> Who is eligible</div>
            <p className="ink-2" style={{ fontSize: '0.92rem' }}>{selectedScheme.eligibility}</p>
          </div>

          {/* Documents */}
          <div className="card-body" style={{ borderTop: '1px solid var(--line)' }}>
            <div className="fieldset-title" style={{ marginBottom: 12 }}><FileText size={13} /> Documents to keep ready</div>
            <ul className="check-list">
              {selectedScheme.documentsNeeded.map((doc, idx) => (
                <li key={idx}><CheckCircle2 size={16} />{doc}</li>
              ))}
            </ul>
          </div>

          <div className="card-foot row wrap" style={{ gap: 10 }}>
            <a
              href={selectedScheme.link}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              style={{ flex: '1 1 200px' }}
            >
              Apply on official portal <ExternalLink size={15} />
            </a>
            <button className="btn btn-secondary" onClick={() => handleListenScheme(selectedScheme)} style={{ flex: '0 1 auto' }}>
              <Volume2 size={16} /> Listen
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
