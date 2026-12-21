import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, RefreshCw, Search, SlidersHorizontal, Undo2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFarmerAlerts } from '../../hooks/useFarmerAlerts';
import { listMyAlerts } from '../../services/alertsApi';
import { getAlertT } from '../../utils/alertStrings';
import { formatIST } from '../../utils/alertTime';
import AlertCard from './AlertCard';
import FarmLocationForm from './FarmLocationForm';
import './alerts.css';

const CATEGORIES = ['weather', 'crop_disease', 'pest_warning', 'irrigation', 'market_information', 'government_schemes',
  'crop_insurance', 'agricultural_advisory', 'emergency', 'general_announcement'];

export default function AlertsInbox({ lang, focusId }) {
  const at = getAlertT(lang);
  const { currentUser } = useAuth();
  const ctx = useFarmerAlerts();
  const [scope, setScope] = useState('active');
  const [read, setRead] = useState('');
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [data, setData] = useState({ items: [], withdrawn: [], total: 0 });
  const [state, setState] = useState({ loading: true, err: '' });
  const [editProfile, setEditProfile] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const load = useCallback(async () => {
    if (!ctx.enabled) return;
    setState((s) => ({ ...s, loading: true }));
    try {
      setData(await listMyAlerts({ scope, read, category, q: query, page_size: 100 }));
      setState({ loading: false, err: '' });
    } catch (e) { setState({ loading: false, err: e.message }); }
  }, [ctx.enabled, scope, read, category, query]);

  // Reload when filters change or the live feed changes (new / revoked / expired alerts).
  useEffect(() => { load(); }, [load, ctx.items]);

  useEffect(() => {
    if (focusId) document.querySelector(`[data-testid="alert-${focusId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [focusId, data]);

  if (currentUser?.offline) {
    return <div className="glass-card al-page"><p className="al-note">{at.offlineMode}</p></div>;
  }
  const needsProfile = !currentUser?.farm?.location_confirmed;
  // Withdrawal notices come after the live alerts, newest first; older ones are folded away.
  const withdrawn = [...(data.withdrawn || [])].sort((x, y) => new Date(y.at) - new Date(x.at));
  const withdrawnItem = (w) => (
    <li key={w.id} data-testid={`withdrawn-${w.id}`}>
      <strong>{w.title}</strong> — {w.status === 'superseded' ? at.superseded : at.withdrawn}
      {w.reason && <> {at.reason}: {w.reason}</>} <span className="al-dd-time">({formatIST(w.at, lang)})</span>
    </li>
  );
  const actions = {
    markRead: async (id) => { await ctx.markRead(id); await load(); },
    acknowledge: async (id) => { await ctx.acknowledge(id); await load(); },
    dismiss: async (id) => { await ctx.dismiss(id); await load(); },
  };

  return (
    <div className="al-page">
      <div className="glass-panel al-head">
        <div>
          <h2 className="al-h2"><Bell size={22} /> {at.inboxTitle}</h2>
          <p className="al-sub">{at.inboxSub}</p>
        </div>
        <span className={`al-conn ${ctx.status}`} role="status">{ctx.status === 'live' ? at.live : ctx.status === 'offline' ? at.offline : at.polling}</span>
      </div>

      {(needsProfile || editProfile) ? (
        <>
          {needsProfile && <p className="al-warn" role="status">{at.profile.missing}</p>}
          <FarmLocationForm lang={lang} onSaved={() => setEditProfile(false)} />
        </>
      ) : (
        <p className="al-note al-farm">
          {currentUser.farm.village ? `${currentUser.farm.village}, ` : ''}{currentUser.farm.district}, {currentUser.farm.state}
          {' · '}<button type="button" className="al-link" onClick={() => setEditProfile(true)}>{at.profile.edit}</button>
        </p>
      )}

      <div className="glass-card al-toolbar">
        <div className="al-seg" role="group" aria-label={at.status}>
          <button type="button" className={scope === 'active' ? 'on' : ''} aria-pressed={scope === 'active'} onClick={() => setScope('active')}>{at.scopeActive}</button>
          <button type="button" className={scope === 'all' ? 'on' : ''} aria-pressed={scope === 'all'} onClick={() => setScope('all')}>{at.scopeAll}</button>
        </div>
        <button type="button" className={`btn btn-outline al-touch ${showFilters ? 'active' : ''}`} aria-expanded={showFilters}
                onClick={() => setShowFilters((v) => !v)}><SlidersHorizontal size={16} /> {at.filterBtn}{read || category || query ? ' •' : ''}</button>
        {showFilters && <>
        <div className="al-seg" role="group" aria-label={at.filters.all}>
          {['', 'unread', 'read'].map((r) => (
            <button key={r || 'all'} type="button" className={read === r ? 'on' : ''} aria-pressed={read === r} onClick={() => setRead(r)}>
              {at.filters[r || 'all']}
            </button>
          ))}
        </div>
        <select className="form-select al-cat" value={category} aria-label={at.category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">{at.allCategories}</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{at.categories[c]}</option>)}
        </select>
        <form className="al-search" role="search" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }}>
          <input className="form-control" type="search" value={q} placeholder={at.search} aria-label={at.search} maxLength={100}
                 onChange={(e) => { setQ(e.target.value); if (!e.target.value) setQuery(''); }} />
          <button type="submit" className="btn btn-secondary al-touch" aria-label={at.search}><Search size={16} /></button>
        </form>
        <button type="button" className="btn btn-outline al-touch" disabled={!ctx.counts.unread} onClick={async () => { await ctx.readAll(); await load(); }}>
          <CheckCheck size={16} /> {at.markAll}
        </button>
        </>}
      </div>

      {state.err && (
        <p className="al-err" role="alert">{state.err} <button type="button" className="btn btn-outline al-touch" onClick={load}><RefreshCw size={14} /> {at.retry}</button></p>
      )}
      {state.loading && data.items.length === 0 && <p className="al-note">{at.loading}</p>}
      {!state.loading && !state.err && data.items.length === 0 && <p className="glass-card al-empty">{at.none}</p>}
      <div className="al-list">
        {data.items.map((a) => <AlertCard key={a.id} alert={a} lang={lang} actions={actions} expanded={a.id === focusId} highlight={a.id === focusId} />)}
      </div>

      {withdrawn.length > 0 && scope === 'active' && (
        <section className="glass-card al-withdrawn" aria-label={at.withdrawnTitle}>
          <h4><Undo2 size={16} /> {at.withdrawnTitle}</h4>
          <ul>{withdrawn.slice(0, 2).map(withdrawnItem)}</ul>
          {withdrawn.length > 2 && (
            <details>
              <summary className="al-link">{at.olderWithdrawn} ({withdrawn.length - 2})</summary>
              <ul>{withdrawn.slice(2).map(withdrawnItem)}</ul>
            </details>
          )}
        </section>
      )}

    </div>
  );
}
