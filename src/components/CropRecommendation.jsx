import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Volume2, VolumeX, Mic, Download, Save, History, Sparkles, AlertTriangle, RefreshCw, Loader2, Pencil, MapPin, FlaskConical } from 'lucide-react';
import { speakText, stopSpeech, startListening } from '../utils/speech';
import { getCropT, reasonText, cropName } from '../utils/cropTranslations';
import { validateForm, buildPayload, initialForm, SAMPLE_FARM, SOIL_TYPES as SOIL_IDS } from '../utils/cropValidation';
import { getHealth, recommendCrops, saveRecommendation } from '../services/cropApi';
import { getClimate, getForecast } from '../services/weatherApi';
import CropInputForm from './crop/CropInputForm';
import EnvironmentPanel from './crop/EnvironmentPanel';
import CropResultCard from './crop/CropResultCard';
import CropComparison from './crop/CropComparison';
import CropHistory from './crop/CropHistory';
import { ReasonList } from './crop/CropExplanation';
import './crop/crop.css';

const VOICE_INTENT = /(పంట|crop|which|फसल|ఏ|grow|cultivate|సాగు)/i;

function buildSpeech(result, ct, lang) {
  const parts = [ct.speech.intro];
  if (!result.recommendations.length) {
    parts.push(ct.speech.none);
  } else {
    result.recommendations.forEach((r, i) => {
      parts.push(ct.speech.top(i + 1, cropName(r.name, lang), Math.round(r.final_score)));
      if (r.reasons[0]) parts.push(`${ct.speech.reason} ${reasonText(r.reasons[0], lang)}`);
      if (i === 0 && r.risks[0]) parts.push(`${ct.speech.risk} ${reasonText(r.risks[0], lang)}`);
    });
  }
  parts.push(ct.speech.outro);
  return parts.join(' ');
}

function buildTextSummary(result, ct, lang, form) {
  const L = [];
  L.push(`AgriSmart — ${ct.title}`, `${new Date(result.timestamp).toLocaleString()} · ID ${result.recommendation_id}`);
  L.push(`${form.village || ''} ${form.district || ''} ${form.state} · ${form.farmArea} ${form.areaUnit} · ${ct.opt.soil[form.soilType]} · ${ct.seasons[form.season]}`);
  L.push(`${ct.r.method[result.method]} · ${ct.r.certainty}: ${ct.r.level[result.certainty]} · model ${result.model_version || '—'}`, '');
  if (!result.recommendations.length) L.push(ct.r.insufficient);
  result.recommendations.forEach((r) => {
    L.push(`#${r.rank} ${cropName(r.name, lang)} — ${ct.r.score} ${r.final_score}/100 (${ct.r.status[r.status]})`);
    r.reasons.slice(0, 3).forEach((x) => L.push(`   + ${reasonText(x, lang)}`));
    r.risks.slice(0, 3).forEach((x) => L.push(`   ! ${reasonText(x, lang)}`));
  });
  L.push('', `${ct.r.warnings}:`); result.warnings.forEach((w) => L.push(` - ${reasonText(w, lang)}`));
  L.push('', `${ct.r.nextSteps}:`); result.next_steps.forEach((s) => L.push(` - ${reasonText(s, lang)}`));
  L.push('', `${ct.r.sources}:`); result.data_sources.forEach((s) => L.push(` - ${s}`));
  L.push('', ct.r.scoreNote, ct.r.disclaimer);
  return L.join('\n');
}

