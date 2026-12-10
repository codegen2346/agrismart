// AgriSmart Master Agricultural Data Store

export const REGIONS = [
  { id: 'punjab_plains', name: 'Indo-Gangetic Plains (Punjab, Haryana, UP)', soil: 'Alluvial Loam', avgTemp: 24, avgRain: 650, npkDefault: { n: 110, p: 55, k: 45, ph: 7.1 } },
  { id: 'deccan_plateau', name: 'Deccan Plateau (Maharashtra, Karnataka, Telangana)', soil: 'Black Cotton Soil', avgTemp: 28, avgRain: 850, npkDefault: { n: 85, p: 40, k: 50, ph: 7.4 } },
  { id: 'coastal_south', name: 'Coastal Southern Region (TN, Andhra, Kerala)', soil: 'Red & Clay Loam', avgTemp: 30, avgRain: 1200, npkDefault: { n: 120, p: 60, k: 50, ph: 6.2 } },
  { id: 'central_india', name: 'Central Highlands (MP, Rajasthan, Gujarat)', soil: 'Sandy & Red Soil', avgTemp: 27, avgRain: 700, npkDefault: { n: 75, p: 45, k: 35, ph: 7.8 } },
  { id: 'eastern_deltas', name: 'Eastern Delta Region (West Bengal, Odisha, Bihar)', soil: 'Deep Clay Alluvial', avgTemp: 26, avgRain: 1450, npkDefault: { n: 130, p: 65, k: 60, ph: 6.0 } }
];

export const SOIL_TYPES = [
  { id: 'alluvial', name: 'Alluvial Soil', desc: 'Highly fertile, rich in potash & humus, best for cereals & pulses' },
  { id: 'black', name: 'Black Cotton Soil (Regur)', desc: 'High clay content & moisture retention, rich in calcium & iron' },
  { id: 'red', name: 'Red & Yellow Soil', desc: 'Porous, rich in iron, responsive to fertilizers and irrigation' },
  { id: 'clay_loam', name: 'Clay Loam Soil', desc: 'Excellent water holding capacity, rich in organic matter' },
  { id: 'sandy_loam', name: 'Sandy Loam Soil', desc: 'Well-drained, easy to till, ideal for vegetables & root crops' }
];

