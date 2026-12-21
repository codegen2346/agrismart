// Client-side validation mirroring backend rules (the backend re-validates everything).
export const SOIL_TYPES = ['alluvial', 'black', 'red', 'clay_loam', 'sandy_loam', 'clay', 'laterite'];
export const SEASONS = ['kharif', 'rabi', 'zaid'];

// Training ranges of the ML dataset (from ml/models/model_metadata.json).
export const DATASET_RANGES = { nitrogen: [0, 140], phosphorus: [5, 145], potassium: [5, 205] };

const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

export function validateForm(form, mode) {
  const errors = {};
  if (!form.state) errors.state = 'required';
  const area = num(form.farmArea);
  if (area === null || Number.isNaN(area) || area <= 0) errors.farmArea = 'positive';
  else if (area > 10000) errors.farmArea = 'tooLarge';
  if (!SOIL_TYPES.includes(form.soilType)) errors.soilType = 'invalidSoil';
  if (!SEASONS.includes(form.season)) errors.season = 'required';
  if (!form.irrigation) errors.irrigation = 'required';
  if (!form.waterAvailability) errors.waterAvailability = 'required';
  if (form.budget !== '' && form.budget !== null && form.budget !== undefined) {
    const b = num(form.budget);
    if (Number.isNaN(b) || b < 0) errors.budget = 'nonNegative';
  }
  const lat = num(form.latitude); const lon = num(form.longitude);
  if ((lat === null) !== (lon === null)) errors.latitude = 'bothCoords';
  if (lat !== null && (lat < 6 || lat > 37.6 || lon < 68 || lon > 97.5)) errors.latitude = 'outsideIndia';

  if (mode === 'advanced' || mode === 'soilCard') {
    for (const k of ['nitrogen', 'phosphorus', 'potassium']) {
      const v = num(form[k]);
      if (v === null || Number.isNaN(v)) errors[k] = 'required';
      else if (v < 0) errors[k] = 'nonNegative';
      else if (v > 2000) errors[k] = 'tooLarge';
    }
    const ph = num(form.ph);
    if (ph === null || Number.isNaN(ph)) errors.ph = 'required';
    else if (ph < 0 || ph > 14) errors.ph = 'phRange';
  } else if (form.ph !== '' && form.ph !== null && form.ph !== undefined) {
    const ph = num(form.ph);
    if (Number.isNaN(ph) || ph < 0 || ph > 14) errors.ph = 'phRange';
  }
  for (const [k, lo, hi] of [['moisture', 0, 100], ['organicCarbon', 0, 15], ['ec', 0, 50]]) {
    const v = num(form[k]);
    if (v !== null && (Number.isNaN(v) || v < lo || v > hi)) errors[k] = 'range';
  }
  if (form.manualClimate) {
    const h = num(form.humidity);
    if (h !== null && (h < 0 || h > 100)) errors.humidity = 'humidityRange';
    const t = num(form.temperature);
    if (t !== null && (t < -20 || t > 55)) errors.temperature = 'range';
    const ar = num(form.annualRainfall); const sr = num(form.seasonRainfall);
    for (const [k, v] of [['annualRainfall', ar], ['seasonRainfall', sr]]) if (v !== null && v < 0) errors[k] = 'nonNegative';
    if (ar !== null && sr !== null && sr > ar) errors.seasonRainfall = 'seasonGtAnnual';
  }
  if (mode === 'soilCard' && !form.soilCardConfirmed) errors.soilCardConfirmed = 'confirmCard';
  return errors;
}

// Warn (not block) when advanced-mode values are outside the AI training range.
export function datasetRangeWarnings(form) {
  return Object.entries(DATASET_RANGES)
    .filter(([k, [lo, hi]]) => form[k] !== '' && form[k] !== null && (Number(form[k]) < lo || Number(form[k]) > hi))
    .map(([k]) => k);
}

