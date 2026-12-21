# Broadcast Alerts — Architecture

## Components

```mermaid
flowchart LR
  subgraph Browser
    O[Officer portal<br/>BroadcastCenter] -->|fetch + cookie| API
    F[Farmer app<br/>AlertsProvider · Bell · Inbox] -->|fetch + cookie| API
    F -. EventSource /api/farmer/alerts/stream .-> SSE
  end
  subgraph FastAPI backend
    API[routes.py<br/>auth · officer · farmer · files] --> SVC[service.py<br/>lifecycle · targeting · analytics]
    SVC --> DB[(SQLAlchemy<br/>SQLite / PostgreSQL)]
    SVC -->|notify user ids| HUB[events.AlertHub]
    HUB --> SSE[SSE stream]
    SCHED[alert_scheduler task] -->|tick: publish due / expire| SVC
    WX[weather_draft.py] -->|Open-Meteo forecast| SVC
  end
```

| Module | Responsibility |
|---|---|
| `backend/broadcast/models.py` | Tables: `users`, `sessions`, `officer_profiles`, `farmer_profiles`, `broadcast_alerts`, `alert_translations`, `alert_recipients`, `alert_audit_log`, `alert_feedback` |
| `backend/migrations/` + `alembic.ini` | Alembic migrations. `env.py` only manages these tables, so the existing `recommendations` table is never touched |
| `backend/broadcast/security.py` | scrypt password hashing, random session tokens (only the SHA-256 hash is stored), cookie or Bearer auth, CSRF header check, role and verification dependencies |
| `backend/broadcast/targeting.py` | Filter validation, jurisdiction check, recipient resolution |
| `backend/broadcast/service.py` | Lifecycle transitions with audit rows, publication, scheduler `tick`, farmer feed, receipts, feedback, statistics, analytics |
| `backend/broadcast/events.py` | `AlertHub`: per-user asyncio queues, thread-safe `notify`, `close_session` on logout |
| `backend/broadcast/weather_draft.py` | Threshold rules that turn a real forecast into a reviewable draft |
| `backend/broadcast/manage.py` | CLI: `migrate`, `seed-demo`, `list-users`, `create-officer`, `verify-officer` |
| `src/context/AuthContext.jsx` | Server session restore (`/api/auth/me`), login, register, demo login, logout |
| `src/hooks/useFarmerAlerts.jsx` | Farmer sync: SSE, polling fallback, resync, receipts, toast de-duplication |
| `src/components/alerts/*` | Bell, inbox, alert card, critical banner, farm-location form |
| `src/components/broadcast/*` | Officer Broadcast Center, form (with `alertFormModel.js`), lists, analytics |

## Data model (main fields)

```mermaid
erDiagram
  users ||--o| officer_profiles : has
  users ||--o| farmer_profiles : has
  users ||--o{ sessions : has
  users ||--o{ broadcast_alerts : issues
  broadcast_alerts ||--o{ alert_translations : has
  broadcast_alerts ||--o{ alert_recipients : "inbox rows"
  broadcast_alerts ||--o{ alert_audit_log : history
  broadcast_alerts ||--o{ alert_feedback : responses
  broadcast_alerts ||--o| broadcast_alerts : supersedes
  officer_profiles { json jurisdiction "state + districts|null" string verification_status }
  farmer_profiles { string state string district string village string region_id json active_crops string season bool location_confirmed }
  broadcast_alerts { string status string severity json targeting_filters datetime scheduled_at datetime published_at datetime expires_at int version string client_request_id }
  alert_recipients { string district json crops datetime delivered_at datetime read_at datetime acknowledged_at datetime dismissed_at }
```

- **Unique constraints:**
  - `(alert_id, farmer_id)` on recipients, so a farmer never gets two inbox rows;
  - `(officer_id, client_request_id)` on alerts, so creation is idempotent;
  - `(alert_id, language)` on translations.
- **Timestamps** are stored timezone-aware in UTC.

