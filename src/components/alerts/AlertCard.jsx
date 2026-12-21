import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, ExternalLink, EyeOff, Paperclip, Square, Volume2, Send, Info } from 'lucide-react';
import { speakText, stopSpeech } from '../../utils/speech';
import { formatIST } from '../../utils/alertTime';
import { getAlertT, SEVERITY_BADGE } from '../../utils/alertStrings';
import { attachmentUrl, myFeedback, sendFeedback } from '../../services/alertsApi';
import { useCropNames } from './useCropNames';

// 'received' is covered by the "Got it" button, so it is not offered again here.
const FEEDBACK_TYPES = ['understood', 'need_assistance', 'affected', 'observation'];

export function speechTextFor(alert, at) {
  const c = alert.content;
  return `${at.severity[alert.severity]}. ${c.title}. ${c.description}. ${at.action}: ${c.recommended_action}`;
}

function FeedbackForm({ alert, at }) {
  const [type, setType] = useState('understood');
  const [text, setText] = useState('');
  const [state, setState] = useState({ busy: false, msg: '', err: '' });
  const [sent, setSent] = useState([]);
  useEffect(() => { myFeedback(alert.id).then((r) => setSent(r.items)).catch(() => {}); }, [alert.id]);

  const submit = async (e) => {
    e.preventDefault();
    if (type === 'observation' && text.trim().length < 5) { setState({ busy: false, msg: '', err: at.feedback.describeObs }); return; }
    setState({ busy: true, msg: '', err: '' });
    try {
      const r = await sendFeedback(alert.id, type, text.trim());
      setState({ busy: false, msg: r.created ? at.feedback.sent : at.feedback.already, err: '' });
      setText('');
      myFeedback(alert.id).then((x) => setSent(x.items)).catch(() => {});
    } catch (err) { setState({ busy: false, msg: '', err: err.message }); }
  };

  return (
    <form className="al-feedback" onSubmit={submit}>
      <h5>{at.feedback.title}</h5>
      <div className="al-chips" role="radiogroup" aria-label={at.feedback.title}>
        {FEEDBACK_TYPES.map((f) => (
          <button key={f} type="button" role="radio" aria-checked={type === f} className={`al-chip ${type === f ? 'on' : ''}`}
                  onClick={() => setType(f)}>
            {at.feedback[f]}{sent.some((s) => s.type === f) ? ' ✓' : ''}
          </button>
        ))}
      </div>
      {type === 'need_assistance' && <p className="al-note"><Info size={14} /> {at.feedback.assistNote}</p>}
      {type === 'observation' && <p className="al-note"><Info size={14} /> {at.feedback.obsNote}</p>}
      <label className="al-label" htmlFor={`fb-${alert.id}`}>{type === 'observation' ? at.feedback.describeObs : at.feedback.describe}</label>
      <textarea id={`fb-${alert.id}`} className="form-control" rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="btn btn-secondary al-touch" disabled={state.busy}><Send size={15} /> {at.feedback.send}</button>
      {state.msg && <p className="al-ok" role="status">{state.msg}</p>}
      {state.err && <p className="al-err" role="alert">{state.err}</p>}
    </form>
  );
}

