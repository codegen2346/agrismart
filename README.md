# AgriSmart — AI-Powered Smart Agriculture and Intelligent Crop Advisory System

> **Jury demo:** the community disease early-warning walkthrough is in [DEMO_GUIDE.md](DEMO_GUIDE.md).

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
| [docs/broadcast-alerts.md](docs/broadcast-alerts.md) | Officer Broadcast Alerts: workflow, farmer inbox, analytics definitions, test accounts, limitations |
| [docs/broadcast-architecture.md](docs/broadcast-architecture.md) | Broadcast data model, lifecycle, targeting, SSE delivery, scheduler, security |
| [docs/broadcast-testing.md](docs/broadcast-testing.md) | Broadcast test results and scenario coverage |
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

### Officer Broadcast Alerts (local)

The backend creates the alert tables (Alembic) and the **local test accounts** on start-up while `AGRISMART_ENV` is not `production`. To do it explicitly, or to provision a real officer:

```powershell
.venv\Scripts\python -m backend.broadcast.manage migrate            # apply database migrations
.venv\Scripts\python -m backend.broadcast.manage seed-demo          # test officer, Farmers A–E and the community demo (development only)
.venv\Scripts\python -m backend.broadcast.manage list-users
.venv\Scripts\python -m backend.broadcast.manage create-officer --email you@example.org --name "Name" --designation "AEO" --state "Andhra Pradesh" --districts "Srikakulam,Kakinada"
.venv\Scripts\python -m backend.broadcast.manage verify-officer --email you@example.org
```

`create-officer` prompts for the password (or reads `AGRISMART_NEW_PASSWORD`); it is never stored in plain text.

Demo: on the sign-in page open **Local test accounts (development only)** → *Test Officer (Srikakulam & Kakinada)* → **Broadcast Alerts**, create an alert for district *Srikakulam* + crop *Rice (Paddy)* and publish. In a second browser (or private window) sign in as *Test Farmer A*: the bell updates without refreshing. Farmers B and C receive nothing. Details: [docs/broadcast-alerts.md](docs/broadcast-alerts.md).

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

For the e2e suite, start the backend with `$env:RATE_LIMIT_PER_MINUTE="2000"; $env:LOGIN_RATE_LIMIT_PER_MINUTE="500"` (several browser contexts share one IP).

Last run (2026-12-21): **107 pytest, 37 Vitest and 19 Playwright tests passed (5 device-specific skips), 0 failed.** See [docs/broadcast-testing.md](docs/broadcast-testing.md).

## Environment variables

See [.env.example](.env.example).

- **Backend:** `CORS_ORIGINS`, `DATABASE_URL` (SQLite default; PostgreSQL via `postgresql+psycopg://…`), `MODEL_DIR`, `CACHE_DIR`, `WEATHER_TIMEOUT_SECONDS`, `CLIMATE_TIMEOUT_SECONDS`, `CLIMATE_YEARS`, `RATE_LIMIT_PER_MINUTE`, `LOG_LEVEL`.
- **Broadcast alerts:** `AGRISMART_ENV` (`production` disables demo login/seeding), `SESSION_TTL_HOURS`, `SESSION_COOKIE_SECURE`, `SESSION_COOKIE_SAMESITE`, `DEMO_LOGIN_ENABLED`, `DEMO_SEED_ON_STARTUP`, `DEMO_ACCOUNT_PASSWORD`, `AUTO_MIGRATE`, `ALERT_SCHEDULER_INTERVAL_SECONDS`, `SSE_HEARTBEAT_SECONDS`, `LOGIN_RATE_LIMIT_PER_MINUTE`, `UPLOAD_DIR`.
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
- Crop history still uses a per-device token (it predates the server-side login added for broadcast alerts).
- Broadcast alerts are in-app only (no SMS/WhatsApp/e-mail/push); live updates are single-process (polling covers multi-worker setups). See [docs/broadcast-alerts.md](docs/broadcast-alerts.md).
- Other modules (weather ticker in the header, IoT, disease scanner, the officer portal's Regional Overview table and farmer directory) still contain simulated data and were out of scope.
