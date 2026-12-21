# API Documentation

Base URL (local): `http://localhost:8000`. Interactive OpenAPI docs: `http://localhost:8000/docs`.

All errors use one shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid input",
             "details": [{ "field": "soil.ph", "message": "Input should be less than or equal to 14" }] } }
```

| Status | Codes |
|---|---|
| 401 | `OWNER_TOKEN_REQUIRED` |
| 404 | `UNSUPPORTED_CROP`, `RECOMMENDATION_NOT_FOUND`, `NOT_FOUND` |
| 422 | `VALIDATION_ERROR`, `UNSUPPORTED_REGION`, `MODE_MISMATCH`, `DUPLICATE_CROPS` |
| 429 | `RATE_LIMITED` |
| 502 / 504 | `WEATHER_UNAVAILABLE` |

Rate limit: `RATE_LIMIT_PER_MINUTE` (default 60) per client IP on `/api/crop/*`, `/api/economics/*`, `/api/weather/*` and `/api/recommendations/*`.

## Health and model

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | `{status, model_loaded, model_error, model_version, rules_loaded}`. The app stays up if the model is missing or corrupted; ML is then disabled. |
| GET | `/api/model/info` | Algorithm, version, training date, dataset version, feature order, labels, units, training ranges, test metrics, limitations, ranking config |

## Crops

| Method | Path | Description |
|---|---|---|
| GET | `/api/crops` | All 30 crops with rule data, sources, `ml_supported` flag and MSP |
| GET | `/api/crops/{crop_id}` | One crop; 404 `UNSUPPORTED_CROP` if unknown |

## Recommendation

`POST /api/crop/recommend` (both modes) or `POST /api/crop/recommend/basic` (basic only).

```json
{
  "mode": "advanced",
  "location": { "state": "Andhra Pradesh", "district": "Srikakulam", "latitude": 18.3, "longitude": 83.9 },
  "farm_area": 3, "area_unit": "acre",
  "soil_type": "clay_loam", "season": "kharif",
  "irrigation": "partial", "irrigation_source": "borewell", "water_availability": "moderate",
  "budget_inr": 50000, "preferred_duration": "any", "objective": "lower_water", "previous_crop": "rice",
  "soil": { "nitrogen": 90, "phosphorus": 42, "potassium": 43, "ph": 6.5,
            "nutrient_unit": "dataset_scale", "source": "manual", "confirmed_by_farmer": true },
  "climate": null,
  "fetch_climate": true
}
```

| Field | Values / rules |
|---|---|
| `mode` | `basic` (no N/P/K allowed; optional `soil.ph`) · `advanced` (N, P, K, pH required) |
| `location.state` | Indian state or UT, otherwise `UNSUPPORTED_REGION`. Coordinates must be inside India. |
| `soil_type` | `alluvial, black, red, clay_loam, sandy_loam, clay, laterite` |
| `season` | `kharif` (Jun–Oct), `rabi` (Nov–Mar), `zaid` (Mar–May) |
| `irrigation` | `none, partial, full`; `water_availability`: `low, moderate, high` |
| `soil.nutrient_unit` | `dataset_scale` (ML used) or `kg_per_ha` (Soil Health Card; **ML not used**) |
| `soil.ph` | 0–14; other ranges: moisture 0–100 %, OC 0–15 %, EC 0–50 dS/m |
| `climate` | Optional manual values: `season_mean_temp_c`, `annual_mean_temp_c`, `season_mean_humidity_pct` (0–100), `annual_rainfall_mm`, `season_rainfall_mm` (≤ annual), `season_months`. If omitted and coordinates are given, the server fetches 10-year ERA5 normals. |
| unknown fields | Rejected (422) |

Response (abridged):

```json
{
  "recommendation_id": "…", "status": "ok | insufficient_suitability", "timestamp": "…",
  "mode": "advanced", "method": "hybrid_ml_rules | rules_only",
  "climate_used": { "season_mean_temp_c": 28.21, "season_rainfall_mm": 1193.1, "season_mean_monthly_rainfall_mm": 238.6,
                    "annual_rainfall_mm": 1451.5, "provider": "Open-Meteo Historical Weather API (ERA5 / ERA5-Land reanalysis)",
                    "period": "2016–2025", "cache_status": "live|cached|stale|manual", "elevation_m": 17 },
  "ml": { "status": "ok|out_of_distribution|unavailable|missing_inputs|unit_mismatch|not_used_basic_mode",
          "variant": "primary|fallback_no_rainfall", "ood_features": [], "features_used": {} },
  "recommendations": [{
      "crop_id": "rice", "rank": 1, "name": {"en": "Rice (Paddy)", "te": "వరి"}, "status": "suitable",
      "final_score": 82.6,
      "score": { "breakdown": { "ml": {"score": 69.0, "weight_effective": 0.4}, "climate": {...} },
                 "factors_used": [...], "factors_missing": ["economic"], "preference_adjustment": 0 },
      "ml_probability": 0.69, "ml_covered": true,
      "compatibility": { "season": {...}, "temperature": {...}, "rainfall": {...}, "soil": {...}, "water": {...}, "regional": {...} },
      "reasons": [{ "code": "ML_FEATURE_SUPPORTS", "kind": "positive", "text": "…", "params": {...} }],
      "risks": [], "notes": [], "ml_explanation": [...], "water_requirement": {...},
      "duration_days": [80, 180], "seasons": ["kharif","rabi"], "msp": {...},
      "economics": { "status": "data_unavailable" }, "certainty": { "level": "medium", "notes": [...] } }],
  "alternatives": [], "rule_only_alternatives": [], "ml_suggested_but_unsuitable": [], "unsuitable": [],
  "warnings": [{ "code": "BUDGET_NOT_COMPARED", "kind": "info", "text": "…" }],
  "certainty": "low|medium", "next_steps": [...], "ranking": { "weights": {...}, "validated": false },
  "model_version": "1.0.0", "data_sources": [...], "disclaimer": "…"
}
```

`final_score` is a 0–100 compatibility rating, **not a probability**. Certainty is never "high".

`POST /api/crop/compare` takes `{ "request": <RecommendRequest>, "crop_ids": ["rice", "blackgram"] }` (2–4 distinct crops) and returns full evaluations for exactly those crops, including unsuitable ones.

## Economics

`POST /api/economics/estimate`

```json
{ "crop_id": "rice", "farm_area": 3, "area_unit": "acre",
  "yield_per_area": {"low": 18, "expected": 22, "high": 26}, "yield_unit": "quintal", "yield_area_unit": "acre",
  "price_per_quintal": {"low": 2000, "expected": 2300, "high": 2500}, "use_msp_as_price": false,
  "cost_per_area": 30000, "cost_area_unit": "acre" }
```

The response gives `low` / `expected` / `high` scenarios with total yield, gross revenue (yield × price), total cost, net profit (gross − cost), ROI % (net / cost × 100) and break-even price (cost / yield).

If yield, price or cost is missing, the response has `scenarios: null` with a "Data unavailable" message. Nothing is estimated automatically. Unit conversions: 1 ha = 2.47105 acres; kg, quintal and tonne are converted to quintal.

## Weather

| Method | Path | Notes |
|---|---|---|
| GET | `/api/weather/geocode?q=` | India-only results (name, district, state, lat, lon, elevation) |
| GET | `/api/weather/climate?lat&lon&season` | 10 full years of ERA5 daily data → monthly normals + season summary; cached 30 days |
| GET | `/api/weather/forecast?lat&lon` (alias `/api/weather`) | Current conditions + 7-day forecast + simple threshold flags (heavy rain ≥ 64.5 mm/day, the IMD "heavy" category; ≥ 40 °C; wind ≥ 40 km/h). **Not official IMD warnings.** Cached 30 minutes. |

Every weather response includes `source`, `fetched_at`, `cache_status` (`live`, `cached` or `stale`) and `cached_at`.

## History

| Method | Path | Notes |
|---|---|---|
| POST | `/api/history/token` | Issues a device owner token |
| GET | `/api/recommendations/history` | Header `X-Owner-Token`; only that owner's items |
| POST | `/api/recommendations/history` | `{recommendation_id, selected_crop?}`; stores the server-side result (clients cannot submit results) |
| PATCH | `/api/recommendations/history/{id}` | `{selected_crop?, feedback?, rating 1–5?}` |
| DELETE | `/api/recommendations/history/{id}` | |

The `/api/soil-card/extract` endpoint from the brief was **not implemented**. OCR runs in the browser (tesseract.js), so no images are uploaded to the server.
