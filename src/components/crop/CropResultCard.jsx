import React, { useState } from 'react';
import { Award, Droplet, Clock, CalendarDays, BarChart2, CheckSquare, Square } from 'lucide-react';
import { cropName } from '../../utils/cropTranslations';
import CropExplanation, { ReasonList } from './CropExplanation';

const CROP_ICONS = {
  rice: '🌾', maize: '🌽', chickpea: '🫘', kidneybeans: '🫘', pigeonpeas: '🫛', mothbeans: '🫘', mungbean: '🫛', blackgram: '🫘',
  lentil: '🫘', pomegranate: '🍎', banana: '🍌', mango: '🥭', grapes: '🍇', watermelon: '🍉', muskmelon: '🍈', apple: '🍏',
  orange: '🍊', papaya: '🥭', coconut: '🥥', cotton: '☁️', jute: '🌿', coffee: '☕', groundnut: '🥜', sugarcane: '🎋',
  chilli: '🌶️', turmeric: '🫚', tomato: '🍅', sorghum: '🌾', pearl_millet: '🌾', foxtail_millet: '🌾',
};

const statusBadge = { suitable: 'badge-success', conditional: 'badge-warning', unsuitable: 'badge-danger' };

export default function CropResultCard({ ct, lang, crop, highlight, compared, onToggleCompare, farmArea, areaUnit, onSelect, selected }) {
  const [open, setOpen] = useState(false);
  const dur = crop.duration_days;
  return (
    <article className={`glass-card crop-card ${highlight ? 'crop-card-top' : ''}`} aria-label={cropName(crop.name, lang)}>
      <header className="crop-card-head">
        <span className="crop-icon" aria-hidden="true">{CROP_ICONS[crop.crop_id] || '🌱'}</span>
        <div style={{ minWidth: 0, flex: 1 }}>
          {crop.rank && (
            <span className={`badge ${highlight ? 'badge-success' : 'badge-info'}`}>
              {highlight && <Award size={14} />} {ct.r.rank} #{crop.rank}{highlight ? ` · ${ct.r.top}` : ''}
            </span>
          )}
          <h4 className="crop-name">{cropName(crop.name, lang)}{lang !== 'en' && <small> · {crop.name.en}</small>}</h4>
          <span className={`badge ${statusBadge[crop.status]}`}>{ct.r.status[crop.status]}</span>
        </div>
        <div className="crop-score" title={ct.r.scoreNote}>
          <strong>{crop.final_score ?? '—'}</strong>
          <span>{ct.r.score}</span>
        </div>
      </header>

      <dl className="crop-facts">
        <div><dt><Droplet size={14} /> {ct.r.water}</dt><dd>{ct.waterCat[crop.water_requirement.category] || '—'}
          {crop.water_requirement.need_mm_season ? ` (${crop.water_requirement.need_mm_season.join('–')} mm)` : ''}</dd></div>
        <div><dt><Clock size={14} /> {ct.r.duration}</dt><dd>{crop.perennial ? ct.r.perennial : dur ? `${dur[0]}–${dur[1]} ${ct.r.days}` : '—'}</dd></div>
        <div><dt><CalendarDays size={14} /> {ct.r.seasons}</dt><dd>{crop.perennial ? ct.r.perennial : (crop.seasons || []).map((s) => ct.seasons[s]).join(', ')}</dd></div>
        <div><dt>{ct.r.mlProb}</dt><dd>{crop.ml_probability === null ? ct.r.notInModel : `${(crop.ml_probability * 100).toFixed(1)}%`}</dd></div>
      </dl>

      <h5 className="crop-h5">{ct.r.reasons}</h5>
      <ReasonList items={crop.reasons.slice(0, 3)} lang={lang} empty="—" />
      {crop.risks.length > 0 && (<><h5 className="crop-h5">{ct.r.risks}</h5><ReasonList items={crop.risks.slice(0, 2)} lang={lang} /></>)}

      <div className="crop-card-actions">
        <button type="button" className="btn btn-outline crop-touch" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? ct.actions.hide : ct.actions.details}
        </button>
        {onToggleCompare && (
          <button type="button" className={`btn ${compared ? 'btn-primary' : 'btn-secondary'} crop-touch`} aria-pressed={compared} onClick={onToggleCompare}>
            {compared ? <CheckSquare size={16} /> : <BarChart2 size={16} />} {compared ? ct.actions.comparing : ct.actions.compare}
          </button>
        )}
        {onSelect && (
          <button type="button" className={`btn ${selected ? 'btn-primary' : 'btn-secondary'} crop-touch`} aria-pressed={selected} onClick={onSelect}>
            {selected ? <CheckSquare size={16} /> : <Square size={16} />} {ct.actions.select}
          </button>
        )}
      </div>
      {open && <CropExplanation ct={ct} lang={lang} crop={crop} farmArea={farmArea} areaUnit={areaUnit} />}
    </article>
  );
}
