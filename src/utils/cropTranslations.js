// Crop Recommendation module strings. English and Telugu are complete;
// other languages fall back to English for these keys.
// Telugu was drafted for this module and should be reviewed by a native speaker
// before production use (see docs/crop_recommendation.md).

const en = {
  title: 'AI Crop Recommendation',
  subtitle: 'Machine-learning prediction checked against agricultural rules and your farm’s water, season and climate.',
  sampleNote: 'Sample farm: Srikakulam, Andhra Pradesh · Kharif · clay loam · example soil values (N 90, P 42, K 43, pH 6.5). These are example inputs, not your farm — change any value to get advice for your own farm.',
  backendDown: 'Recommendation server is not reachable. Start the backend or check your connection.',
  backendModelDown: 'AI model not loaded on the server — results will use agricultural rules only.',
  sections: { profile: 'Farm profile', mode: 'Input mode', farm: 'Farm information', soil: 'Soil test values', env: 'Climate & weather', results: 'Recommended crops' },
  modes: { basic: 'Basic (no soil test)', advanced: 'Advanced soil analysis', soilCard: 'Upload Soil Health Card' },
  modeHelp: {
    basic: 'Uses location, soil type, season and water. No soil nutrient values are assumed; certainty is lower.',
    advanced: 'Uses your measured N, P, K and pH with the AI model plus agricultural rules.',
    soilCard: 'Read values from a Soil Health Card photo or PDF. You must check every value before it is used.',
  },
  f: {
    state: 'State', district: 'District', village: 'Village / Mandal', searchPlace: 'Search village or town', search: 'Search',
    gps: 'Use my GPS location', lat: 'Latitude', lon: 'Longitude', elevation: 'Elevation (m)', area: 'Farm area', unit: 'Unit',
    acre: 'Acres', hectare: 'Hectares', soilType: 'Soil type', season: 'Season', previousCrop: 'Previous crop',
    irrigation: 'Irrigation available', irrigationSource: 'Irrigation source', water: 'Water availability',
    budget: 'Investment budget (₹, optional)', duration: 'Preferred duration', objective: 'Main objective',
    n: 'Nitrogen (N)', p: 'Phosphorus (P)', k: 'Potassium (K)', ph: 'Soil pH', moisture: 'Soil moisture (%)',
    oc: 'Organic carbon (%)', ec: 'Electrical conductivity (dS/m)', optional: 'optional', testDate: 'Test date',
    manualClimate: 'Enter climate values manually', temperature: 'Average season temperature (°C)',
    humidity: 'Average season humidity (%)', annualRain: 'Average annual rainfall (mm)', seasonRain: 'Average season rainfall (mm)',
  },
  opt: {
    soil: { alluvial: 'Alluvial', black: 'Black cotton (Regur)', red: 'Red', clay_loam: 'Clay loam', sandy_loam: 'Sandy loam', clay: 'Clay', laterite: 'Laterite' },
    season: { kharif: 'Kharif (Jun–Oct)', rabi: 'Rabi (Nov–Mar)', zaid: 'Zaid / Summer (Mar–May)' },
    irrigation: { none: 'None (rainfed)', partial: 'Partial / limited', full: 'Full / assured' },
    source: { rainfed: 'Rainfed', borewell: 'Borewell', open_well: 'Open well', canal: 'Canal', tank: 'Tank', river: 'River / stream', drip: 'Drip', sprinkler: 'Sprinkler', other: 'Other' },
    water: { low: 'Low', moderate: 'Moderate', high: 'High' },
    duration: { any: 'No preference', short: 'Short (≤ 100 days)', medium: 'Medium (≤ 150 days)', long: 'Long / perennial OK' },
    objective: { '': 'Balanced', lower_water: 'Lower water use', short_duration: 'Short-duration farming', lower_risk: 'Lower cultivation risk', lower_investment: 'Lower investment', higher_income: 'Higher expected income' },
    none: '— none —',
  },
  units: {
    datasetScale: 'AI dataset scale',
    datasetNote: 'The AI model was trained on a public dataset whose N-P-K scale is not documented (N 0–140, P 5–145, K 5–205). Soil Health Card values (kg/ha) are not the same scale — use the Soil Health Card mode for them.',
    kgha: 'kg/ha (available nutrient, as on Soil Health Card)',
    outOfRange: 'Outside the AI training range — the AI model will not be used for this value.',
  },
  env: {
    historical: 'Historical climate (10-year average)', forecast: '7-day forecast', current: 'Now',
    seasonTemp: 'Season avg. temperature', seasonHumidity: 'Season avg. humidity', seasonRain: 'Season rainfall',
    annualRain: 'Annual rainfall', source: 'Source', updated: 'Last updated', status: 'Status', live: 'Live', cached: 'Cached',
    stale: 'Cached (service unreachable)', manual: 'Entered manually', needLocation: 'Select a location to load climate data.',
    loading: 'Loading climate data…', failed: 'Climate service unavailable. You can retry or enter values manually.',
    forecastNote: 'Forecast is for field operations only. It is not used for crop selection.',
    period: 'Period', retry: 'Retry',
  },
  actions: {
    find: 'Find Suitable Crops', finding: 'Analysing your farm…', retry: 'Retry', details: 'View details', hide: 'Hide details',
    compare: 'Compare', comparing: 'Selected', save: 'Save recommendation', saved: 'Saved', history: 'History',
    listen: 'Listen', stop: 'Stop', download: 'Download summary', edit: 'Edit inputs', recalc: 'Recalculate',
    sample: 'Try a sample farm', ask: 'Ask by voice', listening: 'Listening…', select: 'I chose this crop', calc: 'Calculate', close: 'Close', delete: 'Delete',
  },
  r: {
    rank: 'Rank', score: 'Suitability score', scoreNote: 'Compatibility rating on a 0–100 scale — not a probability or guarantee.',
    mlProb: 'AI model probability', notInModel: 'Not covered by AI model', water: 'Water need', duration: 'Duration',
    days: 'days', perennial: 'Perennial', seasons: 'Seasons', reasons: 'Why this crop', risks: 'Risks & limiting factors',
    notes: 'Notes & missing information', top: 'Best match', status: { suitable: 'Suitable', conditional: 'Conditionally suitable', unsuitable: 'Not suitable' },
    certainty: 'Certainty', level: { low: 'Low', medium: 'Medium' }, method: { hybrid_ml_rules: 'AI model + agricultural rules', rules_only: 'Agricultural rules only' },
    alternatives: 'Other options', ruleOnly: 'Crops outside the AI model (rule-based score, not comparable with the scores above)',
    mlRejected: 'The AI model favoured these, but they failed essential checks', unsuitable: 'Not suitable for your farm',
    nextSteps: 'Next steps', warnings: 'Important notes', sources: 'Data sources', insufficient: 'No suitable crop found',
    breakdown: 'Score breakdown', weight: 'weight', factorsMissing: 'Not used (data unavailable)',
    compat: { soil: 'Soil', temperature: 'Temperature', rainfall: 'Rainfall', water: 'Water', season: 'Season', regional: 'Region', ml: 'AI model', climate: 'Climate', economic: 'Economics' },
    mlExplain: 'What the AI model looked at', trainingRange: 'training range for this crop', msp: 'Minimum Support Price',
    mspNote: 'Government floor price, not a market or harvest-time forecast.', economics: 'Financial estimate',
    econUnavailable: 'Data unavailable — enter your own expected yield, price and cost to calculate.',
    empty: 'Fill in your farm details and press “Find Suitable Crops”.', disclaimer: 'Decision support only. Confirm with your Agriculture Extension Officer or Krishi Vigyan Kendra before sowing.',
  },
  econ: {
    yieldPerAcre: 'Expected yield (quintal/acre)', price: 'Selling price (₹/quintal)', cost: 'Cultivation cost (₹/acre)',
    low: 'Low', expected: 'Expected', high: 'High', useMsp: 'Use MSP as price', gross: 'Gross revenue', net: 'Net profit',
    roi: 'ROI', breakEven: 'Break-even price', totalCost: 'Total cost', totalYield: 'Total yield', quintal: 'quintal',
  },
  cmp: { title: 'Crop comparison', scores: 'Suitability scores', breakdown: 'Compatibility breakdown', water: 'Water requirement (mm per season, FAO)', selectHint: 'Press “Compare” on 2–4 crops to compare them.', noWaterData: 'No FAO water-need data for these crops.' },
  hist: { title: 'Saved recommendations', empty: 'No saved recommendations yet.', note: 'Saved on this device’s private key. Anyone using this browser can see them.', chosen: 'Chosen', feedback: 'Feedback', rate: 'Rating' },
  card: {
    upload: 'Choose photo or PDF', reading: 'Reading the card…', unreadable: 'Could not read the card clearly. Try a sharper, well-lit photo or enter values manually.',
    verify: 'Check every value against your card. Highlighted values are uncertain.', confirm: 'I have checked these values against my Soil Health Card',
    uncertain: 'Uncertain — please check', notFound: 'Not found', offline: 'OCR needs internet the first time to download language data.',
    types: 'JPG, JPEG, PNG or PDF, max 10 MB', badType: 'Unsupported file type.', tooBig: 'File is larger than 10 MB.',
    mlNote: 'Soil Health Card nutrients are in kg/ha, a different scale from the AI training data, so the AI model is not used; pH, soil and climate rules are.',
  },
  err: {
    required: 'Required', positive: 'Must be greater than 0', tooLarge: 'Value too large', invalidSoil: 'Select a soil type',
    nonNegative: 'Cannot be negative', phRange: 'pH must be between 0 and 14', humidityRange: 'Humidity must be 0–100%',
    range: 'Value out of range', bothCoords: 'Enter both latitude and longitude', outsideIndia: 'Location must be in India',
    seasonGtAnnual: 'Season rainfall cannot exceed annual rainfall', confirmCard: 'Confirm the card values first', fixErrors: 'Please correct the highlighted fields.',
  },
  voice: { unsupported: 'Voice playback is not supported in this browser.', noVoice: 'No voice for this language is installed on this device; it may be read in another voice.', notUnderstood: 'Sorry, I did not understand. Press “Find Suitable Crops”.' },
  seasons: { kharif: 'Kharif', rabi: 'Rabi', zaid: 'Zaid' },
  waterCat: { low: 'Low', moderate: 'Moderate', high: 'High' },
  features: { N: 'nitrogen (N)', P: 'phosphorus (P)', K: 'potassium (K)', temperature: 'season temperature', humidity: 'season humidity', ph: 'soil pH', rainfall: 'season rainfall (monthly avg.)' },
  speech: {
    intro: 'Crop recommendation for your farm.',
    top: (i, name, score) => `Option ${i}: ${name}, suitability score ${score} out of 100.`,
    none: 'No crop passed all essential checks for your farm. Please see the reasons on screen.',
    reason: 'Main reason:', risk: 'Watch out:', outro: 'Please confirm with your agriculture officer before sowing.',
  },
};

