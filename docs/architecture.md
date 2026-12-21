# Architecture

## 1. Overall system

```mermaid
flowchart LR
  subgraph Browser["React + Vite (existing AgriSmart app)"]
    UI[CropRecommendation.jsx<br/>+ src/components/crop/*]
    OCR[tesseract.js / pdf.js<br/>Soil Health Card OCR]
    TTS[Web Speech API<br/>speech.js]
  end
  subgraph API["FastAPI backend (backend/)"]
    R[routes: crop, weather, history]
    REC[recommender.py<br/>orchestration]
    ML[prediction.py<br/>Layer 1 ML]
    RULES[crop_rules.py<br/>Layer 2 feasibility]
    RANK[ranking.py<br/>Layer 3 ranking]
    WX[weather.py<br/>cache + retries]
    ECON[economics.py]
    HIST[history.py]
  end
  DATA[(crop_rules.json<br/>FAO EcoCrop + NCERT + FAO water + MSP)]
  MODEL[(ml/models/*.joblib<br/>SHA-256 verified)]
  DB[(SQLite local /<br/>PostgreSQL prod)]
  OM[(Open-Meteo<br/>geocoding · ERA5 archive · forecast)]
  UI -- JSON/HTTPS --> R
  OCR --> UI
  UI --> TTS
  R --> REC --> ML & RULES & RANK
  R --> ECON & HIST & WX
  REC --> WX
  ML --- MODEL
  RULES --- DATA
  HIST --- DB
  WX --- OM
```

## 2. ML training pipeline

```mermaid
flowchart TD
  A[download_data.py<br/>Figshare CSV + MD5 check] --> B[preprocessing.py<br/>schema, bounds, duplicates,<br/>synthetic-generation test]
  B --> C[Stratified split 70/15/15]
  C --> D[GridSearchCV 5-fold on train<br/>LR · DT · RF · KNN · XGBoost]
  D --> E[Validation comparison<br/>macro-F1 → log-loss → size]
  E --> F[Calibration check<br/>kept only if log-loss improves]
  F --> G[Test set once<br/>metrics, per-crop, confusion]
  G --> H[Permutation importance ·<br/>noise robustness · OOD probes]
  H --> I[Export joblib + metadata<br/>SHA-256, feature ranges, labels]
  J[build_crop_rules.py<br/>FAO EcoCrop CSV + curated India data] --> K[backend/data/crop_rules.json]
```

## 3. Farmer recommendation workflow

```mermaid
flowchart TD
  S([Farmer opens Crop Recommendation]) --> M{Input mode}
  M -->|Basic| B1[Location, soil type, season,<br/>irrigation, water]
  M -->|Advanced| A1[+ measured N, P, K, pH]
  M -->|Soil Health Card| C1[Upload JPG/PNG/PDF → OCR]
  C1 --> C2[Farmer checks & corrects values<br/>uncertain ones highlighted]
  C2 -->|confirmed| A1
  B1 & A1 --> L[Location search / GPS]
  L --> W[10-year climate normals loaded<br/>source · period · cache status shown]
  W --> F[Find Suitable Crops]
  F --> V{Client + server validation}
  V -->|errors| F
  V -->|ok| R[Up to 3 ranked crops,<br/>reasons, risks, next steps]
  R --> X[Details · Compare · Listen ·<br/>Save · Download · Profit calculator]
```

## 4. Frontend–backend communication

```mermaid
sequenceDiagram
  participant U as Browser
  participant API as FastAPI
  participant OM as Open-Meteo
  U->>API: GET /api/health
  U->>API: GET /api/weather/geocode?q=Srikakulam
  API->>OM: geocoding (cached 7 d)
  U->>API: GET /api/weather/climate?lat&lon&season
  API->>OM: ERA5 archive, 10 years daily (cached 30 d)
  API-->>U: monthly normals + season summary (live/cached/stale)
  U->>API: POST /api/crop/recommend {mode, location, soil, ...}
  API->>API: climate from cache → ML → rules → ranking
  API-->>U: recommendation_id, ranked crops, reasons, warnings
  U->>API: POST /api/history/token (once per device)
  U->>API: POST /api/recommendations/history (X-Owner-Token)
```

## 5. Hybrid decision process

```mermaid
flowchart TD
  IN[Farm inputs + climate] --> ML{Advanced mode,<br/>units = dataset scale,<br/>inputs in training range?}
  ML -->|yes| P[Layer 1: RF probabilities<br/>for 22 crops]
  ML -->|no| NOML[ML not used<br/>reason disclosed]
  IN --> RU[Layer 2: rules for 30 crops<br/>season · temperature · rainfall ·<br/>soil pH/texture · water · elevation]
  RU --> MAND{Any mandatory<br/>constraint failed?}
  MAND -->|yes| UNS[Unsuitable — never recommended,<br/>even if ML probability is high]
  MAND -->|no| SC[Factor scores 0–1]
  P --> RK
  NOML --> RK
  SC --> RK[Layer 3: weighted mean over<br/>available factors + preferences]
  RK --> OUT{Feasible crops?}
  OUT -->|≥1| TOP[Top ≤3 · alternatives ·<br/>rule-only crops listed separately]
  OUT -->|0| INS[insufficient_suitability<br/>+ next steps]
```

## Module boundaries

| Layer | File | Responsibility |
|---|---|---|
| Schemas | `backend/schemas/crop.py` | Strict Pydantic models (extra fields rejected), Indian region check, mode requirements, Soil Health Card confirmation |
| ML | `backend/services/prediction.py` | Loads hash-verified artefacts once at startup, OOD guard, occlusion explanation |
| Rules | `backend/services/crop_rules.py` | Mandatory vs preference rules; reasons as `{code, kind, params, text}` |
| Ranking | `backend/services/ranking.py` | Configurable weights (`backend/data/ranking_config.json`), renormalised over available factors |
| Orchestration | `backend/services/recommender.py` | Climate resolution, pools (ML-covered vs rule-only), certainty, next steps, in-memory result cache for history |
| Weather | `backend/services/weather.py` | Open-Meteo client, JSON file cache, retries, stale fallback, forecast threshold flags |
| Economics | `backend/services/economics.py` | Unit conversion and scenario formulas; farmer inputs or opt-in MSP only |
| History | `backend/services/history.py` | SQLAlchemy Core table, owner-token isolation |

## History isolation

The existing login (`AuthContext.jsx`) is front-end only and accepts any credentials, so the server has no verified identity. Until real authentication exists:
- `POST /api/history/token` issues a random 256-bit token, which the browser keeps in `localStorage`.
- The server stores only `sha256(token)`, and **every** history query and update is filtered by it.
- A different token cannot list, update or delete another owner's records (covered by `test_history_isolation`).

This protects farmers from each other. It is **not** account security: anyone with access to the same browser can see that browser's history, and clearing storage loses access. For production, replace the owner token with authenticated user IDs (for example JWTs from a real auth provider) in `routes/history.py`.

The table also stores farm profile, soil test, environment snapshot, results, model version, date, selected crop and feedback.