export const CROPS_DATA = [
  {
    id: 'paddy',
    name: 'Paddy / Rice',
    hindiName: 'धान / चावल',
    category: 'Cereal',
    season: 'Kharif',
    durationDays: 130,
    npkNeeded: { n: 120, p: 60, k: 40 },
    phRange: [5.5, 7.0],
    preferredSoils: ['clay_loam', 'alluvial'],
    idealTemp: [20, 35],
    minRainfall: 1000,
    waterRequirement: 'High (1200-1400 mm)',
    avgYieldPerAcre: 26, // Quintals
    marketPricePerQtl: 2300, // INR
    inputCostPerAcre: 18500,
    icon: '🌾',
    companionCrops: ['Azolla', 'Sesbania (Green Manure)', 'Fish Co-culture'],
    description: 'Staple grain crop thriving in waterlogged fertile clay and alluvial soils with warm weather.'
  },
  {
    id: 'wheat',
    name: 'Wheat',
    hindiName: 'गेहूं',
    category: 'Cereal',
    season: 'Rabi',
    durationDays: 120,
    npkNeeded: { n: 100, p: 50, k: 40 },
    phRange: [6.0, 7.5],
    preferredSoils: ['alluvial', 'sandy_loam'],
    idealTemp: [12, 25],
    minRainfall: 450,
    waterRequirement: 'Moderate (450-600 mm)',
    avgYieldPerAcre: 22,
    marketPricePerQtl: 2275,
    inputCostPerAcre: 15200,
    icon: '🌾',
    companionCrops: ['Mustard', 'Chickpea', 'Lentil'],
    description: 'Major Rabi cereal requiring cool growing season and bright sunshine during ripening.'
  },
  {
    id: 'cotton',
    name: 'Bt Cotton',
    hindiName: 'कपास',
    category: 'Cash Crop',
    season: 'Kharif',
    durationDays: 165,
    npkNeeded: { n: 90, p: 45, k: 45 },
    phRange: [6.0, 8.0],
    preferredSoils: ['black', 'alluvial'],
    idealTemp: [21, 32],
    minRainfall: 500,
    waterRequirement: 'Moderate to High (600-800 mm)',
    avgYieldPerAcre: 12,
    marketPricePerQtl: 7120,
    inputCostPerAcre: 24000,
    icon: '☁️',
    companionCrops: ['Cowpea', 'Groundnut', 'Marigold'],
    description: 'High-value fiber cash crop best suited for black soils with warm temperatures.'
  },
  {
    id: 'maize',
    name: 'Maize / Corn',
    hindiName: 'मक्का',
    category: 'Cereal',
    season: 'Kharif / Rabi',
    durationDays: 100,
    npkNeeded: { n: 110, p: 60, k: 50 },
    phRange: [5.5, 7.5],
    preferredSoils: ['sandy_loam', 'alluvial'],
    idealTemp: [18, 30],
    minRainfall: 500,
    waterRequirement: 'Moderate (500-750 mm)',
    avgYieldPerAcre: 25,
    marketPricePerQtl: 2090,
    inputCostPerAcre: 14000,
    icon: '🌽',
    companionCrops: ['Beans', 'Pumpkins', 'Soyabean'],
    description: 'Versatile food & fodder crop with high yield potential under balanced NPK nutrition.'
  },
  {
    id: 'tomato',
    name: 'Hybrid Tomato',
    hindiName: 'टमाटर',
    category: 'Horticulture',
    season: 'Round the year / Zaid',
    durationDays: 110,
    npkNeeded: { n: 140, p: 80, k: 100 },
    phRange: [6.0, 7.0],
    preferredSoils: ['sandy_loam', 'red'],
    idealTemp: [18, 28],
    minRainfall: 400,
    waterRequirement: 'Frequent Drip (400-600 mm)',
    avgYieldPerAcre: 190,
    marketPricePerQtl: 3400,
    inputCostPerAcre: 45000,
    icon: '🍅',
    companionCrops: ['Basil', 'Marigold', 'Garlic'],
    description: 'High-return commercial vegetable crop requiring organic mulching and drip irrigation.'
  },
  {
    id: 'soyabean',
    name: 'Soyabean',
    hindiName: 'सोयाबीन',
    category: 'Oilseed / Legume',
    season: 'Kharif',
    durationDays: 100,
    npkNeeded: { n: 30, p: 80, k: 40 },
    phRange: [6.0, 7.5],
    preferredSoils: ['black', 'clay_loam'],
    idealTemp: [20, 30],
    minRainfall: 600,
    waterRequirement: 'Moderate (500-700 mm)',
    avgYieldPerAcre: 14,
    marketPricePerQtl: 4650,
    inputCostPerAcre: 13500,
    icon: '🫘',
    companionCrops: ['Maize', 'Sorghum', 'Pigeon Pea'],
    description: 'Nitrogen-fixing oilseed crop improving soil health while giving lucrative market returns.'
  },
  {
    id: 'mustard',
    name: 'Mustard',
    hindiName: 'सरसों',
    category: 'Oilseed',
    season: 'Rabi',
    durationDays: 115,
    npkNeeded: { n: 80, p: 40, k: 40 },
    phRange: [6.0, 7.5],
    preferredSoils: ['sandy_loam', 'alluvial'],
    idealTemp: [10, 25],
    minRainfall: 350,
    waterRequirement: 'Low (300-450 mm)',
    avgYieldPerAcre: 10,
    marketPricePerQtl: 5650,
    inputCostPerAcre: 10800,
    icon: '🌼',
    companionCrops: ['Wheat', 'Barley', 'Chickpea'],
    description: 'Drought-tolerant oilseed requiring minimal irrigation and thriving in cool Rabi winters.'
  },
  {
    id: 'potato',
    name: 'Potato',
    hindiName: 'आलू',
    category: 'Horticulture',
    season: 'Rabi',
    durationDays: 95,
    npkNeeded: { n: 120, p: 100, k: 120 },
    phRange: [5.0, 6.5],
    preferredSoils: ['sandy_loam', 'alluvial'],
    idealTemp: [15, 22],
    minRainfall: 400,
    waterRequirement: 'Moderate (400-500 mm)',
    avgYieldPerAcre: 140,
    marketPricePerQtl: 1850,
    inputCostPerAcre: 38000,
    icon: '🥔',
    companionCrops: ['Horseradish', 'Corn', 'Cabbage'],
    description: 'Fast-growing tuber crop requiring loose well-aerated sandy soil and potassium rich soil.'
  }
];

