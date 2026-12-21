# Crop Recommendation Module

## Problem

A farmer asks: *"I have three acres in Srikakulam, Andhra Pradesh. Which crop should I grow this season, given my soil, weather, water and money?"*

The old module answered with a hand-tuned score that started at 100, never went below 45%, ignored rainfall and used region-default soil values. See `docs/audit.md`.

## Solution: three layers

1. **ML model (Layer 1).** A Random Forest is trained on the Crop Recommendation Dataset (22 crops). It is used only in Advanced mode, only with dataset-scale N/P/K, and only when every input lies inside the training range.
2. **Feasibility rules (Layer 2).** These run independently for 30 crops from `backend/data/crop_rules.json`. A crop that fails a mandatory rule is **never** recommended, even with a high ML probability; it is listed under "The AI model favoured these, but they failed essential checks".
3. **Ranking (Layer 3).** A weighted mean of the available factor scores plus small, disclosed preference adjustments.

## Rules (`backend/services/crop_rules.py`)

| Factor | Data | Mandatory (→ unsuitable) | Preference (lowers score) |
|---|---|---|---|
| Season | NCERT kharif/rabi/zaid lists; additional seasons marked `needs_expert_review` | Selected season not a listed season | Perennials: season "not applicable" (0.8) |
| Temperature | EcoCrop optimal/absolute range vs 10-year **season** mean (annual mean for perennials) | Outside absolute range | Between optimal and absolute: linear ramp |
| Rainfall | EcoCrop **annual** rainfall range vs 10-year annual total | — (irrigation can compensate) | Below optimal (raised to 0.7 if irrigated); above absolute max (0.2, waterlogging risk) |
| Soil pH | EcoCrop optimal/absolute pH | Outside absolute range | Between optimal and absolute |
| Soil texture | EcoCrop texture classes; AgriSmart soil type → texture mapping (assumption, below) | — | Tolerated 0.6, poor 0.2 |
| Water | FAO seasonal water need (or EcoCrop optimal rainfall as a proxy, flagged) vs season rainfall and irrigation level | No irrigation and rainfall < 60% of minimum need, or below EcoCrop absolute minimum | Partial cover, limited irrigation |
| Region | Coffee ≥ 500 m (Coffee Board); apple ≥ 1,000 m (NHB, `needs_expert_review`) | Elevation below minimum | Elevation unknown → note |
| Rotation | FAO Conservation Agriculture principle | — | Same crop as last season −5; pulse after cereal +3 |
| Duration / objective | EcoCrop crop cycle; FAO water category | — | Short-duration and lower-water objectives ±3–5 |

**Soil type → texture mapping (AgriSmart assumption):** alluvial → medium · black → heavy · red → light/medium · clay loam → heavy/medium · sandy loam → light · clay → heavy · laterite → light/medium. A soil mismatch is deliberately **not** mandatory, because this mapping is approximate.

Status is *unsuitable* if any mandatory rule fails, *conditionally suitable* if any scored factor is below 0.7, and *suitable* otherwise. If no crop survives, the response is `insufficient_suitability` with next steps. Three crops are never forced.

## Ranking (`backend/data/ranking_config.json`)

Weights: ML 0.40 · climate 0.20 · water 0.20 · season 0.10 · economic 0.10 · soil 0.10. The brief's formula plus soil, so Basic mode accounts for soil.

- Weights are **renormalised over available factors**. Economic data is never available automatically, so it is always listed under `factors_missing`.
- Climate is partly double-counted in Advanced mode (the ML model also sees climate). It is kept because the rules come from an independent source and the model barely uses temperature.
- **The weights are not validated** (`validated: false`).

ML-covered crops and rule-only crops are ranked in **separate lists**, because a rule-only score lacks the ML factor and isn't comparable.

**Certainty** is *medium* at best (Advanced mode, ML used, climate available). It drops to *low* for Basic mode, ML not used, crops not covered by ML, or missing climate. It is never "high", because the training data is not field-validated.

## Climate handling

