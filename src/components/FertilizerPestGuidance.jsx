import React, { useState, useMemo } from 'react';
import { FlaskConical, ShieldAlert, Leaf, Calculator, Volume2, Check, Sparkles, Bug, Search } from 'lucide-react';
import { CROPS_DATA } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';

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

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      
      {/* Top Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(6, 78, 59, 0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <FlaskConical size={24} style={{ color: 'var(--emerald-500)' }} />
              Soil Fertilizer Calculator & Pest IPM Guide
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Calculates precise NPK fertilizer bag doses & provides integrated pest management (IPM) bio-control solutions.
            </p>
          </div>
          <button className="btn btn-accent" onClick={handleListenFertilizer}>
            <Volume2 size={18} />
            {t.voice.listen}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '20px' }}>
        
        {/* Left Column: Soil NPK Input & Target Crop */}
        <div className="glass-card" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calculator size={20} style={{ color: 'var(--emerald-500)' }} />
            Soil Nutrient Testing Inputs
          </h3>

          <div className="form-group">
            <label className="form-label">Select Target Crop:</label>
            <select
              className="form-select"
              value={selectedCropId}
              onChange={(e) => setSelectedCropId(e.target.value)}
            >
              {CROPS_DATA.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '14px 0' }} />

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="form-label">Available Soil Nitrogen (N):</span>
              <strong>{currentSoilN} kg/ha</strong>
            </div>
            <input
              type="range"
              min="10"
              max="150"
              value={currentSoilN}
              onChange={(e) => setCurrentSoilN(parseInt(e.target.value))}
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="form-label">Available Soil Phosphorus (P):</span>
              <strong>{currentSoilP} kg/ha</strong>
            </div>
            <input
              type="range"
              min="5"
              max="100"
              value={currentSoilP}
              onChange={(e) => setCurrentSoilP(parseInt(e.target.value))}
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="form-label">Available Soil Potassium (K):</span>
              <strong>{currentSoilK} kg/ha</strong>
            </div>
            <input
              type="range"
              min="10"
              max="120"
              value={currentSoilK}
              onChange={(e) => setCurrentSoilK(parseInt(e.target.value))}
            />
          </div>

          <div style={{ marginTop: '16px', padding: '12px', background: 'var(--bg-tertiary)', borderRadius: '10px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            <strong>Target Requirement:</strong> N: {targetCrop.npkNeeded.n} | P: {targetCrop.npkNeeded.p} | K: {targetCrop.npkNeeded.k} kg/ha
          </div>
        </div>

        {/* Right Column: Calculated Commercial Bags & IPM Pest Hub */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Fertilizer Bag Requirements Card */}
          <div className="glass-panel" style={{ padding: '24px', borderRadius: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div>
                <span className="badge badge-success">NPK Balance Dosage</span>
                <h3 style={{ fontSize: '1.4rem', margin: '4px 0' }}>
                  Fertilizer Recommendation for {farmProfile.landAcres} Acres ({targetCrop.name})
                </h3>
              </div>
            </div>

            {/* Bag Dosage Grid */}
            <div className="grid-3">
              
              {/* Urea */}
              <div className="glass-card" style={{ padding: '16px', borderTop: '4px solid var(--emerald-500)' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Nitrogen Source</span>
                <h4 style={{ fontSize: '1.2rem', margin: '4px 0' }}>Urea (46% N)</h4>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--emerald-600)' }}>
                  {totalUreaBags} Bags
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  ({ureaBagsPerAcre} bags/acre of 50kg)
                </span>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px', margin: 0 }}>
                  Apply in 3 split doses (Basal, Vegetative & Booting stage).
                </p>
              </div>

              {/* DAP */}
              <div className="glass-card" style={{ padding: '16px', borderTop: '4px solid var(--sky-500)' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Phosphorus & Nitrogen</span>
                <h4 style={{ fontSize: '1.2rem', margin: '4px 0' }}>DAP (18-46-0)</h4>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--sky-600)' }}>
                  {totalDapBags} Bags
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  ({dapBagsPerAcre} bags/acre of 50kg)
                </span>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px', margin: 0 }}>
                  Apply full dose basal during final field plowing.
                </p>
              </div>

              {/* MOP */}
              <div className="glass-card" style={{ padding: '16px', borderTop: '4px solid var(--amber-500)' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Potassium Source</span>
                <h4 style={{ fontSize: '1.2rem', margin: '4px 0' }}>MOP (60% K₂O)</h4>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--amber-600)' }}>
                  {totalMopBags} Bags
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  ({mopBagsPerAcre} bags/acre of 50kg)
                </span>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px', margin: 0 }}>
                  Essential for grain weight & disease resistance.
                </p>
              </div>

            </div>

            {/* Organic Enrichment Box */}
            <div style={{ marginTop: '20px', padding: '14px', background: 'var(--bg-tertiary)', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Leaf size={24} style={{ color: 'var(--emerald-600)', flexShrink: 0 }} />
              <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                <strong>Organic Bio-Enrichment:</strong> Combine chemical fertilizers with <strong>{(farmProfile.landAcres * 2).toFixed(1)} tonnes</strong> of organic Vermicompost + Azotobacter / PSB bio-fertilizer slurry (2kg/acre) to restore soil organic carbon & microbial activity.
              </div>
            </div>
          </div>

          {/* Integrated Pest Management (IPM) Hub */}
          <div className="glass-card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Bug size={20} style={{ color: 'var(--rose-500)' }} />
                Pest & Weed Diagnostics Knowledge Base
              </h3>

              <div style={{ position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', left: '10px', top: '10px', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  placeholder="Search pest or crop..."
                  className="form-control"
                  value={pestSearchQuery}
                  onChange={(e) => setPestSearchQuery(e.target.value)}
                  style={{ paddingLeft: '32px', padding: '6px 12px 6px 32px', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            {/* Pests Accordion / Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filteredPests.map((pest) => (
                <div key={pest.id} style={{ padding: '14px', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <h4 style={{ fontSize: '1rem', margin: 0 }}>{pest.name}</h4>
                    <span className="badge badge-warning" style={{ fontSize: '0.68rem' }}>ETL: {pest.etl}</span>
                  </div>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Target Crop: {pest.crop}</span>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px', fontSize: '0.85rem' }}>
                    <div style={{ padding: '8px 10px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '8px', color: 'var(--emerald-800)' }}>
                      <strong>Organic Remedy:</strong> {pest.organic}
                    </div>
                    <div style={{ padding: '8px 10px', background: 'rgba(2, 132, 199, 0.1)', borderRadius: '8px', color: 'var(--sky-800)' }}>
                      <strong>Chemical Spray:</strong> {pest.chemical}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