export const DISEASE_SAMPLES = [
  {
    id: 'rice_blast',
    crop: 'Paddy / Rice',
    diseaseName: 'Rice Blast (Magnaporthe oryzae)',
    hindiName: 'धान का झुलसा रोग (राइस ब्लास्ट)',
    severity: 'High',
    confidence: 96.4,
    symptoms: [
      'Spindle/diamond shaped lesions with whitish-grey centers on leaves',
      'Brown reddish margins around lesions',
      'Neck rot causing unfilled grain panicles'
    ],
    organicTreatment: [
      'Foliar spray of Neem seed kernel extract (NSKE 5%) at 50ml/L water',
      'Apply Trichoderma viride or Pseudomonas fluorescens (10g/L water)',
      'Avoid excessive nitrogen fertilization'
    ],
    chemicalTreatment: [
      'Spray Tricyclazole 75 WP @ 0.6g/L water',
      'Or spray Isoprothiolane 40 EC @ 1.5ml/L water during booting stage'
    ],
    prevention: 'Use resistant varieties (e.g. Swarna Sub1, IR64), burn infected crop residue, ensure proper field drainage.',
    badgeClass: 'badge-danger',
    imageGradient: 'linear-gradient(135deg, #1e3a1e, #3e2723)',
    visualSvg: `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="200" fill="#2d4a27"/><path d="M40 160 Q 100 20 160 160 Q 100 130 40 160 Z" fill="#4caf50"/><ellipse cx="100" cy="90" rx="25" ry="12" fill="#d7ccc8" stroke="#8d6e63" stroke-width="4"/><ellipse cx="70" cy="120" rx="18" ry="8" fill="#d7ccc8" stroke="#8d6e63" stroke-width="3"/><ellipse cx="130" cy="110" rx="15" ry="7" fill="#d7ccc8" stroke="#8d6e63" stroke-width="3"/></svg>`
  },
  {
    id: 'wheat_yellow_rust',
    crop: 'Wheat',
    diseaseName: 'Yellow Stripe Rust (Puccinia striiformis)',
    hindiName: 'गेहूं का पीला रतुआ (स्ट्राइप रस्ट)',
    severity: 'High',
    confidence: 94.8,
    symptoms: [
      'Linear rows of bright yellow pustules along leaf veins',
      'Powder-like yellow spores rubbing off on fingers',
      'Premature drying of leaf tips'
    ],
    organicTreatment: [
      'Spray Panchagavya 3% solution or Cow urine (10%) mixture',
      'Apply Bio-control agent Ampelomyces quisqualis'
    ],
    chemicalTreatment: [
      'Foliar spray of Propiconazole 25 EC @ 1ml/L water',
      'Or Tebuconazole 259 EC @ 1.25ml/L at first sign of yellow stripes'
    ],
    prevention: 'Sow rust-resistant wheat varieties (HD 2967, PBW 550), monitor fields weekly during cold humid weather.',
    badgeClass: 'badge-warning',
    imageGradient: 'linear-gradient(135deg, #4a3b00, #1b2612)',
    visualSvg: `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="200" fill="#1b2e15"/><path d="M30 170 Q 100 10 170 170 Q 100 140 30 170 Z" fill="#66bb6a"/><line x1="70" y1="50" x2="70" y2="150" stroke="#fbc02d" stroke-width="6" stroke-dasharray="8 4"/><line x1="100" y1="30" x2="100" y2="160" stroke="#fbc02d" stroke-width="6" stroke-dasharray="8 4"/><line x1="130" y1="60" x2="130" y2="150" stroke="#fbc02d" stroke-width="6" stroke-dasharray="8 4"/></svg>`
  },
  {
    id: 'tomato_early_blight',
    crop: 'Tomato',
    diseaseName: 'Tomato Early Blight (Alternaria solani)',
    hindiName: 'टमाटर का अगेती झुलसा रोग',
    severity: 'Moderate',
    confidence: 97.1,
    symptoms: [
      'Dark brown spots with concentric concentric rings ("target board")',
      'Yellow halo surrounding necrotic spots on mature leaves',
      'Defoliation starting from lower canopy upwards'
    ],
    organicTreatment: [
      'Baking soda spray (1 tbsp baking soda + 1 tsp liquid soap per 4L water)',
      'Apply Bacillus subtilis strain QST 713 foliar spray',
      'Mulch soil base to prevent fungal spores splashing from soil'
    ],
    chemicalTreatment: [
      'Spray Mancozeb 75 WP @ 2g/L water',
      'Or Chlorothalonil 75 WP @ 2g/L every 10-14 days'
    ],
    prevention: 'Staking tomato plants, drip irrigation instead of overhead watering, 3-year crop rotation with non-solanaceous crops.',
    badgeClass: 'badge-warning',
    imageGradient: 'linear-gradient(135deg, #3e2723, #1b5e20)',
    visualSvg: `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="200" fill="#1b381e"/><circle cx="100" cy="100" r="70" fill="#43a047"/><circle cx="80" cy="80" r="22" fill="#3e2723" stroke="#fbc02d" stroke-width="3"/><circle cx="80" cy="80" r="14" fill="#5d4037"/><circle cx="130" cy="120" r="18" fill="#3e2723" stroke="#fbc02d" stroke-width="3"/><circle cx="130" cy="120" r="10" fill="#5d4037"/></svg>`
  },
  {
    id: 'cotton_leaf_curl',
    crop: 'Bt Cotton',
    diseaseName: 'Cotton Leaf Curl Virus (CLCuV)',
    hindiName: 'कपास का पत्ती मोड़ रोग',
    severity: 'High',
    confidence: 93.9,
    symptoms: [
      'Upward and downward cupping & thickening of leaf margins',
      'Enation (cup-like leaf outgrowth) on under-surface of main veins',
      'Severe stunting and reduction in boll formation'
    ],
    organicTreatment: [
      'Install yellow sticky traps (15-20 traps/acre) to trap Whiteflies',
      'Spray Neem Oil 10,000 PPM @ 3ml/L water + soap emulsifier'
    ],
    chemicalTreatment: [
      'Control Whitefly vector: Spray Imidacloprid 17.8 SL @ 0.5ml/L',
      'Or Diafenthiuron 50 WP @ 1.2g/L water'
    ],
    prevention: 'Eradicate weed hosts (Abutilon indicum), plant vector barrier crops like Sorghum/Maize along borders.',
    badgeClass: 'badge-danger',
    imageGradient: 'linear-gradient(135deg, #1c3111, #4a148c)',
    visualSvg: `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="200" fill="#1b2e15"/><path d="M50 150 Q 80 40 150 70 Q 130 160 50 150 Z" fill="#33691e"/><path d="M60 140 Q 90 60 140 80" stroke="#76ff03" stroke-width="5" fill="none"/><path d="M80 110 Q 110 80 130 110" stroke="#76ff03" stroke-width="4" fill="none"/></svg>`
  },
  {
    id: 'healthy_crop',
    crop: 'All Crops',
    diseaseName: 'Healthy Crop (No Disease Detected)',
    hindiName: 'स्वस्थ फसल (कोई बीमारी नहीं)',
    severity: 'None',
    confidence: 99.2,
    symptoms: [
      'Uniform deep green leaf pigmentation',
      'Zero necrotic spots, chlorosis, or pest damage',
      'Optimal cell turgidity & vigorous foliage growth'
    ],
    organicTreatment: [
      'Maintain regular organic soil enrichment with Jeevamrut or Vermicompost',
      'Prophylactic spray of Neem oil (2ml/L) once every 20 days'
    ],
    chemicalTreatment: [
      'No chemical intervention required! Maintain balanced NPK micro-nutrients.'
    ],
    prevention: 'Continue routine field monitoring, soil moisture management, and balanced irrigation schedules.',
    badgeClass: 'badge-success',
    imageGradient: 'linear-gradient(135deg, #0b3c1b, #1b5e20)',
    visualSvg: `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="200" fill="#0d2818"/><path d="M30 170 Q 100 10 170 170 Q 100 135 30 170 Z" fill="#00e676"/><path d="M100 170 L 100 40" stroke="#b9f6ca" stroke-width="4"/><path d="M100 100 L 140 70" stroke="#b9f6ca" stroke-width="3"/><path d="M100 120 L 60 90" stroke="#b9f6ca" stroke-width="3"/></svg>`
  }
];