## Lifecycle

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> published: publish (confirm, ≥1 recipient)
  draft --> scheduled: schedule (future time)
  scheduled --> published: scheduler tick
  scheduled --> cancelled: cancel / 0 recipients at tick
  published --> expired: expires_at passed
  published --> revoked: revoke (reason)
  published --> superseded: correct → new version published
  published --> published: extend (audited)
```

- **Audit trail.** Every transition writes an `alert_audit_log` row (actor, previous and new status, reason, details) in the same transaction.
- **Publication is idempotent.** It runs as `UPDATE … SET status='published' WHERE id=? AND status IN ('draft','scheduled')`, and only the caller whose update matched creates the recipient rows.

## Targeting

Eligible farmers are those who meet all four conditions:

1. Their role is farmer and their account is active.
2. `location_confirmed = true`.
3. They are inside the officer's jurisdiction: the same state, and a listed district when the jurisdiction lists districts.
4. They match **every** filter kind that is set (AND across kinds). Within a kind, any listed value matches (OR).

Matching details:

- Comparisons are case-insensitive on state, district and village.
- `region_ids` match the farm's registered agricultural region. A broad region never implies a district.
- A village filter requires a district.
- A filter outside the jurisdiction is refused with `403 OUT_OF_JURISDICTION` before anything is stored.

## Real-time delivery

```mermaid
sequenceDiagram
  participant Off as Officer
  participant API as FastAPI
  participant DB as Database
  participant Hub as AlertHub
  participant Farm as Farmer app
  Farm->>API: GET /api/farmer/alerts/stream (cookie)
  API-->>Farm: event: hello
  Farm->>API: GET /api/farmer/alerts (resync)
  Off->>API: POST /api/officer/alerts/{id}/publish
  API->>DB: status=published, recipient rows
  API->>Hub: notify(recipient user ids)
  Hub-->>Farm: event: alert {id}
  Farm->>API: GET /api/farmer/alerts + unread-count
  Farm->>API: POST /api/farmer/alerts/delivered [ids]
```

- **Events carry ids only.** The client always refetches from the database, which is the source of truth, so a duplicated or lost event cannot corrupt state.
- **Reconnects.** `EventSource` reconnects automatically. Every `hello` triggers a full resync, so alerts published while offline appear.
- **Fallback.** The client also polls every 60 s, and refreshes when the tab becomes visible or the network comes back.
- **Stream security.** The stream re-validates the session on every heartbeat (15 s) and closes on logout, using a hub sentinel. The `AlertsProvider` is keyed by user id, so logging out unmounts it and drops all of that farmer's data.

## Scheduler

`alert_scheduler` is an asyncio task started in the FastAPI lifespan. Every `ALERT_SCHEDULER_INTERVAL_SECONDS` it runs `service.tick(now)`:

- It publishes scheduled alerts whose time has come, cancelling them with an audit reason if they have zero recipients.
- It marks ended alerts expired.
- It notifies the affected farmers.

Because the state lives in the database, a restart loses nothing. The first tick after start-up catches up on anything that became due while the server was down.

## Security summary

| Control | Implementation |
|---|---|
| Passwords | scrypt (n=2¹⁴, r=8, p=1) with per-password salt; constant-time compare; dummy hash for unknown users |
| Sessions | 32-byte random token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` via env); only its SHA-256 hash is stored; 12 h TTL; logout deletes the row |
| CSRF | Cookie-authenticated non-GET requests must carry `X-AgriSmart-Client`, which a cross-site form cannot send |
| Roles | From the database; officers only via the CLI; publishing requires `verification_status = verified` |
| Jurisdiction | Checked on preview, create, update, publish and schedule |
| Data isolation | Farmer endpoints only read the caller's own recipient rows, so another farmer's alert returns 404; officers only see their own alerts |
| Rate limits | General API limit plus a stricter login limit |
| Uploads | PNG, JPEG or PDF verified by magic bytes, ≤ 2 MB, random file names, served only to the owner officer or recipients |
| Privacy | Officer feedback views show `F-xxxx` references; the farmer's name only for assistance requests (disclosed to the farmer); no farmer data in logs |
| Production | `AGRISMART_ENV=production` disables demo login and demo seeding |
