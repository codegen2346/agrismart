import { describe, it, expect } from 'vitest';
import { validateForm, buildPayload, initialForm, datasetRangeWarnings } from '../utils/cropValidation';
import { parseSoilCard, linesFromTesseract } from '../utils/soilCardParser';
import { reasonText, getCropT, cropName } from '../utils/cropTranslations';

const base = () => ({ ...initialForm({ landAcres: 3, soilType: 'clay_loam', season: 'Kharif' }), state: 'Andhra Pradesh' });

describe('cropValidation', () => {
  it('maps the shared farm profile into the form', () => {
    const f = initialForm({ landAcres: 2.5, soilType: 'black', season: 'Rabi' });
    expect(f).toMatchObject({ farmArea: 2.5, soilType: 'black', season: 'rabi' });
  });
  it('accepts a valid basic form', () => {
    expect(validateForm(base(), 'basic')).toEqual({});
  });
  it('requires NPK and pH in advanced mode', () => {
    const e = validateForm(base(), 'advanced');
    expect(e).toMatchObject({ nitrogen: 'required', phosphorus: 'required', potassium: 'required', ph: 'required' });
  });
  it('rejects invalid pH, negative nutrients and impossible humidity', () => {
    const f = { ...base(), nitrogen: -1, phosphorus: 40, potassium: 40, ph: 15, manualClimate: true, humidity: 140 };
    const e = validateForm(f, 'advanced');
    expect(e.ph).toBe('phRange');
    expect(e.nitrogen).toBe('nonNegative');
    expect(e.humidity).toBe('humidityRange');
  });
  it('rejects season rainfall above annual and coordinates outside India', () => {
    const e = validateForm({ ...base(), manualClimate: true, annualRainfall: 500, seasonRainfall: 900, latitude: 51.5, longitude: -0.1 }, 'basic');
    expect(e.seasonRainfall).toBe('seasonGtAnnual');
    expect(e.latitude).toBe('outsideIndia');
  });
  it('requires soil card confirmation', () => {
    const f = { ...base(), nitrogen: 280, phosphorus: 20, potassium: 200, ph: 6.8 };
    expect(validateForm(f, 'soilCard').soilCardConfirmed).toBe('confirmCard');
    expect(validateForm({ ...f, soilCardConfirmed: true }, 'soilCard')).toEqual({});
  });
  it('never sends NPK in basic mode and tags soil-card units as kg/ha', () => {
    const f = { ...base(), nitrogen: 90, phosphorus: 40, potassium: 40, ph: 6.5 };
    const b = buildPayload(f, 'basic');
    expect(b.mode).toBe('basic');
    expect(b.soil).toEqual({ ph: 6.5 });
    const c = buildPayload({ ...f, soilCardConfirmed: true }, 'soilCard');
    expect(c.soil).toMatchObject({ nutrient_unit: 'kg_per_ha', source: 'soil_health_card', confirmed_by_farmer: true });
    expect(buildPayload(f, 'advanced').soil.nutrient_unit).toBe('dataset_scale');
  });
  it('sends manual climate only when chosen', () => {
    const f = { ...base(), manualClimate: true, temperature: 28, humidity: 80, annualRainfall: 1200, seasonRainfall: 900 };
    const p = buildPayload(f, 'basic');
    expect(p.climate).toMatchObject({ source: 'manual', season_mean_temp_c: 28, season_rainfall_mm: 900 });
    expect(p.fetch_climate).toBe(false);
    expect(buildPayload(base(), 'basic').climate).toBeUndefined();
  });
  it('flags values outside the AI training range', () => {
    expect(datasetRangeWarnings({ nitrogen: 300, phosphorus: 40, potassium: 40 })).toEqual(['nitrogen']);
  });
});

describe('soilCardParser', () => {
  const lines = [
    { text: 'SOIL HEALTH CARD  Date of sampling: 12/06/2025', confidence: 91 },
    { text: 'pH 7.8', confidence: 94 },
    { text: 'EC 0.45 dS/m', confidence: 90 },
    { text: 'Organic Carbon (OC) 0.52 %', confidence: 88 },
    { text: 'Available Nitrogen (N) 245 kg/ha', confidence: 92 },
    { text: 'Available Phosphorus (P) 18.5 kg/ha', confidence: 55 },
    { text: 'Available Potassium (K) 3500 kg/ha', confidence: 90 },
  ];
  it('extracts values, units and test date', () => {
    const r = parseSoilCard(lines);
    expect(r.readable).toBe(true);
    expect(r.testDate).toBe('12/06/2025');
    expect(r.values.ph.value).toBe(7.8);
    expect(r.values.ec).toMatchObject({ value: 0.45, unit: 'dS/m', uncertain: false });
    expect(r.values.organicCarbon.value).toBe(0.52);
    expect(r.values.nitrogen).toMatchObject({ value: 245, unit: 'kg/ha', uncertain: false });
  });
  it('flags low OCR confidence and implausible values instead of fixing them', () => {
    const r = parseSoilCard(lines);
    expect(r.values.phosphorus.uncertain).toBe(true);
    expect(r.values.phosphorus.reasons).toContain('lowOcrConfidence');
    expect(r.values.potassium.value).toBe(3500);
    expect(r.values.potassium.reasons).toContain('implausibleValue');
  });
  it('reports an unreadable card', () => {
    const r = parseSoilCard([{ text: 'blurry %%% ###', confidence: 20 }]);
    expect(r.readable).toBe(false);
    expect(Object.keys(r.values)).toHaveLength(0);
  });
  it('flattens tesseract block output', () => {
    const data = { blocks: [{ paragraphs: [{ lines: [{ text: 'pH 6.1', confidence: 80 }] }] }] };
    expect(linesFromTesseract(data)).toEqual([{ text: 'pH 6.1', confidence: 80 }]);
  });
});

describe('cropTranslations', () => {
  it('translates reason codes to Telugu with parameters', () => {
    const r = { code: 'TEMP_OPTIMAL', kind: 'positive', text: 'English', params: { value: 28.2, min: 20, max: 30 } };
    expect(reasonText(r, 'te')).toBe('సగటు ఉష్ణోగ్రత 28.2°C ఆదర్శ పరిధిలో (20–30°C) ఉంది.');
    expect(reasonText(r, 'en')).toBe('English');
  });
  it('translates nested params (season names, water category, feature names)', () => {
    expect(reasonText({ code: 'SEASON_MISMATCH', text: '', params: { season: 'kharif', usual: ['rabi'] } }, 'te')).toContain('ఖరీఫ్');
    expect(reasonText({ code: 'ML_FEATURE_SUPPORTS', text: '', params: { feature: 'humidity', value: 83, min: 80, max: 85 } }, 'te')).toContain('గాలి తేమ');
  });
  it('falls back to English for unknown codes and languages', () => {
    expect(reasonText({ code: 'NEW_CODE', text: 'Fallback' }, 'te')).toBe('Fallback');
    expect(getCropT('ta').title).toBe('AI Crop Recommendation');
    expect(getCropT('te').title).toBe('AI పంట సిఫార్సు');
    expect(cropName({ en: 'Rice', te: 'వరి' }, 'te')).toBe('వరి');
    expect(cropName({ en: 'Rice', te: 'వరి' }, 'hi')).toBe('Rice');
  });
});