const te = {
  title: 'AI పంట సిఫార్సు',
  subtitle: 'యంత్ర అభ్యాస అంచనాను వ్యవసాయ నియమాలు, మీ పొలంలోని నీరు, కాలం, వాతావరణంతో సరిచూస్తాము.',
  sampleNote: 'నమూనా పొలం: శ్రీకాకుళం, ఆంధ్రప్రదేశ్ · ఖరీఫ్ · బంకమట్టి గరప నేల · ఉదాహరణ నేల విలువలు (N 90, P 42, K 43, pH 6.5). ఇవి ఉదాహరణ వివరాలు, మీ పొలం కాదు — మీ పొలానికి సలహా కోసం ఏదైనా విలువ మార్చండి.',
  backendDown: 'సిఫార్సు సర్వర్ అందుబాటులో లేదు. బ్యాకెండ్ ప్రారంభించండి లేదా ఇంటర్నెట్ చూడండి.',
  backendModelDown: 'సర్వర్‌లో AI మోడల్ లోడ్ కాలేదు — ఫలితాలు వ్యవసాయ నియమాలపై మాత్రమే ఆధారపడతాయి.',
  sections: { profile: 'పొలం వివరాలు', mode: 'సమాచార విధానం', farm: 'పొలం సమాచారం', soil: 'నేల పరీక్ష విలువలు', env: 'వాతావరణం', results: 'సిఫార్సు చేసిన పంటలు' },
  modes: { basic: 'సాధారణం (నేల పరీక్ష లేకుండా)', advanced: 'నేల పరీక్ష విశ్లేషణ', soilCard: 'సాయిల్ హెల్త్ కార్డ్ అప్‌లోడ్' },
  modeHelp: {
    basic: 'ప్రాంతం, నేల రకం, కాలం, నీటిని ఉపయోగిస్తుంది. నేల పోషక విలువలను ఊహించము; నిశ్చితత్వం తక్కువ.',
    advanced: 'మీరు కొలిచిన N, P, K, pH విలువలను AI మోడల్ మరియు వ్యవసాయ నియమాలతో ఉపయోగిస్తుంది.',
    soilCard: 'సాయిల్ హెల్త్ కార్డ్ ఫోటో లేదా PDF నుండి విలువలు చదువుతాము. ఉపయోగించే ముందు ప్రతి విలువను మీరు సరిచూడాలి.',
  },
  f: {
    state: 'రాష్ట్రం', district: 'జిల్లా', village: 'గ్రామం / మండలం', searchPlace: 'గ్రామం లేదా పట్టణం వెతకండి', search: 'వెతకండి',
    gps: 'నా GPS స్థానం వాడండి', lat: 'అక్షాంశం', lon: 'రేఖాంశం', elevation: 'ఎత్తు (మీ.)', area: 'పొలం విస్తీర్ణం', unit: 'యూనిట్',
    acre: 'ఎకరాలు', hectare: 'హెక్టార్లు', soilType: 'నేల రకం', season: 'కాలం', previousCrop: 'గత పంట',
    irrigation: 'సాగునీటి సదుపాయం', irrigationSource: 'సాగునీటి వనరు', water: 'నీటి లభ్యత',
    budget: 'పెట్టుబడి బడ్జెట్ (₹, ఐచ్ఛికం)', duration: 'కావలసిన పంట కాలం', objective: 'ముఖ్య లక్ష్యం',
    n: 'నత్రజని (N)', p: 'భాస్వరం (P)', k: 'పొటాషియం (K)', ph: 'నేల pH', moisture: 'నేల తేమ (%)',
    oc: 'సేంద్రీయ కర్బనం (%)', ec: 'విద్యుత్ వాహకత (dS/m)', optional: 'ఐచ్ఛికం', testDate: 'పరీక్ష తేదీ',
    manualClimate: 'వాతావరణ విలువలు నేనే నమోదు చేస్తాను', temperature: 'సీజన్ సగటు ఉష్ణోగ్రత (°C)',
    humidity: 'సీజన్ సగటు గాలి తేమ (%)', annualRain: 'సగటు వార్షిక వర్షపాతం (మి.మీ.)', seasonRain: 'సగటు సీజన్ వర్షపాతం (మి.మీ.)',
  },
  opt: {
    soil: { alluvial: 'ఒండ్రు నేల', black: 'నల్లరేగడి నేల', red: 'ఎర్ర నేల', clay_loam: 'బంకమట్టి గరప నేల', sandy_loam: 'ఇసుక గరప నేల', clay: 'బంకమట్టి నేల', laterite: 'లాటరైట్ నేల' },
    season: { kharif: 'ఖరీఫ్ (జూన్–అక్టోబర్)', rabi: 'రబీ (నవంబర్–మార్చి)', zaid: 'వేసవి / జైద్ (మార్చి–మే)' },
    irrigation: { none: 'లేదు (వర్షాధారం)', partial: 'పాక్షికం / పరిమితం', full: 'పూర్తి / నమ్మదగినది' },
    source: { rainfed: 'వర్షాధారం', borewell: 'బోరు బావి', open_well: 'బావి', canal: 'కాలువ', tank: 'చెరువు', river: 'నది / వాగు', drip: 'బిందు సేద్యం', sprinkler: 'తుంపర సేద్యం', other: 'ఇతర' },
    water: { low: 'తక్కువ', moderate: 'మధ్యస్థం', high: 'ఎక్కువ' },
    duration: { any: 'ప్రాధాన్యత లేదు', short: 'తక్కువ (≤ 100 రోజులు)', medium: 'మధ్యస్థం (≤ 150 రోజులు)', long: 'దీర్ఘకాలం / బహువార్షికం సరే' },
    objective: { '': 'సమతుల్యం', lower_water: 'తక్కువ నీటి వినియోగం', short_duration: 'తక్కువ కాలపు సాగు', lower_risk: 'తక్కువ ప్రమాదం', lower_investment: 'తక్కువ పెట్టుబడి', higher_income: 'ఎక్కువ ఆదాయం' },
    none: '— లేదు —',
  },
  units: {
    datasetScale: 'AI డేటాసెట్ స్కేల్',
    datasetNote: 'AI మోడల్‌కు శిక్షణ ఇచ్చిన పబ్లిక్ డేటాసెట్‌లో N-P-K యూనిట్ పేర్కొనలేదు (N 0–140, P 5–145, K 5–205). సాయిల్ హెల్త్ కార్డ్ విలువలు (కి.గ్రా/హె.) వేరే స్కేల్ — వాటికి సాయిల్ హెల్త్ కార్డ్ విధానం వాడండి.',
    kgha: 'కి.గ్రా/హెక్టారు (సాయిల్ హెల్త్ కార్డ్‌లో లభ్య పోషకం)',
    outOfRange: 'AI శిక్షణ పరిధి బయట ఉంది — ఈ విలువకు AI మోడల్ ఉపయోగించబడదు.',
  },
  env: {
    historical: 'గత వాతావరణం (10 సంవత్సరాల సగటు)', forecast: '7 రోజుల సూచన', current: 'ఇప్పుడు',
    seasonTemp: 'సీజన్ సగటు ఉష్ణోగ్రత', seasonHumidity: 'సీజన్ సగటు తేమ', seasonRain: 'సీజన్ వర్షపాతం',
    annualRain: 'వార్షిక వర్షపాతం', source: 'మూలం', updated: 'చివరి నవీకరణ', status: 'స్థితి', live: 'ప్రత్యక్షం', cached: 'నిల్వ చేసినది',
    stale: 'నిల్వ చేసినది (సేవ అందుబాటులో లేదు)', manual: 'మీరు నమోదు చేసినది', needLocation: 'వాతావరణ సమాచారం కోసం ప్రాంతాన్ని ఎంచుకోండి.',
    loading: 'వాతావరణ సమాచారం లోడ్ అవుతోంది…', failed: 'వాతావరణ సేవ అందుబాటులో లేదు. మళ్ళీ ప్రయత్నించండి లేదా విలువలు నమోదు చేయండి.',
    forecastNote: 'సూచన పొలం పనుల కోసం మాత్రమే. పంట ఎంపికకు ఉపయోగించము.',
    period: 'కాలవ్యవధి', retry: 'మళ్ళీ ప్రయత్నించండి',
  },
  actions: {
    find: 'అనుకూల పంటలు కనుగొనండి', finding: 'మీ పొలాన్ని విశ్లేషిస్తున్నాము…', retry: 'మళ్ళీ ప్రయత్నించండి', details: 'వివరాలు చూడండి', hide: 'వివరాలు దాచండి',
    compare: 'పోల్చండి', comparing: 'ఎంచుకున్నారు', save: 'సిఫార్సు భద్రపరచండి', saved: 'భద్రపరిచాము', history: 'చరిత్ర',
    listen: 'వినండి', stop: 'ఆపండి', download: 'సారాంశం డౌన్‌లోడ్', edit: 'వివరాలు మార్చండి', recalc: 'మళ్ళీ లెక్కించండి',
    sample: 'నమూనా పొలం ప్రయత్నించండి', ask: 'మాటతో అడగండి', listening: 'వింటున్నాము…', select: 'నేను ఈ పంట ఎంచుకున్నాను', calc: 'లెక్కించండి', close: 'మూసివేయండి', delete: 'తొలగించండి',
  },
  r: {
    rank: 'ర్యాంక్', score: 'అనుకూలత స్కోరు', scoreNote: '0–100 స్కేల్‌పై అనుకూలత రేటింగ్ — ఇది సంభావ్యత లేదా హామీ కాదు.',
    mlProb: 'AI మోడల్ సంభావ్యత', notInModel: 'AI మోడల్‌లో లేని పంట', water: 'నీటి అవసరం', duration: 'పంట కాలం',
    days: 'రోజులు', perennial: 'బహువార్షికం', seasons: 'కాలాలు', reasons: 'ఈ పంట ఎందుకు', risks: 'ప్రమాదాలు & పరిమితులు',
    notes: 'గమనికలు & లేని సమాచారం', top: 'ఉత్తమ ఎంపిక', status: { suitable: 'అనుకూలం', conditional: 'షరతులతో అనుకూలం', unsuitable: 'అనుకూలం కాదు' },
    certainty: 'నిశ్చితత్వం', level: { low: 'తక్కువ', medium: 'మధ్యస్థం' }, method: { hybrid_ml_rules: 'AI మోడల్ + వ్యవసాయ నియమాలు', rules_only: 'వ్యవసాయ నియమాలు మాత్రమే' },
    alternatives: 'ఇతర ఎంపికలు', ruleOnly: 'AI మోడల్‌లో లేని పంటలు (నియమాల స్కోరు, పై స్కోర్లతో పోల్చలేము)',
    mlRejected: 'AI మోడల్ వీటిని సూచించింది, కానీ ముఖ్యమైన తనిఖీల్లో విఫలమయ్యాయి', unsuitable: 'మీ పొలానికి అనుకూలం కాని పంటలు',
    nextSteps: 'తదుపరి చర్యలు', warnings: 'ముఖ్య గమనికలు', sources: 'సమాచార మూలాలు', insufficient: 'అనుకూల పంట కనబడలేదు',
    breakdown: 'స్కోరు విభజన', weight: 'భారం', factorsMissing: 'ఉపయోగించలేదు (సమాచారం లేదు)',
    compat: { soil: 'నేల', temperature: 'ఉష్ణోగ్రత', rainfall: 'వర్షపాతం', water: 'నీరు', season: 'కాలం', regional: 'ప్రాంతం', ml: 'AI మోడల్', climate: 'వాతావరణం', economic: 'ఆర్థికం' },
    mlExplain: 'AI మోడల్ పరిశీలించినవి', trainingRange: 'ఈ పంటకు శిక్షణ పరిధి', msp: 'కనీస మద్దతు ధర (MSP)',
    mspNote: 'ప్రభుత్వ కనీస ధర, మార్కెట్ లేదా కోత సమయ ధర అంచనా కాదు.', economics: 'ఆర్థిక అంచనా',
    econUnavailable: 'సమాచారం లేదు — లెక్కించడానికి మీ అంచనా దిగుబడి, ధర, ఖర్చు నమోదు చేయండి.',
    empty: 'మీ పొలం వివరాలు నింపి “అనుకూల పంటలు కనుగొనండి” నొక్కండి.', disclaimer: 'ఇది నిర్ణయానికి సహాయం మాత్రమే. విత్తే ముందు మీ వ్యవసాయ విస్తరణ అధికారి లేదా కృషి విజ్ఞాన కేంద్రంతో నిర్ధారించుకోండి.',
  },
  econ: {
    yieldPerAcre: 'అంచనా దిగుబడి (క్వింటాల్/ఎకరం)', price: 'అమ్మకం ధర (₹/క్వింటాల్)', cost: 'సాగు ఖర్చు (₹/ఎకరం)',
    low: 'తక్కువ', expected: 'అంచనా', high: 'ఎక్కువ', useMsp: 'MSPని ధరగా వాడండి', gross: 'మొత్తం ఆదాయం', net: 'నికర లాభం',
    roi: 'పెట్టుబడిపై రాబడి', breakEven: 'నష్టం లేని ధర', totalCost: 'మొత్తం ఖర్చు', totalYield: 'మొత్తం దిగుబడి', quintal: 'క్వింటాల్',
  },
  cmp: { title: 'పంటల పోలిక', scores: 'అనుకూలత స్కోర్లు', breakdown: 'అనుకూలత విభజన', water: 'నీటి అవసరం (సీజన్‌కు మి.మీ., FAO)', selectHint: 'పోల్చడానికి 2–4 పంటలపై “పోల్చండి” నొక్కండి.', noWaterData: 'ఈ పంటలకు FAO నీటి అవసర సమాచారం లేదు.' },
  hist: { title: 'భద్రపరిచిన సిఫార్సులు', empty: 'ఇంకా ఏమీ భద్రపరచలేదు.', note: 'ఈ పరికరంలోని ప్రైవేట్ కీతో భద్రపరిచాము. ఈ బ్రౌజర్ వాడే ఎవరైనా చూడగలరు.', chosen: 'ఎంచుకున్నది', feedback: 'అభిప్రాయం', rate: 'రేటింగ్' },
  card: {
    upload: 'ఫోటో లేదా PDF ఎంచుకోండి', reading: 'కార్డ్ చదువుతున్నాము…', unreadable: 'కార్డ్ స్పష్టంగా చదవలేకపోయాము. స్పష్టమైన, వెలుతురున్న ఫోటో ప్రయత్నించండి లేదా విలువలు మీరే నమోదు చేయండి.',
    verify: 'ప్రతి విలువను మీ కార్డ్‌తో సరిచూడండి. హైలైట్ చేసినవి అనిశ్చితం.', confirm: 'ఈ విలువలను నా సాయిల్ హెల్త్ కార్డ్‌తో సరిచూశాను',
    uncertain: 'అనిశ్చితం — సరిచూడండి', notFound: 'కనబడలేదు', offline: 'మొదటిసారి OCR భాషా సమాచారం డౌన్‌లోడ్ చేయడానికి ఇంటర్నెట్ కావాలి.',
    types: 'JPG, JPEG, PNG లేదా PDF, గరిష్ఠం 10 MB', badType: 'ఈ ఫైల్ రకానికి మద్దతు లేదు.', tooBig: 'ఫైల్ 10 MB కంటే పెద్దది.',
    mlNote: 'సాయిల్ హెల్త్ కార్డ్ పోషకాలు కి.గ్రా/హె.లో ఉంటాయి, ఇది AI శిక్షణ డేటా స్కేల్ కాదు; అందుకే AI మోడల్ వాడము, pH, నేల, వాతావరణ నియమాలు వాడతాము.',
  },
  err: {
    required: 'తప్పనిసరి', positive: '0 కంటే ఎక్కువ ఉండాలి', tooLarge: 'విలువ చాలా పెద్దది', invalidSoil: 'నేల రకం ఎంచుకోండి',
    nonNegative: 'ప్రతికూలంగా ఉండకూడదు', phRange: 'pH 0 నుండి 14 మధ్య ఉండాలి', humidityRange: 'తేమ 0–100% మధ్య ఉండాలి',
    range: 'విలువ పరిధి బయట ఉంది', bothCoords: 'అక్షాంశం, రేఖాంశం రెండూ నమోదు చేయండి', outsideIndia: 'ప్రాంతం భారతదేశంలో ఉండాలి',
    seasonGtAnnual: 'సీజన్ వర్షపాతం వార్షిక వర్షపాతం కంటే ఎక్కువ ఉండకూడదు', confirmCard: 'ముందుగా కార్డ్ విలువలను నిర్ధారించండి', fixErrors: 'హైలైట్ చేసిన వివరాలను సరిచేయండి.',
  },
  voice: { unsupported: 'ఈ బ్రౌజర్‌లో వాయిస్ ప్లేబ్యాక్‌కు మద్దతు లేదు.', noVoice: 'ఈ పరికరంలో తెలుగు వాయిస్ ఇన్‌స్టాల్ కాలేదు; వేరే వాయిస్‌లో చదవవచ్చు.', notUnderstood: 'క్షమించండి, అర్థం కాలేదు. “అనుకూల పంటలు కనుగొనండి” నొక్కండి.' },
  seasons: { kharif: 'ఖరీఫ్', rabi: 'రబీ', zaid: 'వేసవి' },
  waterCat: { low: 'తక్కువ', moderate: 'మధ్యస్థం', high: 'ఎక్కువ' },
  features: { N: 'నత్రజని (N)', P: 'భాస్వరం (P)', K: 'పొటాషియం (K)', temperature: 'సీజన్ ఉష్ణోగ్రత', humidity: 'సీజన్ గాలి తేమ', ph: 'నేల pH', rainfall: 'సీజన్ వర్షపాతం (నెల సగటు)' },
  speech: {
    intro: 'మీ పొలానికి పంట సిఫార్సు.',
    top: (i, name, score) => `ఎంపిక ${i}: ${name}, అనుకూలత స్కోరు 100 కి ${score}.`,
    none: 'మీ పొలానికి అన్ని ముఖ్య తనిఖీలు దాటిన పంట లేదు. కారణాలు తెరపై చూడండి.',
    reason: 'ముఖ్య కారణం:', risk: 'జాగ్రత్త:', outro: 'విత్తే ముందు మీ వ్యవసాయ అధికారితో నిర్ధారించుకోండి.',
  },
  // Reason / warning / next-step templates by backend code.
  codes: {
    SEASON_MATCH: '{season} ఈ పంటకు గుర్తింపు పొందిన సాగు కాలం.',
    SEASON_MISMATCH: '{season}లో సాధారణంగా ఈ పంట వేయరు; సాధారణ కాలం: {usual}.',
    SEASON_PERENNIAL: 'ఇది బహువార్షిక / తోట పంట. భూమి ఒకటి లేదా ఎక్కువ సంవత్సరాలు ఈ పంటకే ఉంటుంది.',
    TEMP_OPTIMAL: 'సగటు ఉష్ణోగ్రత {value}°C ఆదర్శ పరిధిలో ({min}–{max}°C) ఉంది.',
    TEMP_MARGINAL: 'సగటు ఉష్ణోగ్రత {value}°C ఆదర్శ పరిధి ({min}–{max}°C) బయట ఉంది; దిగుబడి తగ్గవచ్చు.',
    TEMP_OUTSIDE_ABSOLUTE: 'సగటు ఉష్ణోగ్రత {value}°C ఈ పంట తట్టుకోగల పరిధి ({min}–{max}°C) బయట ఉంది.',
    TEMP_MISSING: 'ఉష్ణోగ్రత సమాచారం లేదు, వాతావరణ అనుకూలత తనిఖీ చేయలేకపోయాము.',
    RAIN_OPTIMAL: 'వార్షిక వర్షపాతం ({value} మి.మీ.) ఈ పంటకు ఆదర్శ పరిధిలో ({min}–{max} మి.మీ.) ఉంది.',
    RAIN_LOW_IRRIGATED: 'వార్షిక వర్షపాతం ({value} మి.మీ.) ఆదర్శ {min} మి.మీ. కంటే తక్కువ, కానీ మీ సాగునీరు లోటును పూడ్చగలదు.',
    RAIN_LOW: 'వార్షిక వర్షపాతం ({value} మి.మీ.) ఈ పంటకు ఆదర్శ {min} మి.మీ. కంటే తక్కువ.',
    RAIN_HIGH: 'వార్షిక వర్షపాతం ({value} మి.మీ.) ఆదర్శ {max} మి.మీ. కంటే ఎక్కువ; మురుగు నీరు పోయే ఏర్పాటు ముఖ్యం.',
    RAIN_EXCESS: 'వార్షిక వర్షపాతం ({value} మి.మీ.) ఈ పంట తట్టుకోగల {max} మి.మీ. కంటే ఎక్కువ; నీరు నిలిచి తెగుళ్ళ ప్రమాదం.',
    RAIN_MISSING: 'మీ ప్రాంతానికి గత వర్షపాత సమాచారం లేదు.',
    PH_OPTIMAL: 'నేల pH {value} ఆదర్శ పరిధిలో ({min}–{max}) ఉంది.',
    PH_MARGINAL: 'నేల pH {value} ఆదర్శ పరిధి ({min}–{max}) బయట ఉంది; సున్నం లేదా జిప్సం అవసరం కావచ్చు — నేల పరీక్ష కేంద్రంలో నిర్ధారించుకోండి.',
    PH_OUTSIDE_ABSOLUTE: 'నేల pH {value} ఈ పంట తట్టుకోగల పరిధి ({min}–{max}) బయట ఉంది.',
    PH_MISSING: 'నేల pH ఇవ్వలేదు. నేల పరీక్ష చేయిస్తే సలహా మెరుగవుతుంది.',
    SOIL_MATCH: 'మీ నేల రకం ఈ పంటకు అనుకూలం.',
    SOIL_TOLERATED: 'మీ నేల రకాన్ని ఈ పంట తట్టుకుంటుంది, కానీ ఆదర్శం కాదు.',
    SOIL_POOR: 'మీ నేల రకం ఈ పంటకు సరిగా సరిపోదు.',
    TEXTURE_NO_DATA: 'ఈ పంటకు నేల స్వభావ ప్రాధాన్యత నమోదు కాలేదు.',
    RAIN_COVERS_NEED: 'సగటు వర్షపాతం ({rain} మి.మీ.) సాధారణంగా ఈ పంట నీటి అవసరాన్ని ({need_min}–{need_max} మి.మీ.) తీరుస్తుంది; కరువు సంవత్సరాలకు ప్రత్యామ్నాయం అవసరం.',
    IRRIGATION_MATCHES: 'మీ సాగునీరు, నీటి లభ్యత ఈ పంట నీటి అవసరానికి సరిపోతాయి.',
    RAIN_COVERS_HIGH_NEED: 'వర్షపాతం ({rain} మి.మీ.) కనీస అవసరాన్ని తీరుస్తుంది, కానీ ఇది ఎక్కువ నీరు కావలసిన పంట; నమ్మదగిన నీటి వనరు ఉంటే ప్రమాదం తగ్గుతుంది.',
    RAINFED_DEFICIT: 'సాగునీరు లేకుండా వర్షపాతం ({rain} మి.మీ.) కనీస నీటి అవసరంలో ({need_min} మి.మీ.) 60% కూడా తీర్చదు.',
    RAINFED_BELOW_MIN: 'సాగునీరు లేకుండా వార్షిక వర్షపాతం ({rain} మి.మీ.) ఈ పంటకు కనీసం కావలసిన {min} మి.మీ. కంటే తక్కువ.',
    RAINFED_PARTIAL: 'వర్షాధారం మాత్రమే: వర్షపాతం కనీస నీటి అవసరంలో సుమారు {pct}% మాత్రమే తీరుస్తుంది. కరువు ప్రమాదం.',
    NO_IRRIGATION_UNCERTAIN: 'సాగునీరు లేదు, ఈ పంటకు {need} నీటి అవసరం ఉంది; నీరు పరిమితి కారకం.',
    WATER_LIMITING: 'మీ దగ్గర ఉన్న నీరు ఈ పంట {need} నీటి అవసరం కంటే తక్కువ; నీరు పరిమితి కారకం.',
    ELEVATION_TOO_LOW: 'మీ పొలం సుమారు {value} మీ. ఎత్తులో ఉంది; ఈ పంటకు కనీసం {min} మీ. ఎత్తు కావాలి.',
    ELEVATION_OK: 'మీ పొలం ఎత్తు ఈ పంటకు అనుకూలం.',
    ELEVATION_UNKNOWN: 'ఈ పంటకు సుమారు {min} మీ. పైగా ఎత్తు కావాలి; మీ పొలం ఎత్తు తెలియదు.',
    ROTATION_SAME_CROP: 'గత సీజన్‌లో ఇదే పంట; వరుసగా ఒకే పంట వేస్తే పురుగులు, తెగుళ్ళు పెరుగుతాయి. పంట మార్పిడి మంచిది.',
    ROTATION_LEGUME_AFTER_CEREAL: 'ధాన్యపు పంట తర్వాత పప్పు పంట మంచి పంట మార్పిడి: నేలకు నత్రజని చేరుతుంది, పురుగుల చక్రం తెగుతుంది.',
    DURATION_SHORT_OK: 'తక్కువ కాలపు పంట (సుమారు {days} రోజుల నుండి).',
    DURATION_TOO_LONG: 'ఎక్కువ కాలపు పంట (కనీసం {days} రోజులు) — మీ ప్రాధాన్యతకు సరిపోదు.',
    OBJECTIVE_WATER: '{need} నీటి అవసరం — తక్కువ నీటి వినియోగ లక్ష్యం దృష్ట్యా పరిగణించాము.',
    ML_FEATURE_SUPPORTS: 'మీ {feature} ({value}) శిక్షణ డేటాలో ఈ పంటకు కనిపించిన పరిధిలో ({min}–{max}) ఉంది, AI అంచనాకు తోడ్పడింది.',
    ML_FEATURE_SUPPORTS_OUTSIDE: 'మీ {feature} ({value}) AI అంచనాకు తోడ్పడింది, కానీ శిక్షణ పరిధి ({min}–{max}) బయట ఉంది.',
    ML_FEATURE_AGAINST: 'మీ {feature} ({value}) ఈ పంటకు AI స్కోరును తగ్గించింది (శిక్షణ పరిధి {min}–{max}).',
    BUDGET_NOT_COMPARED: 'మీ బడ్జెట్ నమోదైంది, కానీ మీ ప్రాంతానికి ధృవీకరించిన సాగు ఖర్చు సమాచారం లేదు, అందుకే ఖర్చు ఆధారంగా ర్యాంక్ చేయలేదు. మీ అంచనాలతో లాభ కాలిక్యులేటర్ వాడండి.',
    OBJECTIVE_NOT_APPLIED: 'మీ లక్ష్యానికి ధృవీకరించిన ఖర్చు, ధర సమాచారం కావాలి; అది లేదు కాబట్టి ర్యాంకింగ్‌లో వాడలేదు.',
    SIMILAR_SCORES: 'మొదటి రెండు పంటల స్కోర్లు దాదాపు సమానం; మీ అనుభవం, మార్కెట్, కూలీల లభ్యత ఆధారంగా ఎంచుకోండి.',
    WEATHER_UNAVAILABLE: 'గత వాతావరణ సేవ అందుబాటులో లేదు. ఉష్ణోగ్రత, వర్షపాతం మీరే నమోదు చేయండి లేదా మళ్ళీ ప్రయత్నించండి.',
    CLIMATE_NOT_PROVIDED: 'ప్రాంత నిర్దేశాంకాలు లేదా వాతావరణ విలువలు ఇవ్వలేదు, కాబట్టి ఉష్ణోగ్రత, వర్షపాతం తనిఖీ చేయలేదు.',
    CLIMATE_STALE_CACHE: 'వాతావరణ సేవ అందుబాటులో లేదు; గతంలో నిల్వ చేసిన వాతావరణ సమాచారం వాడుతున్నాము.',
    ML_OUT_OF_DISTRIBUTION: 'మీ కొన్ని విలువలు AI మోడల్ శిక్షణ పరిధి బయట ఉన్నాయి, కాబట్టి AI అంచనా వాడలేదు. ఫలితాలు వ్యవసాయ నియమాలపై మాత్రమే.',
    ML_UNAVAILABLE: 'AI మోడల్ ప్రస్తుతం అందుబాటులో లేదు; ఫలితాలు వ్యవసాయ నియమాలపై మాత్రమే.',
    ML_MISSING_INPUTS: 'AI మోడల్‌కు ఉష్ణోగ్రత, తేమ కావాలి కానీ అందుబాటులో లేవు; ఫలితాలు వ్యవసాయ నియమాలపై మాత్రమే.',
    ML_UNIT_MISMATCH: 'మీ N, P, K విలువలు కి.గ్రా/హె.లో ఉన్నాయి; AI శిక్షణ డేటా స్కేల్‌కు విశ్వసనీయంగా మార్చలేము, కాబట్టి AI మోడల్ వాడలేదు.',
    ML_NO_RAINFALL: 'వర్షపాత సమాచారం లేదు, కాబట్టి వర్షపాతం లేకుండా శిక్షణ పొందిన మోడల్ వాడాము (తక్కువ ఖచ్చితత్వం).',
    GET_SOIL_TEST: 'నేల పరీక్ష చేయించండి (దగ్గరి నేల పరీక్ష కేంద్రం నుండి సాయిల్ హెల్త్ కార్డ్) మరియు మరింత నిర్దిష్ట సలహా కోసం నేల పరీక్ష విధానం వాడండి.',
    ADD_CLIMATE: 'వాతావరణ అనుకూలత తనిఖీ కోసం మీ ప్రాంతాన్ని జోడించండి (లేదా ఉష్ణోగ్రత, వర్షపాతం నమోదు చేయండి).',
    PLAN_WATER: 'మొదటి పంట ఎంచుకునే ముందు నమ్మదగిన నీటి వనరు ఏర్పాటు చేసుకోండి; నీరు పరిమితి కారకం.',
    CONFIRM_LOCAL: 'విత్తే సమయం, రకం, విత్తన మూలం గురించి మీ వ్యవసాయ విస్తరణ అధికారి లేదా కృషి విజ్ఞాన కేంద్రంతో నిర్ధారించుకోండి.',
    CHECK_MARKET: 'నిర్ణయించే ముందు దగ్గరి మండీ ధరలు, కొనుగోలుదారులను చూడండి (మండీ ధరల ట్యాబ్).',
    REVIEW_CONSTRAINTS: '“అనుకూలం కాదు” కారణాలు చూడండి — సాధారణంగా నీరు లేదా కాలం పరిమితి. వేరే కాలం లేదా సాగునీటి ఎంపిక ప్రయత్నించండి.',
    CONSULT_EXPERT: 'మీ వ్యవసాయ విస్తరణ అధికారితో మాట్లాడండి లేదా కిసాన్ కాల్ సెంటర్ 1800-180-1551 (ఉచితం) కు కాల్ చేయండి.',
  },
};

