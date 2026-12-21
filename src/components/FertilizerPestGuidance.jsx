import React, { useState, useMemo } from 'react';
import { Calculator, Leaf, Bug, Search, ShieldCheck, Package, Target } from 'lucide-react';
import { CROPS_DATA } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import { PageHeader, ListenButton, rangeFill } from './ui';

function NutrientSlider({ label, value, target, min, max, onChange }) {
  const deficit = Math.max(0, target - value);
  return (
    <div className="field">
      <div className="field-row">
        <span className="form-label">{label}</span>
        <span className="field-value">{value} kg/ha</span>
      </div>
      <input type="range" min={min} max={max} value={value} onChange={onChange} style={rangeFill(value, min, max)} aria-label={label} />
      <span className="field-hint">
        Crop needs {target} kg/ha ·{' '}
        {deficit > 0
          ? <span style={{ color: 'var(--orange-700)', fontWeight: 600 }}>short by {deficit}</span>
          : <span style={{ color: 'var(--green)', fontWeight: 600 }}>sufficient</span>}
      </span>
    </div>
  );
}

export default function FertilizerPestGuidance({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [selectedCropId, setSelectedCropId] = useState('wheat');
  const [currentSoilN, setCurrentSoilN] = useState(60); // kg/ha
  const [currentSoilP, setCurrentSoilP] = useState(25);
  const [currentSoilK, setCurrentSoilK] = useState(30);
  const [pestSearchQuery, setPestSearchQuery] = useState('');

  const targetCrop = useMemo(() => {
    return CROPS_DATA.find(c => c.id === selectedCropId) || CROPS_DATA[0];
  }, [selectedCropId]);

  // Fertilizer dosage calculations
  const nDeficitKgPerAcre = Math.max(0, (targetCrop.npkNeeded.n - currentSoilN) * 0.4);
  const pDeficitKgPerAcre = Math.max(0, (targetCrop.npkNeeded.p - currentSoilP) * 0.4);
  const kDeficitKgPerAcre = Math.max(0, (targetCrop.npkNeeded.k - currentSoilK) * 0.4);

  // Bag calculations (Urea 46% N, DAP 46% P & 18% N, MOP 60% K)
  const dapBagsPerAcre = Math.ceil((pDeficitKgPerAcre / 0.46) / 50); // 50kg bags
  const nProvidedByDap = (dapBagsPerAcre * 50) * 0.18;
  const remainingNDeficit = Math.max(0, nDeficitKgPerAcre - nProvidedByDap);
  const ureaBagsPerAcre = Math.ceil((remainingNDeficit / 0.46) / 50);
  const mopBagsPerAcre = Math.ceil((kDeficitKgPerAcre / 0.60) / 50);

  const totalUreaBags = ureaBagsPerAcre * farmProfile.landAcres;
  const totalDapBags = dapBagsPerAcre * farmProfile.landAcres;
  const totalMopBags = mopBagsPerAcre * farmProfile.landAcres;

  // Pests Database
  const PESTS_DATA = [
    {
      id: 'stem_borer',
      name: 'Yellow Stem Borer',
      crop: 'Paddy / Rice',
      etl: '2-3 dead hearts per sq meter',
      organic: 'Install Pheromone Traps (5/acre) + release Trichogramma japonicum egg parasitoid @ 20,000/acre',
      chemical: 'Spray Chlorantraniliprole 18.5 SC @ 60ml/acre or Cartap Hydrochloride 4G @ 7.5kg/acre'
    },
    {
      id: 'aphids',
      name: 'Mustard / Wheat Aphids',
      crop: 'Wheat & Mustard',
      etl: '25-30 aphids per terminal shoot',
      organic: 'Spray Neem Oil 10,000 PPM (3ml/L) or Chrysoperla carnea predator larvae',
      chemical: 'Spray Thiamethoxam 25 WG @ 80g/acre or Dimethoate 30 EC @ 1.5ml/L'
    },
    {
      id: 'fall_armyworm',
      name: 'Fall Armyworm (FAW)',
      crop: 'Maize / Corn',
      etl: '10% damaged whorls',
      organic: 'Apply Metarhizium anisopliae or Bacillus thuringiensis (Bt) @ 2g/L water',
      chemical: 'Spray Emamectin Benzoate 5 SG @ 80g/acre or Spinetoram 11.7 SC @ 100ml/acre'
    },
    {
      id: 'whitefly',
      name: 'Cotton Whitefly',
      crop: 'Bt Cotton',
      etl: '6-8 adults per leaf',
      organic: 'Yellow Sticky Traps (20/acre) + Neem seed kernel extract (NSKE 5%)',
      chemical: 'Spray Spiromesifen 22.9 SC @ 200ml/acre or Pyriproxyfen 10 EC @ 400ml/acre'
    }
  ];

  const filteredPests = PESTS_DATA.filter(p =>
    p.name.toLowerCase().includes(pestSearchQuery.toLowerCase()) ||
    p.crop.toLowerCase().includes(pestSearchQuery.toLowerCase())
  );

  const handleListenFertilizer = () => {
    const text = `Fertilizer dosage for ${farmProfile.landAcres} acres of ${targetCrop.name}: Apply ${totalUreaBags} bags of Urea, ${totalDapBags} bags of DAP, and ${totalMopBags} bags of MOP. Combine with 2 tonnes of organic vermicompost per acre.`;
    speakText(text, currentLang);
  };

  const products = [
    {
      key: 'urea', name: 'Urea', grade: '46% N', role: 'Nitrogen source', total: totalUreaBags, perAcre: ureaBagsPerAcre,
      when: 'Apply in 3 split doses — basal, vegetative and booting stage.', color: 'var(--green)'
    },
    {
      key: 'dap', name: 'DAP', grade: '18-46-0', role: 'Phosphorus + nitrogen', total: totalDapBags, perAcre: dapBagsPerAcre,
      when: 'Apply the full dose as basal during final ploughing.', color: 'var(--water)'
    },
    {
      key: 'mop', name: 'MOP', grade: '60% K₂O', role: 'Potassium source', total: totalMopBags, perAcre: mopBagsPerAcre,
      when: 'Improves grain weight and disease resistance.', color: 'var(--orange)'
    }
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Fertilizer & pest guide"
        title="Feed your soil, protect your crop"
        description="Choose a crop and enter your soil test values to get bag-wise fertilizer doses, then look up integrated pest management (IPM) guidance."
        actions={<ListenButton onClick={handleListenFertilizer} label={t.voice.listen} />}
      />

      {/* Crop selection */}
      <section>
        <div className="stat-label" style={{ marginBottom: 10 }}>Select your crop</div>
        <div className="row wrap" style={{ gap: 8 }}>
          {CROPS_DATA.map(c => (
            <button
              key={c.id}
              className={`chip ${selectedCropId === c.id ? 'active' : ''}`}
              onClick={() => setSelectedCropId(c.id)}
              style={{ padding: '8px 14px', fontSize: '0.86rem' }}
              aria-pressed={selectedCropId === c.id}
            >
              {c.name}
            </button>
          ))}
        </div>
      </section>

      <div className="split">
        {/* Soil test inputs */}
        <aside className="card sticky-col">
          <div className="card-head">
            <h3><Calculator size={18} /> Soil test values</h3>
          </div>
          <div className="card-body">
            <NutrientSlider label="Available nitrogen (N)" value={currentSoilN} target={targetCrop.npkNeeded.n} min={10} max={150}
              onChange={(e) => setCurrentSoilN(parseInt(e.target.value))} />
            <NutrientSlider label="Available phosphorus (P)" value={currentSoilP} target={targetCrop.npkNeeded.p} min={5} max={100}
              onChange={(e) => setCurrentSoilP(parseInt(e.target.value))} />
            <NutrientSlider label="Available potassium (K)" value={currentSoilK} target={targetCrop.npkNeeded.k} min={10} max={120}
              onChange={(e) => setCurrentSoilK(parseInt(e.target.value))} />
          </div>
          <div className="card-foot row" style={{ gap: 8 }}>
            <Target size={15} />
            <span>Target for {targetCrop.name}: N {targetCrop.npkNeeded.n} · P {targetCrop.npkNeeded.p} · K {targetCrop.npkNeeded.k} kg/ha</span>
          </div>
        </aside>

        {/* Dosage */}
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <div>
                <h3><Package size={18} /> Fertilizer plan</h3>
                <div className="sub" style={{ marginTop: 2 }}>{targetCrop.name} · {farmProfile.landAcres} acres · 50 kg bags</div>
              </div>
            </div>

            <div className="grid-3" style={{ gap: 0 }}>
              {products.map((p, i) => (
                <div key={p.key} style={{ padding: '20px 22px', borderLeft: i ? '1px solid var(--line)' : 0 }} className="dose-cell">
                  <div className="row" style={{ gap: 8 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: p.color }} />
                    <span className="stat-label">{p.role}</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: 10 }}>
                    {p.name} <span className="muted" style={{ fontWeight: 500, fontSize: '0.84rem' }}>({p.grade})</span>
                  </div>
                  <div className="stat-hero" style={{ fontSize: '2.2rem', marginTop: 8 }}>
                    {p.total}<span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--muted)', marginLeft: 6, letterSpacing: 0 }}>bags</span>
                  </div>
                  <div className="stat-sub">{p.perAcre} bag{p.perAcre === 1 ? '' : 's'} per acre</div>
                  <p className="ink-2" style={{ fontSize: '0.82rem', marginTop: 12, lineHeight: 1.5 }}>{p.when}</p>
                </div>
              ))}
            </div>

            <div className="card-foot row" style={{ gap: 12, alignItems: 'flex-start', color: 'var(--ink-2)' }}>
              <Leaf size={18} style={{ color: 'var(--green)', flexShrink: 0, marginTop: 1 }} />
              <span>
                <strong style={{ color: 'var(--ink)' }}>Add organic matter:</strong> combine with <strong style={{ color: 'var(--ink)' }}>{(farmProfile.landAcres * 2).toFixed(1)} tonnes</strong> of vermicompost and Azotobacter / PSB bio-fertilizer slurry (2 kg/acre) to restore soil carbon and microbial life.
              </span>
            </div>
          </section>
        </div>
      </div>

      {/* Pest guide */}
      <section className="card">
        <div className="card-head wrap" style={{ flexWrap: 'wrap' }}>
          <div>
            <h3><Bug size={18} /> Pest guide</h3>
            <div className="sub" style={{ marginTop: 2 }}>Act when pest levels cross the economic threshold (ETL)</div>
          </div>
          <div className="input-icon" style={{ width: 280, maxWidth: '100%' }}>
            <Search size={16} />
            <input
              type="text"
              placeholder="Search pest or crop…"
              className="form-control"
              value={pestSearchQuery}
              onChange={(e) => setPestSearchQuery(e.target.value)}
              style={{ height: 38 }}
            />
          </div>
        </div>

        {filteredPests.length === 0 ? (
          <div className="empty">No pests match “{pestSearchQuery}”.</div>
        ) : (
          <div className="grid-2" style={{ padding: 22 }}>
            {filteredPests.map((pest) => (
              <article key={pest.id} className="panel-sunken" style={{ padding: 18, background: 'var(--surface-2)' }}>
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <h4 style={{ fontSize: '0.98rem' }}>{pest.name}</h4>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>{pest.crop}</div>
                  </div>
                  <div className="icon-tile sm danger"><Bug size={16} /></div>
                </div>

                <div className="badge badge-warning" style={{ marginTop: 12, whiteSpace: 'normal' }}>ETL: {pest.etl}</div>

                <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
                  <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
                    <Leaf size={15} style={{ color: 'var(--green)', flexShrink: 0, marginTop: 3 }} />
                    <div style={{ fontSize: '0.85rem' }}>
                      <div style={{ fontWeight: 600 }}>{t.common.organic}</div>
                      <div className="ink-2">{pest.organic}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
                    <ShieldCheck size={15} style={{ color: 'var(--water)', flexShrink: 0, marginTop: 3 }} />
                    <div style={{ fontSize: '0.85rem' }}>
                      <div style={{ fontWeight: 600 }}>{t.common.chemical}</div>
                      <div className="ink-2">{pest.chemical}</div>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