- **Historical:** 10 full calendar years of ERA5 daily data from Open-Meteo, averaged into monthly normals. Season months: kharif Jun–Oct, rabi Nov–Mar, zaid Mar–May.
- **ML rainfall feature:** mean monthly rainfall of the season. This is an assumption, because the dataset's rainfall period is undocumented.
- **Forecast:** the 7-day forecast is shown for field operations only and **never used for crop selection**. Today's rain is never used as seasonal rainfall.
- **Provenance:** source, period, `live`/`cached`/`stale`/`manual` status and timestamp are shown in the UI. On API failure, labelled stale cache is used if present; otherwise the farmer is asked to retry or enter values manually.

## Input modes

| Mode | What is sent | ML |
|---|---|---|
| Basic | Location, soil type, season, irrigation, water (optional pH) | Not used, and no N/P/K is ever invented |
| Advanced | + measured N, P, K, pH in the AI dataset scale | Used if inputs are in range |
| Soil Health Card | OCR (tesseract.js; pdf.js text layer for digital PDFs) → farmer checks every value (uncertain ones highlighted) → confirmation checkbox → sent as `kg_per_ha` | Not used (unit mismatch), but pH and soil rules are |

## Frontend (`src/components/CropRecommendation.jsx`, `src/components/crop/`)

- **Layout:** farm profile summary · mode selector · farm information (location search, GPS, area in acres/hectares, soil, season, previous crop, irrigation, water, duration, objective, budget) · soil values · climate panel · "Find Suitable Crops".
- **Results:** up to 3 cards with rank, score, status, water need, duration, seasons, ML probability, reasons and risks, "View details" (soil/climate/water/season/ML explanation/score breakdown/risks/notes/financial calculator), Compare and "I chose this crop".
- **Below the cards:** comparison charts (Chart.js, real values only), next steps, alternatives, rule-only crops, ML-rejected crops, unsuitable crops and data sources.
- **Actions:** Listen (Web Speech API, in the selected language, built from the actual result), Save, History, Download (.txt summary), Edit inputs, Recalculate, Ask by voice.
- **Shared farm profile:** soil type, area and season stay in sync with the existing `FarmProfileBar`.
- **Mobile:** works at 360 px with no horizontal page scroll (Playwright-verified), touch targets of 44 px or more, and `:focus-visible` outlines.

## Language and voice

- English and Telugu strings for the whole module are in `src/utils/cropTranslations.js`. Other languages fall back to English for this module's strings.
- Backend reasons carry a `code` and `params`, which the frontend translates. Unknown codes fall back to English text.
- **The Telugu text was drafted for this feature and needs review by a native speaker before production.**
- Voice playback uses `speakText()`. If no voice for the language is installed, the UI says so. It has been tested only in desktop Chromium (Playwright); playback on Android phones has **not** been verified. Voice questions such as "నా పొలానికి ఏ పంట అనుకూలంగా ఉంటుంది?" trigger a recommendation by keyword match (`పంట`, `crop`, …) using the browser's speech recognition, which is unavailable in Firefox.

## Known limitations

1. The ML training data is likely synthetic, has no geography, and its N/P/K and rainfall units are undocumented.
2. EcoCrop ranges are global, not cultivar- or India-specific. Many Andhra Pradesh sowing calendars are marked `needs_expert_review`.
3. There is no verified yield, cost or live mandi price data. Economics is calculated from farmer-entered values or opt-in MSP only.
4. Ranking weights are unvalidated.
5. OCR was verified only on a clear synthetic image; real phone photos of cards will be noisier.
6. History isolation relies on a device token, not real authentication.

## Future improvements

- Train on real, georeferenced observations, for example crop-wise district area/yield from DES or ICRISAT district-level data joined with Soil Health Card aggregates.
- Validate ranking weights against KVK or farmer outcome data.
- Integrate the AGMARKNET API (needs a key) and CACP cost data.
- Add ANGRAU crop calendars per agro-climatic zone.
- Replace the owner token with real authentication; add server-side PDF reports.
