// Extract soil parameters from OCR text of an Indian Soil Health Card.
// Every extracted value is returned with a confidence flag; the farmer must
// confirm/correct values before they are used.

// Physically plausible ranges for Soil Health Card parameters (values outside
// are flagged as uncertain, not silently fixed).
export const PLAUSIBLE = {
  ph: [3, 11],
  ec: [0, 20],
  organicCarbon: [0, 5],
  nitrogen: [0, 1500],
  phosphorus: [0, 500],
  potassium: [0, 3000],
};

const FIELDS = [
  { key: 'ph', patterns: [/\bp\s*h\b/i, /soil\s*reaction/i], unit: '' },
  { key: 'ec', patterns: [/\bE\.?\s*C\.?\b/, /electrical\s*conductivity/i], unit: 'dS/m' },
  { key: 'organicCarbon', patterns: [/organic\s*carbon/i, /\bO\.?\s*C\.?\b/], unit: '%' },
  { key: 'nitrogen', patterns: [/available\s*nitrogen/i, /nitrogen/i, /\(\s*N\s*\)/, /^\s*N\b/m], unit: 'kg/ha' },
  { key: 'phosphorus', patterns: [/available\s*phosph/i, /phosph/i, /\(\s*P\s*\)/, /P2O5/i], unit: 'kg/ha' },
  { key: 'potassium', patterns: [/available\s*potass/i, /potass/i, /\(\s*K\s*\)/, /K2O/i], unit: 'kg/ha' },
];

const NUM = /(-?\d+(?:[.,]\d+)?)/g;
const UNIT_RX = /(kg\s*\/\s*ha|kg\s*per\s*ha|ppm|mg\s*\/\s*kg|d\s*s\s*\/\s*m|ds\/m|mmhos?\s*\/\s*cm|%)/i;
const DATE_RX = /(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})/;

function normaliseUnit(u) {
  if (!u) return null;
  const s = u.toLowerCase().replace(/\s+/g, '');
  if (s.startsWith('kg')) return 'kg/ha';
  if (s === 'ppm' || s.startsWith('mg/kg')) return 'ppm';
  if (s.startsWith('ds') || s.startsWith('mmho')) return 'dS/m';
  if (s === '%') return '%';
  return s;
}

/**
 * @param {Array<{text:string, confidence:number}>} lines OCR lines (confidence 0–100)
 * @returns {{values: Object, testDate: string|null, rawLineCount: number, readable: boolean}}
 */
export function parseSoilCard(lines) {
  const values = {};
  for (const f of FIELDS) {
    for (const line of lines) {
      const text = line.text || '';
      const match = f.patterns.find((p) => p.test(text));
      if (!match) continue;
      // Numbers after the label (skip numbers that are part of the label, e.g. P2O5)
      const after = text.slice(text.search(match) + (text.match(match)?.[0].length || 0)).replace(/P2O5|K2O/gi, '');
      const nums = [...after.matchAll(NUM)].map((m) => parseFloat(m[1].replace(',', '.')));
      if (!nums.length) continue;
      const value = nums[0];
      const unit = normaliseUnit(after.match(UNIT_RX)?.[1]) || null;
      const [lo, hi] = PLAUSIBLE[f.key];
      const reasons = [];
      if (line.confidence < 70) reasons.push('lowOcrConfidence');
      if (value < lo || value > hi) reasons.push('implausibleValue');
      if (f.unit && unit && unit !== f.unit) reasons.push('unexpectedUnit');
      if (f.unit && !unit) reasons.push('unitNotFound');
      values[f.key] = {
        value,
        unit: unit || f.unit || null,
        expectedUnit: f.unit || null,
        ocrConfidence: Math.round(line.confidence),
        uncertain: reasons.length > 0,
        reasons,
        sourceLine: text.trim().slice(0, 120),
      };
      break;
    }
  }
  const dateLine = lines.find((l) => /date|sampl|test/i.test(l.text) && DATE_RX.test(l.text));
  const found = Object.keys(values).length;
  return {
    values,
    testDate: dateLine ? dateLine.text.match(DATE_RX)[1] : null,
    rawLineCount: lines.length,
    readable: found >= 2,
  };
}

// Convert tesseract.js output (blocks → paragraphs → lines) to simple lines.
export function linesFromTesseract(data) {
  const out = [];
  for (const b of data?.blocks || []) {
    for (const p of b.paragraphs || []) {
      for (const l of p.lines || []) out.push({ text: l.text, confidence: l.confidence });
    }
  }
  if (!out.length && data?.text) {
    for (const t of data.text.split('\n')) if (t.trim()) out.push({ text: t, confidence: data.confidence ?? 0 });
  }
  return out;
}
