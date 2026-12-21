import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CropRecommendation from '../components/CropRecommendation';

vi.mock('react-chartjs-2', () => ({ Bar: () => <div data-testid="chart" /> }));

const crop = (id, rank, score) => ({
  crop_id: id, rank, name: { en: id === 'rice' ? 'Rice (Paddy)' : 'Black gram', te: id === 'rice' ? 'వరి' : 'మినుములు' },
  category: 'cereal', status: 'suitable', final_score: score,
  score: { breakdown: { ml: { score: 69, weight_effective: 0.4 } }, factors_used: ['ml'], factors_missing: ['economic'], preference_adjustment: 0 },
  ml_covered: true, ml_probability: 0.69, compatibility: { soil: { score: 100, status: 'suitable', reasons: [], sources: [] } },
  reasons: [{ code: 'SOIL_MATCH', kind: 'positive', text: 'Your soil type suits this crop.', params: {} }],
  risks: [], notes: [], mandatory_failures: [], ml_explanation: [],
  water_requirement: { category: 'high', need_mm_season: [450, 700] }, duration_days: [80, 180], seasons: ['kharif'],
  perennial: false, msp: null, certainty: { level: 'medium', notes: [] },
});
const RESULT = {
  recommendation_id: 'abcdef1234567890', status: 'ok', timestamp: '2026-12-21T07:30:00+00:00', method: 'hybrid_ml_rules',
  certainty: 'medium', recommendations: [crop('rice', 1, 82.6), crop('blackgram', 2, 60)], alternatives: [],
  rule_only_alternatives: [], ml_suggested_but_unsuitable: [], unsuitable: [], warnings: [],
  next_steps: [{ code: 'CONFIRM_LOCAL', text: 'Confirm locally.' }], data_sources: ['FAO EcoCrop'], model_version: '1.0.0',
};

function mockFetch(handler) {
  globalThis.fetch = vi.fn(async (url, opts) => {
    const r = handler(String(url), opts);
    return { ok: r.status < 400, status: r.status, json: async () => r.body };
  });
}

describe('CropRecommendation', () => {
  beforeEach(() => {
    mockFetch((url) => (url.endsWith('/api/health') ? { status: 200, body: { status: 'ok', model_loaded: true } }
      : url.endsWith('/api/crop/recommend') ? { status: 200, body: RESULT } : { status: 404, body: {} }));
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows validation errors and does not call the API with invalid input', async () => {
    render(<CropRecommendation farmProfile={{ landAcres: 3, soilType: 'alluvial', season: 'Kharif' }} currentLang="en" />);
    fireEvent.click(screen.getByRole('button', { name: /Find Suitable Crops/ }));
    expect(await screen.findByText('Please correct the highlighted fields.')).toBeInTheDocument();
    expect(globalThis.fetch.mock.calls.some(([u]) => String(u).includes('/recommend'))).toBe(false);
  });

  it('renders ranked cards from the API response (no client-side scoring)', async () => {
    render(<CropRecommendation farmProfile={{ landAcres: 3, soilType: 'alluvial', season: 'Kharif' }} currentLang="en" />);
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Andhra Pradesh' } });
    fireEvent.click(screen.getByRole('button', { name: /Find Suitable Crops/ }));
    expect(await screen.findByText('Rice (Paddy)')).toBeInTheDocument();
    expect(screen.getByText('82.6')).toBeInTheDocument();
    expect(screen.getByText(/Rank #1/)).toBeInTheDocument();
    const body = JSON.parse(globalThis.fetch.mock.calls.find(([u]) => String(u).includes('/recommend'))[1].body);
    expect(body).toMatchObject({ mode: 'basic', soil_type: 'alluvial', season: 'kharif', farm_area: 3 });
    expect(body.soil).toBeUndefined();
  });

  it('renders results in Telugu', async () => {
    render(<CropRecommendation farmProfile={{ landAcres: 3, soilType: 'alluvial', season: 'Kharif' }} currentLang="te" />);
    fireEvent.change(screen.getByLabelText('రాష్ట్రం'), { target: { value: 'Andhra Pradesh' } });
    fireEvent.click(screen.getByRole('button', { name: /అనుకూల పంటలు కనుగొనండి/ }));
    expect((await screen.findAllByText(/వరి/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('మీ నేల రకం ఈ పంటకు అనుకూలం.').length).toBeGreaterThan(0);
  });

  it('shows a structured server error with retry', async () => {
    mockFetch((url) => (url.endsWith('/api/health') ? { status: 200, body: { status: 'ok', model_loaded: true } }
      : { status: 422, body: { error: { code: 'UNSUPPORTED_REGION', message: 'Invalid input', details: [{ field: 'location.state', message: 'UNSUPPORTED_REGION' }] } } }));
    render(<CropRecommendation farmProfile={{ landAcres: 3, soilType: 'alluvial', season: 'Kharif' }} currentLang="en" />);
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Andhra Pradesh' } });
    fireEvent.click(screen.getByRole('button', { name: /Find Suitable Crops/ }));
    expect(await screen.findByText(/location.state/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Retry$/ })).toBeInTheDocument();
  });

  it('disables the action when the backend is unreachable', async () => {
    globalThis.fetch = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    render(<CropRecommendation farmProfile={{ landAcres: 3, soilType: 'alluvial', season: 'Kharif' }} currentLang="en" />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Find Suitable Crops/ })).toBeDisabled());
    expect(screen.getByText(/Recommendation server is not reachable/)).toBeInTheDocument();
  });

  it('reports when speech synthesis is unavailable', async () => {
    render(<CropRecommendation farmProfile={{ landAcres: 3, soilType: 'alluvial', season: 'Kharif' }} currentLang="en" />);
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Andhra Pradesh' } });
    fireEvent.click(screen.getByRole('button', { name: /Find Suitable Crops/ }));
    await screen.findByText('Rice (Paddy)');
    fireEvent.click(screen.getByRole('button', { name: /^Listen$/ }));
    expect(screen.getByText('Voice playback is not supported in this browser.')).toBeInTheDocument();
  });

  it('runs one labelled sample farm and clears the label when the farmer edits', async () => {
    render(<CropRecommendation farmProfile={{ landAcres: 3, soilType: 'alluvial', season: 'Rabi' }} currentLang="en" />);
    const btn = await screen.findByRole('button', { name: /Try a sample farm/ });
    await waitFor(() => expect(btn).toBeEnabled());
    fireEvent.click(btn);
    expect(await screen.findByText('Rice (Paddy)')).toBeInTheDocument();
    expect(screen.getByTestId('sample-note')).toHaveTextContent(/example inputs, not your farm/);
    const body = JSON.parse(globalThis.fetch.mock.calls.find(([u]) => String(u).includes('/recommend'))[1].body);
    expect(body).toMatchObject({ mode: 'advanced', season: 'kharif', soil_type: 'clay_loam',
      location: { state: 'Andhra Pradesh', district: 'Srikakulam' },
      soil: { nitrogen: 90, phosphorus: 42, potassium: 43, ph: 6.5, nutrient_unit: 'dataset_scale' } });
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Telangana' } });
    expect(screen.queryByTestId('sample-note')).not.toBeInTheDocument();
  });
});
