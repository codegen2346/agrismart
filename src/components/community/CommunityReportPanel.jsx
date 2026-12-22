import React, { useEffect, useState } from 'react';
import { CheckCircle2, FlaskConical, Info, Loader2, MapPin, ScanSearch, Send, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import * as api from '../../services/alertsApi';
import './community.css';

/**
 * Community disease reporting (farmer side).
 * Only the bundled, clearly labelled demonstration sample can be analysed and shared here. Its result is a
 * predefined fixture — not an AI diagnosis, no confidence score. District and crop come from the farmer's
 * confirmed server profile. Sharing needs explicit consent.
 */
export default function CommunityReportPanel() {
  const { currentUser } = useAuth();
  const enabled = Boolean(currentUser && !currentUser.offline && currentUser.role === 'farmer');
  const [samples, setSamples] = useState(null);
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState('');
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!enabled) return;
    api.communitySamples().then((r) => setSamples(r.enabled ? r.samples : [])).catch(() => setSamples([]));
  }, [enabled]);

  if (!enabled || !samples || samples.length === 0) return null;

  const pick = (s) => { setSelected(s); setResult(null); setDone(null); setErr(''); setConsent(false); };
  const analyze = async () => {
    setBusy('analyze'); setErr('');
    try { setResult(await api.communityAnalyze(selected.sample_id)); } catch (e) { setErr(e.message); }
    setBusy('');
  };
  const submit = async () => {
    if (!consent) { setErr('Please tick the consent box to share this observation.'); return; }
    setBusy('submit'); setErr('');
    try { setDone(await api.communityReport(selected.sample_id, true)); } catch (e) { setErr(e.message); }
    setBusy('');
  };

  const farm = result?.farm;
  return (
    <section className="card community-report" aria-labelledby="cr-title" data-testid="community-report">
      <div className="card-head">
        <h3 id="cr-title"><Users size={18} /> Community disease reporting</h3>
        <span className="badge badge-warning"><FlaskConical size={12} /> Demonstration mode</span>
      </div>
      <div className="card-body stack">
        <p className="muted cr-lead">
          One farmer&apos;s scan, an entire community&apos;s early warning. Share an observation with your agricultural officer;
          when several farmers in a district report the same problem, the officer is asked to review it.
        </p>

        <div className="cr-samples" role="group" aria-label="Demonstration samples">
          {samples.map((s) => (
            <button key={s.sample_id} type="button" className={`cr-sample ${selected?.sample_id === s.sample_id ? 'active' : ''}`}
                    aria-pressed={selected?.sample_id === s.sample_id} onClick={() => pick(s)} data-testid={`sample-${s.sample_id}`}>
              <img src={s.image_url} alt="" />
              <span>{s.label}</span>
            </button>
          ))}
        </div>

        {selected && !result && (
          <button type="button" className="btn btn-primary" onClick={analyze} disabled={Boolean(busy)} data-testid="cr-analyze">
            {busy === 'analyze' ? <Loader2 size={16} className="crop-spin" /> : <ScanSearch size={16} />} Analyze Disease
          </button>
        )}

        {result && (
          <div className="cr-result" data-testid="cr-result">
            <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div className="stat-label">Suspected disease</div>
                <div className="cr-disease">{result.disease_label}</div>
              </div>
              <span className="badge badge-neutral">Demonstration fixture · not an AI diagnosis</span>
            </div>
            <dl className="cr-facts">
              <div><dt>Crop</dt><dd>{result.crop_label}</dd></div>
              <div><dt>Your farm district</dt><dd><MapPin size={13} /> {farm.district ? `${farm.district}, ${farm.state}` : 'Not set'}</dd></div>
              <div><dt>Typical symptoms</dt><dd>{result.symptoms}</dd></div>
            </dl>
            <p className="al-note"><Info size={14} /> {result.note}</p>

            {!done && (
              <>
                {!farm.location_confirmed && <p className="al-warn">Confirm your farm location in Officer Alerts before sharing.</p>}
                {farm.location_confirmed && !farm.grows_crop && <p className="al-warn">This is a {result.crop_label} sample, but {result.crop_label} is not one of your registered crops.</p>}
                <label className="al-check cr-consent">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="cr-consent" />
                  I agree to share this crop observation with the agricultural officer for regional monitoring.
                </label>
                <button type="button" className="btn btn-primary" onClick={submit} disabled={Boolean(busy) || !consent} data-testid="cr-submit">
                  {busy === 'submit' ? <Loader2 size={16} className="crop-spin" /> : <Send size={16} />} Submit Community Report
                </button>
              </>
            )}
          </div>
        )}

        {done && (
          <div className="callout cr-success" role="status" data-testid="cr-success">
            <CheckCircle2 size={18} />
            <div>
              <strong>Community report submitted successfully.</strong> Your observation has been recorded for officer review.
            </div>
          </div>
        )}
        {err && <p className="al-err" role="alert" data-testid="cr-error">{err}</p>}
      </div>
    </section>
  );
}
