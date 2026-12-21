# Testing Report

Executed 2026-12-21 on Windows 11, Python 3.14.7, Node 24.18.0, Chromium (Playwright 1.66).

| Suite | Command | Result |
|---|---|---|
| Backend (pytest) | `.venv\Scripts\python -m pytest backend/tests` | **55 passed, 0 failed** |
| Frontend unit + component (Vitest, jsdom) | `npm test` | **23 passed, 0 failed** |
| End-to-end (Playwright, desktop + 360×780 mobile) | `npm run test:e2e` (backend running) | **16 passed, 0 failed, 2 skipped** (single-project tests by design) |
| Production build | `npm run build` | Succeeds (Vite warns that the main chunk is over 500 kB; pre-existing app + Chart.js) |
| Lint (new files) | `npx oxlint src/components/CropRecommendation.jsx src/components/crop src/services src/utils/crop*.js src/utils/soilCardParser.js` | 0 warnings. Pre-existing modules still have unused-import warnings and were left untouched. |

The backend tests use a fake HTTP transport for Open-Meteo, so they run offline and deterministically. The e2e tests run against the real backend with the real model; climate is entered manually for determinism. The Soil Health Card e2e test downloads tesseract.js language data from its CDN.

## Scenario coverage (brief §18)

| # | Scenario | Test(s) |
|---|---|---|
| 1 | Complete valid soil details | `test_advanced_complete_inputs`; e2e *advanced mode…* |
| 2 | No NPK | `test_basic_mode_without_npk`, `test_basic_mode_rejects_npk`; e2e *basic mode…* |
| 3 | No internet | `test_weather_failure_without_cache`, `test_manual_climate_used_offline` |
| 4 | Limited water | `test_limited_water_marks_water_as_limiting` |
| 5 | No irrigation | `test_no_irrigation_low_water_excludes_thirsty_crops` |
| 6 | Invalid pH | `test_invalid_ph`; Vitest validation; e2e *client-side validation…* |
| 7 | Negative nutrients | `test_negative_nutrients`; Vitest; e2e |
| 8 | Impossible humidity | `test_impossible_humidity`; Vitest |
| 9 | Unsupported soil type | `test_unsupported_soil_type`, `test_unknown_fields_rejected` |
| 10 | Unsupported region | `test_unsupported_region_state`, `test_unsupported_region_coordinates` |
| 11 | Unsupported crop | `test_unsupported_crop` |
| 12 | Missing rainfall | `test_missing_rainfall_uses_fallback_model` |
| 13 | Weather API failure | `test_weather_failure_without_cache`, `test_weather_failure_uses_labelled_stale_cache` |
| 14 | Slow API | `test_slow_weather_endpoint_times_out` (504) |
| 15 | Missing model | `test_missing_model_degrades_to_rules` |
| 16 | Corrupted model | `test_corrupted_model_is_not_loaded` (SHA-256 mismatch) |
| 17 | Missing dataset | `test_missing_dataset_error` |
| 18 | Conflicting units | `test_kg_per_ha_units_skip_ml`, `test_unconfirmed_soil_card_rejected` |
| 19 | Unreadable soil card | Vitest `reports an unreadable card`; e2e OCR test (synthetic image) |
| 20 | Crop unsuitable for season | `test_season_mismatch_is_mandatory`, `test_ml_favourite_rejected_by_rules_is_reported` |
| 21 | No suitable crops | `test_no_suitable_crops` |
| 22 | Similar rankings | `test_similar_scores_flag` (asserts the flag whenever the top two are within 3 points) |
| 23 | Budget unavailable / not comparable | `test_budget_not_invented` |
| 24 | Market price unavailable | `test_economics_data_unavailable`, `test_economics_msp_opt_in_and_missing_msp` |
| 25 | Language switching | Vitest `renders results in Telugu`, translation tests; e2e *language switching…* |
| 26 | Mobile responsiveness | e2e *no horizontal page scroll at 360px*, full suite on the `mobile-360` project |
| 27 | History isolation | `test_history_isolation`, `test_history_requires_token_and_known_recommendation` |
| 28 | Repeated identical requests | `test_repeated_requests_identical` |
| 29 | Extreme values | `test_out_of_distribution_inputs` |
| 30 | Existing app regression | e2e *existing navigation still works*; production build |

Also covered: rate limiting, CORS allow-list, rotation rules, the elevation rule for coffee, the objective preference, economics formulas and unit conversions, the climate aggregation maths, the cache, and the metadata hash matching the artefacts.

## Not verified

- PostgreSQL. The code path is the same SQLAlchemy Core path, but it was only run on SQLite; no Postgres server was available.
- Speech **playback** on real devices, especially Android with Telugu voices. Only "unsupported" handling was tested in jsdom; Chromium has the API but audio wasn't checked.
- Speech **recognition**. It needs a microphone and was not automated.
- OCR on real photographed Soil Health Cards. Only a clean synthetic image was tested.
- Deployment to Vercel or Render; nothing was deployed.
