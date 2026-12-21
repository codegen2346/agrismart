import React, { useState } from 'react';
import { ChevronDown, Calculator } from 'lucide-react';
import { reasonText } from '../../utils/cropTranslations';
import { estimateEconomics } from '../../services/cropApi';

const kindIcon = { positive: '✓', warning: '⚠', negative: '✕', info: 'ℹ', missing: '?' };

export function ReasonList({ items, lang, empty }) {
  if (!items?.length) return empty ? <p className="crop-hint">{empty}</p> : null;
  return (
    <ul className="crop-reasons">
      {items.map((r, i) => (
        <li key={`${r.code}-${i}`} className={`kind-${r.kind}`}>
          <span aria-hidden="true">{kindIcon[r.kind] || '•'}</span> {reasonText(r, lang)}
        </li>
      ))}
    </ul>
  );
}

function Section({ title, children, defaultOpen = false }) {
  return (
    <details className="crop-details" open={defaultOpen}>
      <summary><ChevronDown size={16} /> {title}</summary>
      <div className="crop-details-body">{children}</div>
    </details>
  );
}

function EconomicsCalculator({ ct, crop, farmArea, areaUnit }) {
  const [v, setV] = useState({ yl: '', ye: '', yh: '', pl: '', pe: '', ph: '', cost: '', useMsp: false });
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setV({ ...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const num = (x) => (x === '' ? null : Number(x));
  const calc = async () => {
    setErr('');
    const body = { crop_id: crop.crop_id, farm_area: Number(farmArea), area_unit: areaUnit, use_msp_as_price: v.useMsp };
    if (num(v.ye) !== null) body.yield_per_area = { low: num(v.yl) ?? num(v.ye), expected: num(v.ye), high: num(v.yh) ?? num(v.ye) };
    if (num(v.pe) !== null) body.price_per_quintal = { low: num(v.pl) ?? num(v.pe), expected: num(v.pe), high: num(v.ph) ?? num(v.pe) };
    if (num(v.cost) !== null) body.cost_per_area = num(v.cost);
    try { setRes(await estimateEconomics(body)); } catch (e) { setErr(e.details?.[0]?.message || e.message); }
  };
  const rs = (x) => (x === null || x === undefined ? '—' : `₹${Math.round(x).toLocaleString('en-IN')}`);
  return (
    <div>
      <p className="crop-hint">{ct.r.econUnavailable}</p>
      <div className="crop-econ-grid">
        <span />{['low', 'expected', 'high'].map((s) => <span key={s} className="crop-hint">{ct.econ[s]}</span>)}
        <label className="crop-hint">{ct.econ.yieldPerAcre}</label>
        {['yl', 'ye', 'yh'].map((k) => <input key={k} aria-label={`${ct.econ.yieldPerAcre} ${k}`} className="form-control" type="number" min="0" inputMode="decimal" value={v[k]} onChange={set(k)} />)}
        <label className="crop-hint">{ct.econ.price}</label>
        {['pl', 'pe', 'ph'].map((k) => <input key={k} aria-label={`${ct.econ.price} ${k}`} className="form-control" type="number" min="0" inputMode="decimal" value={v[k]} onChange={set(k)} disabled={v.useMsp} />)}
        <label className="crop-hint">{ct.econ.cost}</label>
        <input aria-label={ct.econ.cost} className="form-control" type="number" min="0" inputMode="decimal" value={v.cost} onChange={set('cost')} />
      </div>
      {crop.msp && (
        <label className="crop-check"><input type="checkbox" checked={v.useMsp} onChange={set('useMsp')} />
          {ct.econ.useMsp} (₹{crop.msp.price_rs_per_quintal}, {crop.msp.season})</label>
      )}
      <button type="button" className="btn btn-secondary crop-touch" onClick={calc}><Calculator size={16} /> {ct.actions.calc}</button>
      {err && <p className="crop-error" role="alert">{err}</p>}
      {res && !res.scenarios && <p className="crop-warn">{res.message}</p>}
      {res?.scenarios && (
        <div className="crop-table-wrap">
          <table className="crop-table">
            <thead><tr><th /><th>{ct.econ.low}</th><th>{ct.econ.expected}</th><th>{ct.econ.high}</th></tr></thead>
            <tbody>
              {[['total_yield_quintal', ct.econ.totalYield, (x) => `${x} ${ct.econ.quintal}`], ['gross_revenue', ct.econ.gross, rs],
                ['total_cost', ct.econ.totalCost, rs], ['net_profit', ct.econ.net, rs],
                ['roi_pct', ct.econ.roi, (x) => (x === null ? '—' : `${x}%`)], ['break_even_price_per_quintal', ct.econ.breakEven, rs]].map(([k, l, f]) => (
                <tr key={k}><th>{l}</th>{['low', 'expected', 'high'].map((s) => <td key={s}>{f(res.scenarios[s][k])}</td>)}</tr>
              ))}
            </tbody>
          </table>
          {res.assumptions.map((a, i) => <p key={i} className="crop-hint">{a}</p>)}
          <p className="crop-hint"><strong>{res.disclaimer}</strong></p>
        </div>
      )}
    </div>
  );
}

export default function CropExplanation({ ct, lang, crop, farmArea, areaUnit }) {
  const c = crop.compatibility;
  const compatBlock = (keys) => keys.map((k) => c[k] && (
    <div key={k} className="crop-compat-row">
      <strong>{ct.r.compat[k]}: {c[k].score === null ? '—' : `${c[k].score}/100`} · {ct.r.status[c[k].status] || c[k].status}</strong>
      <ReasonList items={c[k].reasons} lang={lang} />
      {c[k].sources?.length > 0 && <p className="crop-hint">{ct.r.sources}: {c[k].sources.join('; ')}</p>}
    </div>
  ));
  return (
    <div className="crop-explanation">
      <Section title={ct.r.compat.soil} defaultOpen>{compatBlock(['soil'])}</Section>
      <Section title={ct.r.compat.climate}>{compatBlock(['temperature', 'rainfall'])}</Section>
      <Section title={ct.r.compat.water}>{compatBlock(['water'])}</Section>
      <Section title={ct.r.compat.season}>{compatBlock(['season', 'regional'])}</Section>
      {crop.ml_explanation?.length > 0 && (
        <Section title={ct.r.mlExplain}>
          <ul className="crop-reasons">
            {crop.ml_explanation.map((e) => (
              <li key={e.feature} className={e.position === 'within' ? 'kind-positive' : 'kind-warning'}>
                {ct.features[e.feature]}: <strong>{e.value}</strong> — {ct.r.trainingRange} {e.crop_training_range[0]}–{e.crop_training_range[1]}
                {' '}(Δ {e.contribution >= 0 ? '+' : ''}{(e.contribution * 100).toFixed(1)})
              </li>
            ))}
          </ul>
          <p className="crop-hint">Δ = change in the AI model’s probability for this crop if this value were replaced by the middle of its training range.</p>
        </Section>
      )}
      <Section title={ct.r.breakdown}>
        <ul className="crop-reasons">
          {Object.entries(crop.score.breakdown).map(([k, b]) => (
            <li key={k}>{ct.r.compat[k] || k}: {b.score}/100 × {ct.r.weight} {b.weight_effective}</li>
          ))}
          {crop.score.preference_adjustment !== 0 && <li>Preference adjustment: {crop.score.preference_adjustment > 0 ? '+' : ''}{crop.score.preference_adjustment}</li>}
        </ul>
        {crop.score.factors_missing.length > 0 && (
          <p className="crop-hint">{ct.r.factorsMissing}: {crop.score.factors_missing.map((k) => ct.r.compat[k] || k).join(', ')}</p>
        )}
        <p className="crop-hint">{ct.r.scoreNote}</p>
      </Section>
      <Section title={ct.r.risks}><ReasonList items={crop.risks} lang={lang} empty="—" /></Section>
      <Section title={ct.r.notes}>
        <ReasonList items={crop.notes} lang={lang} empty="—" />
        {crop.certainty && (
          <p className="crop-hint">{ct.r.certainty}: <strong>{ct.r.level[crop.certainty.level]}</strong> — {crop.certainty.notes.join(' ')}</p>
        )}
      </Section>
      <Section title={ct.r.economics}>
        {crop.msp && <p className="crop-hint">{ct.r.msp}: <strong>₹{crop.msp.price_rs_per_quintal}/quintal</strong> ({crop.msp.season}, {crop.msp.commodity}). {ct.r.mspNote} {crop.msp.source}</p>}
        <EconomicsCalculator ct={ct} crop={crop} farmArea={farmArea} areaUnit={areaUnit} />
      </Section>
    </div>
  );
}