export const CROP_T = { en, te };

export function getCropT(lang) {
  const base = CROP_T.en;
  const loc = CROP_T[lang];
  if (!loc) return base;
  // shallow-merge per namespace so missing keys fall back to English
  const out = { ...base };
  for (const k of Object.keys(loc)) {
    out[k] = typeof loc[k] === 'object' && !Array.isArray(loc[k]) && typeof loc[k] !== 'function' ? { ...base[k], ...loc[k] } : loc[k];
  }
  return out;
}

function fill(template, params, t) {
  return template.replace(/\{(\w+)\}/g, (_, k) => {
    let v = params?.[k];
    if (k === 'season') v = t.seasons[v] || v;
    if (k === 'usual' && Array.isArray(v)) v = v.map((s) => t.seasons[s] || s).join(', ');
    if (k === 'need') v = t.waterCat[v] || v;
    if (k === 'feature') v = t.features[v] || v;
    return v === undefined || v === null ? '' : String(v);
  });
}

// Translate a backend reason/warning/next-step object; falls back to its English text.
export function reasonText(item, lang) {
  if (!item) return '';
  const loc = CROP_T[lang];
  const tpl = loc?.codes?.[item.code];
  if (!tpl) return item.text;
  return fill(tpl, item.params || {}, getCropT(lang));
}

export function cropName(name, lang) {
  if (!name) return '';
  return name[lang] || name.en;
}