export default function AlertCard({ alert, lang, actions, expanded: expandedProp, highlight }) {
  const at = getAlertT(lang);
  const crops = useCropNames();
  const [expanded, setExpanded] = useState(Boolean(expandedProp));
  const [speaking, setSpeaking] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [shownLang, setShownLang] = useState(alert.content.language);
  useEffect(() => { setShownLang(alert.content.language); }, [alert.content.language]);
  useEffect(() => () => stopSpeech(), []);
  useEffect(() => { if (expandedProp) setExpanded(true); }, [expandedProp]);
  // Opening an alert from the bell counts as reading it.
  useEffect(() => {
    if (expandedProp && alert.active && !alert.read_at) actions.markRead(alert.id).catch(() => {});
  }, [expandedProp]); // eslint-disable-line react-hooks/exhaustive-deps

  const version = alert.versions[shownLang] || alert.versions.en;
  const view = { ...alert, content: { ...alert.content, ...version, language: shownLang } };
  const active = alert.active;
  const isUnread = !alert.read_at;

  const run = async (fn) => {
    setBusy(true); setMsg('');
    try { await fn(); } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  };

  const toggleDetails = () => {
    const next = !expanded;
    setExpanded(next);
    if (next && isUnread && active) run(() => actions.markRead(alert.id));
  };

  const listen = () => {
    if (speaking) { stopSpeech(); setSpeaking(false); return; }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) { setMsg(at.voiceUnsupported); return; }
    const voices = window.speechSynthesis.getVoices();
    if (voices.length && !voices.some((v) => v.lang?.toLowerCase().startsWith(shownLang))) setMsg(at.noVoice);
    const u = speakText(speechTextFor(view, getAlertT(shownLang)), shownLang);
    if (u && typeof u === 'object') {
      setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
    }
  };

  const cropLabel = (alert.crops || []).length ? alert.crops.map((c) => crops(c, lang)).join(', ') : at.allCrops;
  const acked = Boolean(alert.acknowledged_at);
  return (
    <article className={`al-card sev-${alert.severity} ${isUnread && active ? 'unread' : ''} ${highlight ? 'highlight' : ''}`}
             aria-labelledby={`al-title-${alert.id}`} data-testid={`alert-${alert.id}`}>
      <header className="al-card-head">
        <div className="al-badges">
          <span className={`badge ${SEVERITY_BADGE[alert.severity]}`}>
            {alert.severity === 'critical' || alert.severity === 'warning' ? <AlertTriangle size={12} /> : <Info size={12} />} {at.severity[alert.severity]}
          </span>
          <span className="badge badge-neutral">{at.categories[alert.category]}</span>
          {alert.is_test && <span className="badge badge-warning">{at.testMsg}</span>}
          {!active && <span className="badge">{at.statusNames[alert.status] || alert.status}</span>}
          {active && isUnread && <span className="al-new">{at.unread}</span>}
        </div>
        <h4 id={`al-title-${alert.id}`} className="al-title">{view.content.title}</h4>
        {alert.version > 1 && <p className="al-note">{at.version}: {alert.correction_note}</p>}
      </header>

      <p className="al-desc">{view.content.description}</p>
      <div className="al-action"><strong>{at.whatToDo}:</strong> {view.content.recommended_action}</div>
      {alert.content.fallback && shownLang === 'en' && lang === 'te' && <p className="al-note">{at.fallbackLang}</p>}
      {alert.origin === 'weather_assisted' && <p className="al-note"><Info size={14} /> {at.forecastBased}</p>}

      <p className="al-byline">
        {at.from} <strong>{alert.issuing_officer.name}</strong> · {at.validUntil} {formatIST(alert.expires_at, lang)}
      </p>

      <div className="al-actions">
        {active && !acked && (
          <button type="button" className="btn btn-primary al-touch" disabled={busy} onClick={() => run(() => actions.acknowledge(alert.id))}>
            <CheckCircle2 size={16} /> {at.gotIt}
          </button>
        )}
        {acked && <span className="badge badge-success al-acked"><CheckCircle2 size={14} /> {at.gotItDone}</span>}
        <button type="button" className="btn btn-secondary al-touch al-listen" onClick={listen} aria-pressed={speaking}
                aria-label={speaking ? at.stop : at.listen} title={speaking ? at.stop : at.listen}>
          {speaking ? <Square size={16} /> : <Volume2 size={16} />}
        </button>
        <button type="button" className="btn btn-ghost al-touch" aria-expanded={expanded} onClick={toggleDetails}>
          {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />} {expanded ? at.less : at.more}
        </button>
      </div>
      {msg && <p className="al-note" role="status">{msg}</p>}

      {expanded && (
        <div className="al-details">
          <dl className="al-meta">
            <div><dt>{at.issuedBy}</dt><dd>{alert.issuing_officer.name} · {alert.issuing_officer.designation}</dd></div>
            <div><dt>{at.target}</dt><dd>{alert.target_summary}</dd></div>
            <div><dt>{at.crops}</dt><dd>{cropLabel}</dd></div>
            <div><dt>{at.published}</dt><dd>{formatIST(alert.published_at, lang)}</dd></div>
            <div><dt>{at.expires}</dt><dd>{formatIST(alert.expires_at, lang)}</dd></div>
            <div><dt>{at.sourceLabel}</dt><dd>{alert.source_name}</dd></div>
            <div><dt>{at.status}</dt><dd>
              {isUnread ? at.unread : at.read}
              {acked ? ` · ${at.gotItDone} (${formatIST(alert.acknowledged_at, lang)})` : alert.requires_acknowledgement ? ` · ${at.ackNeeded}` : ''}
            </dd></div>
          </dl>
          <div className="al-actions">
            {Object.keys(alert.versions).length > 1 && (
              <select className="form-select al-lang" value={shownLang} aria-label={at.languageShown} onChange={(e) => { stopSpeech(); setSpeaking(false); setShownLang(e.target.value); }}>
                {Object.keys(alert.versions).map((l) => <option key={l} value={l}>{l === 'te' ? 'తెలుగు' : l === 'en' ? 'English' : l}</option>)}
              </select>
            )}
            {alert.source_url && (
              <a className="btn btn-outline al-touch" href={alert.source_url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> {at.source}</a>
            )}
            {alert.has_attachment && (
              <a className="btn btn-outline al-touch" href={attachmentUrl(alert.id)} target="_blank" rel="noopener noreferrer"><Paperclip size={15} /> {at.attachment}</a>
            )}
            {alert.can_dismiss && (
              <button type="button" className="btn btn-outline al-touch" disabled={busy} onClick={() => run(() => actions.dismiss(alert.id))}><EyeOff size={15} /> {at.dismiss}</button>
            )}
          </div>
          {alert.weather_basis && (
            <div className="al-basis">
              <strong>{alert.weather_basis.source}</strong> · {alert.weather_basis.location} · {formatIST(alert.weather_basis.fetched_at, lang)}
              <ul>{alert.weather_basis.triggers.map((t, i) => <li key={i}>{t.reason}</li>)}</ul>
            </div>
          )}
          {(active || alert.status === 'expired') && <FeedbackForm alert={alert} at={at} />}
        </div>
      )}
    </article>
  );
}