export default function CropRecommendation({ farmProfile, currentLang }) {
  const lang = currentLang || 'en';
  const ct = useMemo(() => getCropT(lang), [lang]);
  const [form, setForm] = useState(() => initialForm(farmProfile));
  const [mode, setModeState] = useState('basic');
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [health, setHealth] = useState(null);
  const [climate, setClimate] = useState({ loading: false, data: null, error: null });
  const [forecast, setForecast] = useState({ data: null });
  const [compareIds, setCompareIds] = useState([]);
  const [selectedCrop, setSelectedCrop] = useState(null);
  const [saveState, setSaveState] = useState({ status: 'idle', error: '' });
  const [showHistory, setShowHistory] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState('');
  const [isSample, setIsSample] = useState(false);
  const resultsRef = useRef(null);
  const formRef = useRef(null);

  // Any edit by the farmer means the inputs are no longer the labelled sample.
  const setField = useCallback((k, v) => { setIsSample(false); setForm((f) => ({ ...f, [k]: v })); }, []);

  // Keep in step with the shared farm profile bar (soil, area, season).
  useEffect(() => {
    setForm((f) => ({
      ...f,
      soilType: SOIL_IDS.includes(farmProfile.soilType) ? farmProfile.soilType : f.soilType,
      farmArea: farmProfile.landAcres ?? f.farmArea,
      season: (farmProfile.season || f.season).toLowerCase(),
    }));
  }, [farmProfile.soilType, farmProfile.landAcres, farmProfile.season]);

  useEffect(() => { getHealth().then(setHealth).catch(() => setHealth({ status: 'down' })); }, []);
  useEffect(() => () => stopSpeech(), []);

  const setMode = (m) => {
    // NPK scales differ between modes (dataset scale vs kg/ha): never carry them over.
    setForm((f) => ({ ...f, nitrogen: '', phosphorus: '', potassium: '', soilCardConfirmed: false }));
    setErrors({});
    setIsSample(false);
    setModeState(m);
  };

  const lat = form.latitude; const lon = form.longitude; const season = form.season;
  const loadClimate = useCallback(async () => {
    if (lat === '' || lon === '' || form.manualClimate) return;
    setClimate({ loading: true, data: null, error: null });
    try {
      const [c, fc] = await Promise.allSettled([getClimate(lat, lon, season), getForecast(lat, lon)]);
      setClimate({ loading: false, data: c.status === 'fulfilled' ? c.value : null, error: c.status === 'rejected' ? c.reason.message : null });
      setForecast({ data: fc.status === 'fulfilled' ? fc.value : null });
    } catch (e) {
      setClimate({ loading: false, data: null, error: e.message });
    }
  }, [lat, lon, season, form.manualClimate]);
  useEffect(() => {
    const t = setTimeout(loadClimate, 600);
    return () => clearTimeout(t);
  }, [loadClimate]);

  const runRecommendation = async (f, m) => {
    const errs = validateForm(f, m);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setApiError({ message: ct.err.fixErrors });
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setLoading(true); setApiError(null); setSaveState({ status: 'idle', error: '' }); setSelectedCrop(null); setCompareIds([]);
    try {
      const r = await recommendCrops(buildPayload(f, m));
      setResult(r);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) {
      setApiError({ message: e.message, details: e.details, code: e.code });
    } finally {
      setLoading(false);
    }
  };

  const submit = () => runRecommendation(form, mode);

  // Fills one labelled example farm and runs the real model + rules on it.
  const trySample = () => {
    const f = { ...form, ...SAMPLE_FARM.fields };
    setModeState(SAMPLE_FARM.mode);
    setForm(f);
    setIsSample(true);
    runRecommendation(f, SAMPLE_FARM.mode);
  };

  const listen = () => {
    if (speaking) { stopSpeech(); setSpeaking(false); return; }
    if (!result) return;
    if (!('speechSynthesis' in window)) { setVoiceMsg(ct.voice.unsupported); return; }
    const voices = window.speechSynthesis.getVoices();
    const hasVoice = voices.some((v) => v.lang?.toLowerCase().startsWith(lang));
    setVoiceMsg(voices.length && !hasVoice ? ct.voice.noVoice : '');
    const u = speakText(buildSpeech(result, ct, lang), lang);
    if (u) { setSpeaking(true); u.onend = () => setSpeaking(false); u.onerror = () => setSpeaking(false); }
  };

  const askByVoice = () => {
    setVoiceMsg(ct.actions.listening);
    startListening((transcript) => {
      setVoiceMsg(`“${transcript}”`);
      if (VOICE_INTENT.test(transcript)) submit();
      else setVoiceMsg(`“${transcript}” — ${ct.voice.notUnderstood}`);
    }, (err) => setVoiceMsg(`${err}`), lang);
  };

  const download = () => {
    const blob = new Blob([buildTextSummary(result, ct, lang, form)], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `agrismart-recommendation-${result.recommendation_id.slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const save = async () => {
    setSaveState({ status: 'saving', error: '' });
    try { await saveRecommendation(result.recommendation_id, selectedCrop); setSaveState({ status: 'saved', error: '' }); }
    catch (e) { setSaveState({ status: 'error', error: e.message }); }
  };

  const toggleCompare = (id) => setCompareIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids.length >= 4 ? ids : [...ids, id]));
  const allShown = result ? [...result.recommendations, ...result.alternatives, ...result.rule_only_alternatives] : [];
  const compared = allShown.filter((c) => compareIds.includes(c.crop_id));
  const backendDown = health?.status === 'down';

  const card = (c, i, highlight = false) => (
    <CropResultCard key={c.crop_id} ct={ct} lang={lang} crop={c} highlight={highlight}
                    compared={compareIds.includes(c.crop_id)} onToggleCompare={() => toggleCompare(c.crop_id)}
                    onSelect={() => setSelectedCrop(selectedCrop === c.crop_id ? null : c.crop_id)} selected={selectedCrop === c.crop_id}
                    farmArea={form.farmArea} areaUnit={form.areaUnit} />
  );

  return (
    <div className="crop-page">
      {/* Banner */}
      <div className="glass-panel crop-banner">
        <div>
          <h2 className="crop-title"><Compass size={24} style={{ color: 'var(--emerald-500)' }} /> {ct.title}</h2>
          <p className="crop-sub">{ct.subtitle}</p>
        </div>
        <div className="crop-banner-actions">
          <button type="button" className="btn btn-secondary crop-touch" onClick={trySample} disabled={loading || backendDown}>
            <FlaskConical size={18} /> {ct.actions.sample}
          </button>
          <button type="button" className="btn btn-outline crop-touch" onClick={askByVoice}><Mic size={18} /> {ct.actions.ask}</button>
        </div>
      </div>
      {backendDown && <p className="crop-error crop-banner-msg" role="alert"><AlertTriangle size={16} /> {ct.backendDown}</p>}
      {health?.model_loaded === false && <p className="crop-warn crop-banner-msg" role="status"><AlertTriangle size={16} /> {ct.backendModelDown}</p>}
      {isSample && <p className="crop-warn crop-banner-msg" role="status" data-testid="sample-note"><FlaskConical size={16} /> {ct.sampleNote}</p>}
      {voiceMsg && <p className="crop-hint crop-banner-msg" role="status">{voiceMsg}</p>}

      <div className="crop-layout">
        {/* Inputs column */}
        <div className="glass-card crop-inputs" ref={formRef}>
          {/* SECTION 1 — FARM PROFILE */}
          <div className="crop-section crop-profile">
            <h3 className="crop-h3"><MapPin size={18} /> {ct.sections.profile}</h3>
            <p className="crop-hint">
              {[form.village, form.district, form.state].filter(Boolean).join(', ') || '—'} · {form.farmArea || '—'} {ct.f[form.areaUnit]} ·{' '}
              {ct.opt.soil[form.soilType]} · {ct.seasons[form.season]} · {ct.f.water}: {ct.opt.water[form.waterAvailability]}
            </p>
          </div>
          <CropInputForm ct={ct} form={form} setField={setField} errors={errors} mode={mode} setMode={setMode} disabled={loading} />
          <EnvironmentPanel ct={ct} form={form} setField={setField} errors={errors} climate={climate} forecast={forecast} onRetry={loadClimate} />

          {/* SECTION 4 — ACTION */}
          <button type="button" className="btn btn-primary crop-find" onClick={submit} disabled={loading || backendDown}>
            {loading ? <><Loader2 size={20} className="crop-spin" /> {ct.actions.finding}</> : <><Sparkles size={20} /> {ct.actions.find}</>}
          </button>
          {apiError && (
            <div className="crop-error" role="alert">
              <AlertTriangle size={16} /> {apiError.message}
              {apiError.details?.length > 0 && <ul>{apiError.details.map((d, i) => <li key={i}>{d.field}: {d.message}</li>)}</ul>}
              {!loading && apiError.code && (
                <button type="button" className="btn btn-secondary crop-touch" onClick={submit}><RefreshCw size={16} /> {ct.actions.retry}</button>
              )}
            </div>
          )}
        </div>

        {/* Results column */}
        <div className="crop-results" ref={resultsRef} aria-live="polite">
          {showHistory && <CropHistory ct={ct} onClose={() => setShowHistory(false)} />}
          {!result && !loading && (
            <div className="glass-card crop-empty">
              <Compass size={40} style={{ color: 'var(--emerald-500)' }} />
              <p>{ct.r.empty}</p>
              <button type="button" className="btn btn-secondary crop-touch" onClick={() => setShowHistory(true)}><History size={16} /> {ct.actions.history}</button>
            </div>
          )}
          {loading && <div className="glass-card crop-empty" role="status"><Loader2 size={32} className="crop-spin" /><p>{ct.actions.finding}</p></div>}

          {result && !loading && (
            <>
              <div className="glass-panel crop-result-head">
                <div>
                  <h3 className="crop-h3">{ct.sections.results}</h3>
                  <span className="badge badge-info">{ct.r.method[result.method]}</span>{' '}
                  <span className={`badge ${result.certainty === 'medium' ? 'badge-warning' : 'badge-danger'}`}>{ct.r.certainty}: {ct.r.level[result.certainty]}</span>
                </div>
                <div className="crop-toolbar">
                  <button type="button" className="btn btn-accent crop-touch" onClick={listen}>{speaking ? <VolumeX size={16} /> : <Volume2 size={16} />} {speaking ? ct.actions.stop : ct.actions.listen}</button>
                  <button type="button" className="btn btn-secondary crop-touch" onClick={save} disabled={saveState.status === 'saving' || saveState.status === 'saved'}>
                    <Save size={16} /> {saveState.status === 'saved' ? ct.actions.saved : ct.actions.save}
                  </button>
                  <button type="button" className="btn btn-secondary crop-touch" onClick={() => setShowHistory(true)}><History size={16} /> {ct.actions.history}</button>
                  <button type="button" className="btn btn-secondary crop-touch" onClick={download}><Download size={16} /> {ct.actions.download}</button>
                  <button type="button" className="btn btn-secondary crop-touch" onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth' })}><Pencil size={16} /> {ct.actions.edit}</button>
                  <button type="button" className="btn btn-secondary crop-touch" onClick={submit}><RefreshCw size={16} /> {ct.actions.recalc}</button>
                </div>
                {saveState.error && <p className="crop-error" role="alert">{saveState.error}</p>}
              </div>

              {result.warnings.length > 0 && (
                <div className="glass-card crop-block"><h4 className="crop-h4">{ct.r.warnings}</h4><ReasonList items={result.warnings} lang={lang} /></div>
              )}

              {result.status === 'insufficient_suitability' && (
                <div className="glass-card crop-block crop-insufficient"><h4 className="crop-h4"><AlertTriangle size={18} /> {ct.r.insufficient}</h4></div>
              )}

              <div className="crop-cards">{result.recommendations.map((c, i) => card(c, i, i === 0))}</div>

              {compared.length > 0 && <div className="glass-panel crop-block"><CropComparison ct={ct} lang={lang} crops={compared} /></div>}
              {compared.length === 1 && <p className="crop-hint">{ct.cmp.selectHint}</p>}

              <div className="glass-card crop-block">
                <h4 className="crop-h4">{ct.r.nextSteps}</h4>
                <ul className="crop-reasons">{result.next_steps.map((s) => <li key={s.code}>→ {reasonText(s, lang)}</li>)}</ul>
              </div>

              {result.alternatives.length > 0 && (
                <details className="crop-details glass-card crop-block"><summary>{ct.r.alternatives} ({result.alternatives.length})</summary>
                  <div className="crop-cards">{result.alternatives.map((c, i) => card(c, i))}</div></details>
              )}
              {result.rule_only_alternatives.length > 0 && (
                <details className="crop-details glass-card crop-block"><summary>{ct.r.ruleOnly} ({result.rule_only_alternatives.length})</summary>
                  <div className="crop-cards">{result.rule_only_alternatives.map((c, i) => card(c, i))}</div></details>
              )}
              {result.ml_suggested_but_unsuitable.length > 0 && (
                <div className="glass-card crop-block"><h4 className="crop-h4">{ct.r.mlRejected}</h4>
                  {result.ml_suggested_but_unsuitable.map((x) => (
                    <div key={x.crop_id}><strong>{cropName(x.name, lang)}</strong> ({ct.r.mlProb} {(x.ml_probability * 100).toFixed(0)}%)
                      <ReasonList items={x.reasons} lang={lang} /></div>
                  ))}
                </div>
              )}
              <details className="crop-details glass-card crop-block"><summary>{ct.r.unsuitable} ({result.unsuitable.length})</summary>
                {result.unsuitable.map((x) => (
                  <div key={x.crop_id} className="crop-compat-row"><strong>{cropName(x.name, lang)}</strong><ReasonList items={x.reasons} lang={lang} /></div>
                ))}
              </details>
              <details className="crop-details glass-card crop-block"><summary>{ct.r.sources}</summary>
                <ul className="crop-reasons">{result.data_sources.map((s) => <li key={s}>{s}</li>)}</ul>
              </details>
              <p className="crop-hint crop-disclaimer">{ct.r.scoreNote} {ct.r.disclaimer}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