export const LIVE_MANDI_PRICES = [
  { crop: 'Wheat (गेहूं)', mandi: 'Khanna Mandi, Punjab', state: 'Punjab', modalPrice: 2320, minPrice: 2275, maxPrice: 2380, arrivalsQtl: 4500, trend: 'up', changePct: +1.8 },
  { crop: 'Paddy Dhan (धान)', mandi: 'Karnal APMC, Haryana', state: 'Haryana', modalPrice: 2350, minPrice: 2290, maxPrice: 2410, arrivalsQtl: 6200, trend: 'stable', changePct: 0.0 },
  { crop: 'Bt Cotton (कपास)', mandi: 'Rajkot APMC, Gujarat', state: 'Gujarat', modalPrice: 7250, minPrice: 6900, maxPrice: 7480, arrivalsQtl: 2800, trend: 'up', changePct: +3.2 },
  { crop: 'Tomato (टमाटर)', mandi: 'Azadpur Mandi, Delhi', state: 'Delhi', modalPrice: 3450, minPrice: 2800, maxPrice: 3900, arrivalsQtl: 1400, trend: 'down', changePct: -2.4 },
  { crop: 'Soyabean (सोयाबीन)', mandi: 'Indore APMC, MP', state: 'Madhya Pradesh', modalPrice: 4720, minPrice: 4550, maxPrice: 4890, arrivalsQtl: 5100, trend: 'up', changePct: +1.2 },
  { crop: 'Mustard (सरसों)', mandi: 'Bharatpur Mandi, Rajasthan', state: 'Rajasthan', modalPrice: 5780, minPrice: 5500, maxPrice: 5920, arrivalsQtl: 3300, trend: 'up', changePct: +0.9 },
  { crop: 'Potato (आलू)', mandi: 'Farrukhabad APMC, UP', state: 'Uttar Pradesh', modalPrice: 1880, minPrice: 1720, maxPrice: 1980, arrivalsQtl: 8900, trend: 'stable', changePct: +0.2 },
  { crop: 'Maize (मक्का)', mandi: 'Davangere APMC, Karnataka', state: 'Karnataka', modalPrice: 2140, minPrice: 2020, maxPrice: 2210, arrivalsQtl: 3100, trend: 'down', changePct: -1.1 }
];

