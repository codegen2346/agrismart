# Officer Broadcast Alerts

Agricultural Extension Officers publish advisories and warnings that reach the in-app inbox of the farmers they target. The feature replaces the simulated broadcast in the officer portal. That simulation consisted of a spoken message, an "Emergency SMS & Audio Advisory Broadcasted!" badge and a browser `alert()`, and nothing was stored or sent.

> **Delivery channel: AgriSmart in-app only.** No SMS, WhatsApp, e-mail or push notification is sent. None of these services is integrated, and the UI never claims otherwise.

## Who can do what

| Role | How the account is created | Can |
|---|---|---|
| Farmer | Self-registration (`/api/auth/register`, always `farmer`) | Confirm their farm location, then read, acknowledge, dismiss (where allowed), listen to and respond to alerts addressed to them |
| Officer | **Only** through the CLI: `python -m backend.broadcast.manage create-officer` | Create, preview, publish, schedule, cancel, revoke, correct, extend, duplicate and analyse alerts **inside their jurisdiction** |
| Unverified officer | CLI, `verification_status = pending` | Prepare drafts; publishing and scheduling are refused until `verify-officer` is run |

The role is read from the database on every request. Changing frontend state, such as `role: 'admin'` in React, grants nothing, because every officer endpoint checks the server session.

## Officer workflow (Officer Portal)

The portal has four sections: **Overview**, **New alert**, **Alerts** (filter chips: Live, Scheduled, Drafts, All sent) and **Responses**. Officers see plain statuses: Live (published), Ended (expired), Withdrawn (revoked) and Replaced by correction (superseded).

**One-tap creation.** Two buttons create a real alert record (a server-side draft) in one tap and open its confirmation screen with the real recipient count:

- **Broadcast alert** on an Overview surveillance row. The rows are sample data, so the alert is marked TEST and placed in the officer's own districts; the alert goes to the district and crop the row shows.
- **Create test alert for Farmer A** (demo officer accounts only).

Publishing still needs one confirm tap (**Publish to N farmers**), and it is blocked when N is 0.

1. **New alert: four steps.** The steps are Message → Who gets it → When → Review & publish. "Who gets it" shows a live sentence and count, for example "Rice (Paddy) farmers in Srikakulam · 1 farmer will receive this alert". Rarely used fields sit under "More options". "Preview as farmer" toggles the farmer view.
   - Fields: title, category, severity, description, recommended action, and optional Telugu and other-language versions (officer-entered; there is no automatic translation).
   - Targeting: all farmers in the jurisdiction, or a filter on state, district, village, agricultural region, crop and season.
   - Also: source name and URL, publish now or schedule, expiry, "requires acknowledgement", a TEST flag, and an optional PNG, JPEG or PDF attachment of at most 2 MB.
   - A **live farmer preview** shows the alert exactly as farmers will see it.
2. **Review.** The server computes the current eligible farmers. The confirmation panel shows:
   - the exact content, area, crops and severity;
   - the eligible count with a per-district breakdown;
   - the publication and expiry times in IST;
   - the channel ("AgriSmart in-app inbox").

   Warnings are shown for zero recipients, farmers with unconfirmed locations and missing translations. **Publishing is blocked when there are zero recipients.**
3. **Publish or schedule.**
   - Publishing creates one inbox (recipient) row per eligible farmer, storing a snapshot of district and crops. The request carries a `client_request_id` and publication is a conditional update, so a double-click never sends twice.
   - Scheduled alerts are published by the server-side scheduler. Recipients are calculated at publication time.
4. **Manage.** On the Alerts page each card offers:
   - **Withdraw** (revoke, with a reason): the alert leaves farmers' active feeds, and farmers see a withdrawal notice for 7 days.
   - **Correct**: publishes a new version to the same recipients and marks the original as superseded. Published text is never edited in place.
   - **Cancel** a scheduled alert.
   - The **More** menu has **Extend validity** (audited), **Responses & analytics**, **Duplicate as draft** and **History** (the audit trail).
