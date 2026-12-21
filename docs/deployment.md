# Deployment Guide (prepared, **not deployed**)

Nothing has been deployed. The steps below are prepared configuration for free or low-cost tiers. No paid resources were created.

## Backend: Render (free web service)

`render.yaml` in the repo root defines the service:
- Build: `pip install -r backend/requirements.txt`
- Start: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
- Health check: `/api/health`

Environment variables to set in the Render dashboard:

| Variable | Example |
|---|---|
| `CORS_ORIGINS` | `https://agrismart.vercel.app` (your exact frontend origin; no wildcard) |
| `DATABASE_URL` | `postgresql+psycopg://USER:PASSWORD@HOST/DB?sslmode=require` (Neon), **or** leave unset to use SQLite, which on Render's free tier is lost on each restart |
| `RATE_LIMIT_PER_MINUTE` | `60` |
| `LOG_LEVEL` | `INFO` |

- **Model artefacts:** `ml/models/*.joblib` and `model_metadata.json` are committed and loaded from `MODEL_DIR` (default `ml/models`). The server refuses any artefact whose SHA-256 doesn't match the metadata. To ship a new model, run `ml/train.py` and commit all three files together.
- **Free-tier note:** Render's free tier sleeps when idle. The first request after a sleep takes around 30–60 s, and the first climate lookup for a new location takes about 20 s (10-year ERA5 download, then cached on disk). The disk cache is ephemeral on the free tier.

Railway works the same way: same start command, same variables.

## Database: Neon PostgreSQL (free tier)

1. Create a project and copy the connection string.
2. Uncomment `psycopg[binary]` in `backend/requirements.txt`.
3. Set `DATABASE_URL` using the `postgresql+psycopg://` prefix.
4. There are no migrations to run: the `recommendations` table is created on startup (`metadata.create_all`). For later schema changes, introduce Alembic.

## Frontend: Vercel

- Framework preset: **Vite**. Build `npm run build`; output `dist`.
- Environment variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`. It is baked in at build time, so redeploy after changing it.
- tesseract.js downloads its worker and English language data from the jsDelivr CDN at first use. Allow this in any Content Security Policy.

## Troubleshooting

| Symptom | Check |
|---|---|
| UI shows "Recommendation server is not reachable" | `VITE_API_BASE_URL` value; backend `/api/health`; CORS (browser console shows a CORS error if the origin isn't in `CORS_ORIGINS`) |
| `model_loaded: false` in health | `model_error` text: missing artefact, or "checksum mismatch" (artefact modified or partially committed; Git LFS pointers will also fail) |
| Climate always "unavailable" | Outbound HTTPS to `archive-api.open-meteo.com` blocked; `CLIMATE_TIMEOUT_SECONDS` too low |
| 429 responses | Raise `RATE_LIMIT_PER_MINUTE`. The in-memory limiter is per process; use a shared store if you run several instances. |
| History disappears | SQLite on an ephemeral disk; use Neon |
| `scikit-learn` version warning when loading the model | Pin `scikit-learn==1.10.0` (as in requirements) or retrain |
