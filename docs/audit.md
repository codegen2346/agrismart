# Repository Audit — Crop Recommendation Module

Audit date: 2026-12-21 · Branch: `feature/ai-crop-recommendation` · Base commit: `d926480`

## What existed

| Area | Finding |
|---|---|
| Stack | React 19 + Vite 8, Chart.js 4 (`react-chartjs-2`), lucide-react, canvas-confetti. No backend, no tests, no test framework. |
| `CropRecommendation.jsx` | Pure client-side heuristic. Every crop starts at `score = 100` and loses fixed points (NPK distance ×0.15/0.2/0.15 capped at 30, pH −15, soil −15, temperature −15, season −15/+5). The result is clamped to **45–99%** and shown as a "Suitability Index" / "% Match", so it never shows a crop as clearly unsuitable. |
| Unused input | The `rainfall` slider is in the `useMemo` dependency list but **never used** in the score. |
| Economics | Yield, mandi price and input cost per acre are static constants in `agriData.js`, with no source or date. "Net profit" is shown as a single exact figure with no uncertainty. |
| Crop data | `CROPS_DATA` has 8 crops (paddy, wheat, cotton, maize, tomato, soyabean, mustard, potato). It is also used by `IrrigationGuidance.jsx` and `FertilizerPestGuidance.jsx`, **so it is left unchanged**. |
| Farm profile | `{regionId, locationName, soilType, landAcres, season, npk}`. `npk` is filled from a **region default**, not a soil test, so the old engine always ran on made-up soil values. |
| `FarmProfileBar.jsx` | GPS "detection" is a `setTimeout` that always returns *Ludhiana, Punjab* (simulated). Left as is (out of scope); the crop module has its own real geocoding/GPS. |
| `WeatherAdvisory.jsx` | Hard-coded current weather and 5-day forecast (simulated). Out of scope; not used by the new module. |
| `IoTSimulator.jsx` | `Math.random()` sensor values (simulated). Out of scope. |
| `SoilHealthCardModal.jsx` | Prints the region-default NPK as "kg/ha". This is a print view, not an upload/OCR feature. |
| Auth (`AuthContext.jsx`) | Front-end only. `login()` accepts any credentials and returns a hard-coded user. **No backend identity**, so server-side per-user isolation cannot rely on it (see `docs/architecture.md` → History isolation). |
| Translations | 9 languages, 4 namespaces (`tabs`, `farmBar`, `voice`, `common`). No crop-module strings. |
| Speech | `speakText()` uses the Web Speech API with BCP-47 mapping (incl. `te-IN`). It does not report whether a matching voice exists. |
| Styling | Global design tokens in `src/index.css` (`glass-panel`, `glass-card`, `btn-*`, `badge-*`, `form-*`). Mostly inline styles. `.grid-responsive` is used but **not defined**, so the crop page's `320px 1fr` grid overflowed on 360 px screens. |

## Problems identified

1. Not machine learning, despite the "AI" labels; the score is a hand-tuned deduction.
2. Scores are clamped to ≥45%, so an unsuitable crop is still shown as a "45% match".
3. The rainfall input is ignored.
4. The soil values are region defaults shown as if they were the farmer's soil test.
5. Economic figures have no source and are presented as exact.
6. There is no way to return "no suitable crop".
7. No validation, error states, tests or backend.
8. The layout breaks below about 700 px (`grid-responsive` is undefined).

## Plan of record

Replace the heuristic with a three-layer backend (ML model → FAO-EcoCrop-based feasibility rules → configurable ranking), keep the old module's look (glass panels, emerald palette), and leave the other modules untouched.
