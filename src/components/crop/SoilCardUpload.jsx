import React, { useState } from 'react';
import { Upload, FileText, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { parseSoilCard, linesFromTesseract } from '../../utils/soilCardParser';

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];

async function pdfToImageOrLines(file) {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const page = await doc.getPage(1);
  // Digital PDFs: use the embedded text layer (exact, no OCR needed).
  const content = await page.getTextContent();
  const rows = {};
  for (const item of content.items) {
    const y = Math.round(item.transform[5]);
    rows[y] = (rows[y] ? rows[y] + ' ' : '') + item.str;
  }
  const lines = Object.keys(rows).sort((a, b) => b - a).map((y) => ({ text: rows[y], confidence: 99 }));
  if (lines.filter((l) => l.text.trim()).length >= 5) return { lines };
  // Scanned PDFs: render page 1 and OCR it.
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: canvas.getContext('2d'), viewport, canvas }).promise;
  return { canvas };
}

async function ocr(image) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(image, {}, { blocks: true, text: true });
    return linesFromTesseract(data);
  } finally {
    await worker.terminate();
  }
}

const FIELD_ORDER = [
  ['nitrogen', 'n'], ['phosphorus', 'p'], ['potassium', 'k'], ['ph', 'ph'], ['organicCarbon', 'oc'], ['ec', 'ec'],
];

export default function SoilCardUpload({ ct, form, setField, onExtracted }) {
  const [status, setStatus] = useState('idle'); // idle | reading | done | error
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [fileName, setFileName] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (!TYPES.includes(file.type)) { setStatus('error'); setError(ct.card.badType); return; }
    if (file.size > MAX_BYTES) { setStatus('error'); setError(ct.card.tooBig); return; }
    setFileName(file.name);
    setStatus('reading');
    try {
      let lines;
      if (file.type === 'application/pdf') {
        const r = await pdfToImageOrLines(file);
        lines = r.lines || (await ocr(r.canvas));
      } else {
        lines = await ocr(file);
      }
      const parsed = parseSoilCard(lines);
      setResult(parsed);
      if (!parsed.readable) { setStatus('error'); setError(ct.card.unreadable); }
      else setStatus('done');
      onExtracted(parsed);
    } catch (err) {
      console.warn('Soil card OCR failed:', err?.message);
      setStatus('error');
      setError(`${ct.card.unreadable} ${navigator.onLine ? '' : ct.card.offline}`);
    }
  };

  const vals = result?.values || {};
  return (
    <div className="crop-subcard">
      <label className="btn btn-outline crop-touch" style={{ cursor: 'pointer' }}>
        <Upload size={18} /> {ct.card.upload}
        <input type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" onChange={handleFile}
               style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} aria-label={ct.card.upload} />
      </label>
      <p className="crop-hint">{ct.card.types}. {ct.card.offline}</p>
      {fileName && <p className="crop-hint"><FileText size={14} /> {fileName}</p>}
      {status === 'reading' && <p className="crop-hint" role="status"><Loader2 size={16} className="crop-spin" /> {ct.card.reading}</p>}
      {error && <p className="crop-error" role="alert"><AlertTriangle size={16} /> {error}</p>}

      {status !== 'reading' && (
        <>
          <p className="crop-hint" style={{ marginTop: 10 }}><strong>{ct.card.verify}</strong></p>
          <div className="crop-grid-fields">
            {FIELD_ORDER.map(([key, label]) => {
              const v = vals[key];
              const formKey = key === 'organicCarbon' ? 'organicCarbon' : key;
              return (
                <div key={key} className={`form-group ${v?.uncertain ? 'crop-uncertain' : ''}`}>
                  <label className="form-label" htmlFor={`card-${key}`}>
                    {ct.f[label]} {v?.expectedUnit ? `(${v.expectedUnit})` : ''}
                  </label>
                  <input id={`card-${key}`} className="form-control" type="number" step="any" inputMode="decimal"
                         value={form[formKey] ?? ''} onChange={(e) => { setField(formKey, e.target.value); setField('soilCardConfirmed', false); }} />
                  <span className="crop-hint">
                    {v ? (v.uncertain ? `⚠ ${ct.card.uncertain}` : `OCR ${v.ocrConfidence}%`) : ct.card.notFound}
                    {v?.unit && v.expectedUnit && v.unit !== v.expectedUnit ? ` · ${v.unit}` : ''}
                  </span>
                </div>
              );
            })}
          </div>
          <label className="crop-check">
            <input type="checkbox" checked={!!form.soilCardConfirmed} onChange={(e) => setField('soilCardConfirmed', e.target.checked)} />
            {form.soilCardConfirmed ? <CheckCircle2 size={16} color="var(--emerald-600)" /> : null} {ct.card.confirm}
          </label>
          <p className="crop-hint">{ct.card.mlNote}</p>
        </>
      )}
    </div>
  );
}
