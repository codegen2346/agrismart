# AgriSmart — AI-Powered Smart Agriculture and Intelligent Crop Advisory System

AgriSmart is a React + Vite advisory platform for Indian farmers: crop recommendation, disease scanner, weather, irrigation, fertilizer, mandi prices, schemes and IoT modules.

This branch replaces the **Crop Recommendation** module with a hybrid, explainable system:

- **ML model:** a Random Forest selected from five algorithms, trained on the public Crop Recommendation Dataset.
- **Feasibility rules:** FAO EcoCrop climate and pH ranges, NCERT season calendars and FAO crop water needs.
- **Ranking:** configurable and transparent.
- **Climate:** 10-year ERA5 normals from Open-Meteo for the farm's location.
- **Languages and voice:** English and Telugu, with voice playback.
- **Soil Health Card:** OCR with mandatory farmer verification.
- **History:** stored per device.

> Decision support only. Scores are 0–100 compatibility ratings, not probabilities or guarantees. The ML training data is very likely synthetic; see [docs/dataset_report.md](docs/dataset_report.md).

## Documentation

| Doc | Contents |
|---|---|
| [docs/crop_recommendation.md](docs/crop_recommendation.md) | Module design, rules, ranking, input modes, language, limitations |
| [docs/architecture.md](docs/architecture.md) | System, ML pipeline, workflow, frontend–backend, hybrid decision diagrams (Mermaid), history isolation |
| [docs/dataset_report.md](docs/dataset_report.md) | Dataset provenance, licence, units, synthetic-data evidence |
| [docs/model_report.md](docs/model_report.md) | Model comparison, selected model, metrics, robustness |
| [docs/api_documentation.md](docs/api_documentation.md) | Endpoints, schemas, errors |
| [docs/testing_report.md](docs/testing_report.md) | Test results and scenario coverage |
| [docs/deployment.md](docs/deployment.md) | Vercel / Render / Neon setup and troubleshooting |
| [docs/presentation.md](docs/presentation.md) | Pitch, demo script, jury Q&A |
| [docs/audit.md](docs/audit.md) | Audit of the original implementation |

## Run locally (Windows PowerShell)

Prerequisites: Node.js 20+ and Python 3.12+ (the `py` launcher).

```powershell
# 1. Frontend dependencies
npm install

# 2. Python environment + backend dependencies
py -m venv .venv
.venv\Scripts\python -m pip install -r backend\requirements.txt

# 3. Configuration (optional — defaults work locally)
Copy-Item .env.example .env

# 4. Start the backend (terminal 1)
.venv\Scripts\python -m uvicorn backend.main:app --reload --port 8000
#    check: http://localhost:8000/api/health   docs: http://localhost:8000/docs

# 5. Start the frontend (terminal 2)
npm run dev
#    open http://localhost:5173 → "Enter as Farmer" → Crop Recommendation
```

The trained model is committed in `ml/models/`, so training is optional. To reproduce it:

```powershell
.venv\Scripts\python -m pip install -r ml\requirements.txt
.venv\Scripts\python ml\download_data.py      # downloads + MD5-verifies the dataset (not committed)
.venv\Scripts\python ml\preprocessing.py      # data profile + synthetic-generation check
.venv\Scripts\python ml\train.py              # trains 5 models, selects, exports model + reports
.venv\Scripts\python ml\build_crop_rules.py   # rebuilds backend\data\crop_rules.json from FAO EcoCrop
```

## Tests

```powershell
.venv\Scripts\python -m pytest backend\tests     # backend (offline; fake weather provider)
npm test                                        # Vitest unit + component tests
npx playwright install chromium                 # once
npm run test:e2e                                # Playwright e2e (backend must be running on :8000)
npm run build                                   # production build
```

Last run (2026-12-21): **55 pytest, 23 Vitest and 16 Playwright tests passed, 0 failed.**

## Environment variables

See [.env.example](.env.example).

- **Backend:** `CORS_ORIGINS`, `DATABASE_URL` (SQLite default; PostgreSQL via `postgresql+psycopg://…`), `MODEL_DIR`, `CACHE_DIR`, `WEATHER_TIMEOUT_SECONDS`, `CLIMATE_TIMEOUT_SECONDS`, `CLIMATE_YEARS`, `RATE_LIMIT_PER_MINUTE`, `LOG_LEVEL`.
- **Frontend:** `VITE_API_BASE_URL`.

No API keys are needed: Open-Meteo is keyless.

## Project layout

```
backend/   FastAPI app: routes/, services/ (prediction, crop_rules, ranking, explanation, recommender,
           weather, economics, history), schemas/, data/ (crop_rules.json, ranking_config.json), tests/
ml/        download_data.py, preprocessing.py, train.py, evaluate.py, build_crop_rules.py, models/, reports/
src/       React app; crop module in components/CropRecommendation.jsx + components/crop/,
           services/cropApi.js, services/weatherApi.js, utils/cropValidation.js, cropTranslations.js, soilCardParser.js
tests/e2e/ Playwright specs
docs/      documentation
```

## Known limitations

These are summarised here; details are in each document.

- The ML training data is likely synthetic and covers only 22 crops, with undocumented N/P/K units and rainfall period.
- There is no field validation, and the ranking weights are unvalidated.
- There are no verified yield, cost or live mandi price data; profit is calculated only from farmer inputs or the opt-in MSP.
- The Telugu text needs native-speaker review.
- Voice playback is unverified on mobile devices.
- OCR was tested only on a synthetic image.
- History uses a per-device token because the existing login is front-end only.
- Other modules (weather ticker in the header, IoT, disease scanner) still contain simulated data and were out of scope.