export function buildPayload(form, mode) {
  const n = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
  const location = { state: form.state };
  if (form.district) location.district = form.district;
  if (form.village) location.village = form.village;
  if (n(form.latitude) !== null) { location.latitude = n(form.latitude); location.longitude = n(form.longitude); }
  if (n(form.elevation) !== null) location.elevation_m = n(form.elevation);
  const payload = {
    mode: mode === 'basic' ? 'basic' : 'advanced',
    location,
    farm_area: n(form.farmArea),
    area_unit: form.areaUnit,
    soil_type: form.soilType,
    season: form.season,
    irrigation: form.irrigation,
    water_availability: form.waterAvailability,
    preferred_duration: form.preferredDuration || 'any',
  };
  if (form.irrigationSource) payload.irrigation_source = form.irrigationSource;
  if (form.previousCrop) payload.previous_crop = form.previousCrop;
  if (n(form.budget) !== null) payload.budget_inr = n(form.budget);
  if (form.objective) payload.objective = form.objective;
  const extra = {};
  if (n(form.moisture) !== null) extra.moisture_pct = n(form.moisture);
  if (n(form.organicCarbon) !== null) extra.organic_carbon_pct = n(form.organicCarbon);
  if (n(form.ec) !== null) extra.ec_ds_per_m = n(form.ec);
  if (mode === 'basic') {
    if (n(form.ph) !== null) payload.soil = { ph: n(form.ph), ...extra };
  } else {
    payload.soil = {
      nitrogen: n(form.nitrogen), phosphorus: n(form.phosphorus), potassium: n(form.potassium), ph: n(form.ph),
      nutrient_unit: mode === 'soilCard' ? 'kg_per_ha' : 'dataset_scale',
      source: mode === 'soilCard' ? 'soil_health_card' : 'manual',
      confirmed_by_farmer: mode === 'soilCard' ? !!form.soilCardConfirmed : true,
      ...extra,
    };
    if (form.testDate) payload.soil.test_date = form.testDate;
  }
  if (form.manualClimate) {
    const c = { source: 'manual' };
    if (n(form.temperature) !== null) { c.season_mean_temp_c = n(form.temperature); c.annual_mean_temp_c = n(form.temperature); }
    if (n(form.humidity) !== null) c.season_mean_humidity_pct = n(form.humidity);
    if (n(form.annualRainfall) !== null) c.annual_rainfall_mm = n(form.annualRainfall);
    if (n(form.seasonRainfall) !== null) c.season_rainfall_mm = n(form.seasonRainfall);
    payload.climate = c;
  }
  // Otherwise the backend fetches (and caches) historical climate for the
  // coordinates itself, so provenance stays server-side.
  payload.fetch_climate = !form.manualClimate;
  return payload;
}

export function initialForm(farmProfile = {}) {
  return {
    state: '', district: '', village: '', latitude: '', longitude: '', elevation: '',
    farmArea: farmProfile.landAcres ?? '', areaUnit: 'acre',
    soilType: SOIL_TYPES.includes(farmProfile.soilType) ? farmProfile.soilType : 'alluvial',
    season: (farmProfile.season || 'kharif').toLowerCase(),
    previousCrop: '', irrigation: 'partial', irrigationSource: '', waterAvailability: 'moderate',
    budget: '', preferredDuration: 'any', objective: '',
    nitrogen: '', phosphorus: '', potassium: '', ph: '', moisture: '', organicCarbon: '', ec: '', testDate: '',
    soilCardConfirmed: false,
    manualClimate: false, temperature: '', humidity: '', annualRainfall: '', seasonRainfall: '',
  };
}

// One example farm for the "Try a sample farm" button. These are illustrative inputs (soil values in the
// AI dataset scale), NOT a real soil test; the UI labels them as such. Climate is fetched live for the location.
export const SAMPLE_FARM = {
  mode: 'advanced',
  fields: {
    state: 'Andhra Pradesh', district: 'Srikakulam', village: 'Srikakulam', latitude: 18.2989, longitude: 83.8975, elevation: '',
    farmArea: 3, areaUnit: 'acre', soilType: 'clay_loam', season: 'kharif', previousCrop: '',
    irrigation: 'partial', irrigationSource: 'borewell', waterAvailability: 'moderate',
    budget: '', preferredDuration: 'any', objective: '',
    nitrogen: 90, phosphorus: 42, potassium: 43, ph: 6.5, moisture: '', organicCarbon: '', ec: '', testDate: '',
    soilCardConfirmed: false, manualClimate: false, temperature: '', humidity: '', annualRainfall: '', seasonRainfall: '',
  },
};

export const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi',
  'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];