export const GOVT_SCHEMES = [
  {
    id: 'pm_kisan',
    name: 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)',
    category: 'Direct Income Support',
    benefit: '₹6,000 per year in 3 equal installments of ₹2,000 directly into bank account',
    eligibility: 'All landholding farmer families across India holding cultivable land',
    documentsNeeded: ['Aadhaar Card', 'Land Holding Record (Khasra/Khatauni)', 'Active Savings Bank Account details'],
    link: 'https://pmkisan.gov.in',
    status: 'Active & Enrolling'
  },
  {
    id: 'pmfby',
    name: 'Pradhan Mantri Fasal Bima Yojana (PMFBY)',
    category: 'Crop Insurance',
    benefit: 'Comprehensive crop loss coverage against non-preventable natural risks at ultra-low premium (1.5% Rabi, 2% Kharif)',
    eligibility: 'All farmers growing notified crops in notified areas including sharecroppers & tenant farmers',
    documentsNeeded: ['Sowing Certificate', 'Land Ownership/Tenant Proof', 'Aadhaar Card', 'Bank Passbook'],
    link: 'https://pmfby.gov.in',
    status: 'Active for Kharif/Rabi'
  },
  {
    id: 'pmksy',
    name: 'Pradhan Mantri Krishi Sinchayee Yojana (PMKSY) - Per Drop More Crop',
    category: 'Irrigation & Water Conservation',
    benefit: '45% to 55% financial subsidy on installation of Drip & Sprinkler Irrigation Systems',
    eligibility: 'Farmers having cultivable land with accessible irrigation water source',
    documentsNeeded: ['Land ownership document', 'Water availability proof', 'Aadhaar Card', 'Quotations from approved vendor'],
    link: 'https://pmksy.gov.in',
    status: 'Subsidy Open'
  },
  {
    id: 'soil_health_card',
    name: 'Soil Health Card Scheme',
    category: 'Soil Health & Nutrition',
    benefit: 'Free soil testing for 12 parameters (N, P, K, S, Zn, Fe, Cu, Mn, Bo, pH, EC, OC) & customized fertilizer advice every 2 years',
    eligibility: 'All farmers across India',
    documentsNeeded: ['Aadhaar Card', 'Farm survey number'],
    link: 'https://soilhealth.dac.gov.in',
    status: 'Free Testing Active'
  },
  {
    id: 'smam',
    name: 'Sub-Mission on Agricultural Mechanization (SMAM)',
    category: 'Farm Equipment Subsidy',
    benefit: '40% to 50% subsidy on procurement of tractors, rotavators, power tillers, harvesters, and laser land levelers',
    eligibility: 'Small & Marginal farmers, Women farmers, SC/ST farmers given priority',
    documentsNeeded: ['Aadhaar Card', 'Caste/Category certificate if applicable', 'Land records', 'Bank account details'],
    link: 'https://agrimachinery.nic.in',
    status: 'Portal Open'
  }
];