5. **Analytics.** Explained under "Analytics definitions" below.
6. **Farmer responses.** Assistance requests, "affected" reports and observations appear in a follow-up queue that can be marked resolved. Observations are labelled **unverified** until the officer marks them verified or not confirmed. No outbreak is ever declared automatically.

### Weather-assisted drafts

"Draft from weather forecast" geocodes a place inside the jurisdiction and reads the Open-Meteo 7-day forecast. It creates a **draft** only when a documented threshold is met:

- ≥ 64.5 mm of rain in a day (IMD's "heavy rain" threshold);
- ≥ 80 % rain probability together with ≥ 15 mm;
- a maximum temperature of ≥ 40 °C;
- wind of ≥ 40 km/h.

The draft carries:

- the actual forecast values, the source, location and fetch time;
- the label "Forecast-based — not an official IMD warning";
- suggested actions marked "review before publishing".

Rules for these drafts:

- They are server-created, so the forecast basis cannot be forged by the client.
- They cannot be scheduled.
- They can only be published after the officer ticks "I have reviewed this forecast-based draft…".
- If the forecast cannot be fetched, the UI reports *weather unavailable* and invents no values.

## Farmer experience

- **First visit.** The farmer confirms their registered farm location: state, district, village, region, season, crops and language. Only confirmed locations are targeted. Device GPS is never used for targeting and never replaces the registered location.
- **Bell.** A header bell shows the unread count. Its dropdown lists the 5 most recent alerts and the connection state (Live, Checking periodically, or Offline).
- **New alerts** arrive **without refreshing** and trigger a small, non-blocking "New alert" notice.
- **Critical banner.** Unacknowledged critical alerts show a non-modal banner at the top. It disappears once the farmer acknowledges. No audio plays automatically.
- **Inbox ("Officer Alerts" tab).**
  - Live alerts are listed first. The Active / All switch stays visible; unread/read, category, search and "mark all read" are behind a **Filter** button. Withdrawal notices follow the live alerts, newest two shown and older ones folded away.
  - Each card is short: severity and category tags, title, message, "What to do", and one line "From <officer> · valid until <IST time>".
  - It has one main button, **Got it** (acknowledge, which also marks the alert read), plus a speaker button (listen/stop, never automatic) and **Details**.
  - **Details** holds the issuing officer and designation, target area, crops, published and expiry times, source, read status, language switch, source link, attachment, dismiss and the response form. Opening Details, or opening an alert from the bell, marks it read.
  - Dismissing is not allowed for critical alerts or for alerts that require acknowledgement and are still unacknowledged.
- **One farm location.** For a signed-in farmer with a confirmed farm, the dashboard, header and weather use the same registered location as alert targeting (the district is geocoded via Open-Meteo for weather). Choosing another region on the dashboard only changes what the dashboard shows; it never changes alert targeting.
- **Language.** The farmer sees the version in their preferred language when the officer wrote one. Otherwise they see English, with a note saying so. A switch allows comparing versions.
- **Responses** (under Details): *I understand*, *I need help*, *My farm is affected*, *Report what I see*. "Alert received" is covered by **Got it**.
  - *I need help* reveals the farmer's name to the officer, and the farmer is told so before sending.
  - Observations are explicitly marked as unverified.
- **Offline guests.** The offline mode, used when the backend is unreachable, shows a message instead of alerts.

## Times and expiry

Times are stored in UTC and displayed in IST (Asia/Kolkata). Officer input fields are IST and are sent with an explicit `+05:30` offset. Expiry is enforced in two places: when alerts are queried, and by the scheduler, which marks alerts expired and notifies connected farmers.

## Analytics definitions

| Metric | Meaning | What it does **not** mean |
|---|---|---|
| Published inbox records | Recipient rows created at publication | Not that a device received anything |
| Delivered to app | The farmer's AgriSmart app fetched the alert and posted a delivery receipt | Not SMS, push or other delivery |
| Viewed | The farmer marked it read or opened its details | — |
| Acknowledged | The farmer pressed "Got it" (acknowledge; this also marks the alert read) | — |
| Unread | Inbox records not yet viewed | — |

All numbers are computed from database rows when requested. None are estimated or randomised.

## Demo / test accounts (development only)

These accounts are created automatically when `AGRISMART_ENV` is not `production`, or manually with `python -m backend.broadcast.manage seed-demo`. They are signed in without a password from the "Local test accounts (development only)" list on the sign-in page. **Demo login is disabled when `AGRISMART_ENV=production`.**

| Account | Profile |
|---|---|
| `officer.test@agrismart.local` | Verified officer, Andhra Pradesh: Srikakulam and Kakinada |
| `officer.warangal.test@agrismart.local` | Verified officer, Telangana: Warangal (used for jurisdiction tests) |
| `farmer.a.test@agrismart.local` | Farmer A: Srikakulam (Amadalavalasa), rice, Telugu |
| `farmer.b.test@agrismart.local` | Farmer B: Srikakulam (Palasa), cotton, English |
| `farmer.c.test@agrismart.local` | Farmer C: Kakinada (Peddapuram), rice, English |
| `farmer.d.test@agrismart.local` | Farmer D: Visakhapatnam (Bheemunipatnam), rice, English. Outside the test officer's districts, so it never receives that officer's alerts (control account) |
| `farmer.e.test@agrismart.local` | Farmer E: Srikakulam (Narasannapeta), rice, Telugu. Created with the community disease demo (`COMMUNITY_DEMO_ENABLED`) and receives its advisory. Note: Srikakulam + rice alerts now reach Farmers A **and** E |

The test officer's alerts default to **TEST MESSAGE**. The demo farms are not real farms, and no real users are contacted.

**Demo script.** Sign in as the officer and create an alert for district Srikakulam with crop Rice. The preview shows **1** eligible farmer (Farmer A). Publish it. In another browser, Farmer A's bell updates live. Farmers B, C and D receive nothing. Farmer D grows rice too, but Visakhapatnam is outside the officer's jurisdiction, so even "All farmers in my area" alerts never reach Farmer D.

## Known limitations

- **Single-process SSE.** Live delivery uses an in-process event hub. With several backend workers or instances, a farmer connected to a different worker receives the update only on the next poll (≤ 60 s) or when the tab regains focus. Use one worker, or add Redis or PostgreSQL `LISTEN/NOTIFY`, before scaling out.
- **Scheduling precision.** Scheduled publication runs on a polling scheduler (default every 15 s). On free hosting plans that sleep, scheduled alerts publish when the service wakes.
- **Translations.**
  - Other-language versions are entered by the officer and are not machine-translated or verified.
  - The Telugu UI strings need native-speaker review.
- **Voice playback** depends on the browser's speech voices. A Telugu voice is often missing, and the UI says so when it is.
- **External channels.** No SMS, WhatsApp, e-mail or push integration exists.
- **Attachments** are stored on the local disk (`UPLOAD_DIR`). Hosts with ephemeral disks lose them on redeploy, so use object storage for production.
- **Simulated areas.** The officer portal's "Regional Overview" (sample outbreak table and farmer directory) and the header weather ticker still show simulated data, labelled as sample data. They were outside this feature's scope.
- **Verified so far.** PostgreSQL was not exercised in tests (SQLite only). The migrations are written portably (Alembic and SQLAlchemy types).

## Community disease early warning

Farmers can share a crop-disease observation, with consent, from Disease Detection. Observations are grouped by district, crop and suspected disease. When the configured number of **distinct** farmers report the same thing, a potential incident is raised for officer review. The officer verifies it and prepares an advisory with this broadcast system.

The demo uses a labelled fixture sample and a demonstration threshold. See [DEMO_GUIDE.md](../DEMO_GUIDE.md) for the jury walkthrough, the reset, and settings (`COMMUNITY_DEMO_ENABLED`, `COMMUNITY_DEMO_THRESHOLD`, `COMMUNITY_WINDOW_DAYS`).
