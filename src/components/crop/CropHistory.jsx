import React, { useEffect, useState } from 'react';
import { History, Trash2, Loader2, X } from 'lucide-react';
import { listHistory, deleteHistory, updateHistory } from '../../services/cropApi';

export default function CropHistory({ ct, onClose }) {
  const [state, setState] = useState({ loading: true, items: [], error: '' });
  const load = async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try { setState({ loading: false, items: (await listHistory()).items, error: '' }); }
    catch (e) { setState({ loading: false, items: [], error: e.message }); }
  };
  useEffect(() => { load(); }, []);
  const remove = async (id) => { await deleteHistory(id); load(); };
  const rate = async (id, rating) => { await updateHistory(id, { rating }); load(); };
  return (
    <section className="glass-panel crop-history" aria-label={ct.hist.title}>
      <div className="crop-row-between">
        <h3 className="crop-h3"><History size={18} /> {ct.hist.title}</h3>
        <button type="button" className="btn btn-secondary crop-touch" onClick={onClose} aria-label={ct.actions.close}><X size={16} /></button>
      </div>
      <p className="crop-hint">{ct.hist.note}</p>
      {state.loading && <p className="crop-hint" role="status"><Loader2 size={16} className="crop-spin" /></p>}
      {state.error && <p className="crop-error" role="alert">{state.error}</p>}
      {!state.loading && !state.error && state.items.length === 0 && <p className="crop-hint">{ct.hist.empty}</p>}
      <ul className="crop-history-list">
        {state.items.map((h) => (
          <li key={h.id} className="glass-card">
            <div className="crop-row-between">
              <strong>{new Date(h.created_at).toLocaleString()}</strong>
              <button type="button" className="btn btn-secondary crop-touch" onClick={() => remove(h.id)} aria-label={ct.actions.delete}><Trash2 size={16} /></button>
            </div>
            <span className="crop-hint">
              {h.farm_profile.location?.district || h.farm_profile.location?.state} · {h.farm_profile.season} · {h.mode} · model {h.model_version || '—'}
            </span>
            <ol>{h.result.recommendations.map((r) => <li key={r.crop_id}>{r.name.en} — {r.final_score}</li>)}</ol>
            {h.selected_crop && <span className="badge badge-success">{ct.hist.chosen}: {h.selected_crop}</span>}
            <div className="crop-inline" role="group" aria-label={ct.hist.rate}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" className={`crop-star ${h.rating >= n ? 'on' : ''}`} onClick={() => rate(h.id, n)} aria-label={`${ct.hist.rate} ${n}`}>★</button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
