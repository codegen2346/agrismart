# Broadcast Alerts — Testing

Last run: 2026-12-21 on Windows 11, Python 3.14, Node 24, SQLite.

| Suite | Command | Result |
|---|---|---|
| Backend (all) | `.venv\Scripts\python -m pytest backend\tests` | **107 passed** (52 broadcast + 55 existing) |
| Frontend unit / component | `npm test` | **37 passed** (14 broadcast + 23 existing) |
| End-to-end | `npm run test:e2e` (backend running on :8000) | **19 passed, 5 skipped** (the skips are project-specific: desktop-only or mobile-only tests) |
| Production build | `npm run build` | succeeds |

PostgreSQL was **not** exercised; every test above ran on SQLite.

## Running

```powershell
# Backend tests: fresh temporary SQLite database, fake weather provider, scheduler disabled (tick called directly)
.venv\Scripts\python -m pytest backend\tests\test_broadcast.py -v

# Frontend tests
npm test

# End-to-end: start the backend with generous rate limits first (several browsers share one IP)
$env:RATE_LIMIT_PER_MINUTE = "2000"; $env:LOGIN_RATE_LIMIT_PER_MINUTE = "500"
.venv\Scripts\python -m uvicorn backend.main:app --port 8000
# in another terminal
npm run test:e2e
```

The e2e tests use the seeded **test** accounts and create alerts marked TEST. The multi-context test revokes its alert at the end. Re-runs are safe because every run uses unique text.

## Scenario coverage (spec scenarios 1–28)

| # | Scenario | Where |
|---|---|---|
| 1 | Officer creates an alert | `test_1_2_create_and_draft`, e2e |
| 2 | Draft saved, nobody notified | `test_1_2_create_and_draft` |
| 3–5 | Targeting by crop + district, preview count, publish | `test_3_4_5_8_publish_combined_crop_and_district`, e2e |
| 6 | Crop-only targeting | `test_6_crop_only_targeting` |
| 7 | District-only targeting | `test_7_district_only_targeting` |
| 8 | Non-targeted farmers receive nothing | backend test above; e2e (Farmers B and C unchanged) |
| 9 | Farmer cannot publish | `test_9_farmer_cannot_publish` |
| 10 | Farmer cannot see analytics | `test_10_farmer_cannot_access_analytics` |
| 11 | Officer cannot target outside the jurisdiction | `test_11_officer_cannot_target_other_jurisdiction` |
| 12 | Duplicate clicks publish once | `test_12_duplicate_clicks` |
| 13 | Expired alerts leave the active feed | `test_13_expired_alerts_disappear`, `test_expiry_is_enforced_at_query_time` |
| 14 | Revoked alerts disappear, with a notice | `test_14_revoked_alerts_disappear_with_notice`, e2e (live) |
| 15 | Scheduled publication | `test_15_scheduled_publication`, `test_cancel_scheduled` |
| 16–18 | Read and acknowledge persist; duplicate acknowledgement is safe | `test_16_17_18_read_ack_persist_and_duplicate_ack`, e2e |
| 19 | Analytics match database rows | `test_19_analytics_match_database`, e2e funnel |
| 20 | Missed alerts available after reconnect | `test_20_missed_alerts_available_after_reconnect`; Vitest "resyncs on reconnect" |
| 21 | No cross-farmer data leaks | `test_21_data_isolation_between_farmers`, `test_hub_delivers_only_to_targeted_users` |
| 22 | Language versions and fallback | `test_22_language_versions`; Vitest Telugu tests |
| 23 | Voice unsupported, no autoplay | Vitest "explains when voice playback is unsupported" |
| 24 | Feedback reaches the officer | `test_24_feedback_reaches_officer`, e2e (assistance request shown with the farmer's name) |
| 25 | Live delivery without refresh | e2e: Farmer A's bell updates while the page stays open |
| 26 | Logout clears notifications | e2e "logout clears…" (`/api/auth/me` returns 401); Vitest "closes the stream…" |
| 27 | Mobile at 360 px | e2e "fit 360px without horizontal scrolling" (farmer inbox, officer form, analytics) |
| 28 | Restart preserves published and scheduled alerts | `test_28_restart_preserves_published_and_scheduled` |

Additional backend tests cover:

- password login, hashing and registration that cannot create officers;
- unverified officers;
- CSRF header enforcement;
- demo login disabled in production;
- validation errors, zero-recipient blocking and unconfirmed locations;
- village and all-jurisdiction targeting;
- corrections (same recipients, superseded original), extend and duplicate;
- dismiss rules, read-all, filters and search;
- weather-assisted drafts (review required, weather unavailable);
- attachments (type and size checks, access control);
- the SSE stream requiring a farmer session;
- migrations creating every table.

## Not tested / manual checks still needed

- PostgreSQL (`DATABASE_URL=postgresql+psycopg://…`) and running `alembic upgrade head` against it.
- Several backend workers (SSE is single-process; see the limitations).
- Real mobile devices and screen readers. Only Playwright's 360 px viewport and accessible-name queries were used.
- Telugu speech on real devices.
- A deployed environment. Nothing is deployed.
