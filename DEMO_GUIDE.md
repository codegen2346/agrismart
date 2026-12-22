# Jury demo: community disease early warning

> **"One farmer's scan, an entire community's early warning."**  — AgriSmart by Team CipherX

This is a **controlled demonstration scenario with clearly labelled test data**:

- The leaf image is a bundled **illustration** (`public/demo/rice-blast-demo-sample.svg`).
- Its result is a **predefined demonstration fixture**: not an AI diagnosis, and no confidence score.
- The threshold of **5 independent farmer reports** demonstrates the software workflow. It is **not scientifically validated**.
- Nothing is sent by SMS, WhatsApp, e-mail or push. Advisories reach only the AgriSmart in-app inbox of local test accounts.

What genuinely happens:

- Farmer A's submission is stored in the database.
- The backend counts distinct reporting farmers and creates the potential incident (once).
- The officer dashboard picks this up by polling real backend state.
- The officer verifies the incident and publishes through the existing broadcast system.
- Farmer E receives the advisory live, and acknowledgements and assistance requests are counted from the database.

## 1. Start the app (Windows PowerShell)

The first time only:

```powershell
cd C:\Users\ippil\agrismart
npm install
py -m venv .venv
.venv\Scripts\python -m pip install -r backend\requirements.txt
```

Every time, use two PowerShell windows.

**Window 1: backend** (applies migrations; creates test accounts and the 4 demo observations):

```powershell
cd C:\Users\ippil\agrismart
.venv\Scripts\python -m uvicorn backend.main:app --port 8000
```

**Window 2: frontend:**

```powershell
cd C:\Users\ippil\agrismart
npm run dev
```

Open <http://localhost:5173>.

No internet connection is needed for the demo itself: no paid APIs, external AI, SMS or weather calls. Only the dashboard's weather card needs the internet.

## 2. Sign in (three separate browser sessions)

On the sign-in page, open **"Local test accounts (development only)"** and click the account. No password is needed; this works only outside production.

| Window | Account | Role in the demo |
|---|---|---|
| Chrome | **Test Officer (Srikakulam & Kakinada)** | Reviews the incident and broadcasts the advisory |
| Chrome Incognito | **Test Farmer A**: Srikakulam, rice | Scans the leaf and submits the 5th report |
| Edge | **Test Farmer E**: Srikakulam (Narasannapeta), rice, Telugu | Receives the advisory |
| *(optional)* Edge InPrivate | **Test Farmer B**: Srikakulam, **cotton** | Crop filtering: receives nothing |
| *(optional)* | **Test Farmer C**: **Kakinada**, rice | District filtering: receives nothing |
| *(optional)* | **Test Farmer D**: **Visakhapatnam**, rice | Jurisdiction filtering: receives nothing |

The four earlier observations belong to fictional, inactive accounts ("Demo Reporter 1–4"). They cannot sign in and never receive alerts.

## 3. Before the jury: reset

In the officer window, go to **Overview → Community Disease Surveillance → Reset Demo Scenario → Confirm reset**.

Expected:

- Rice Blast (suspected), Paddy, Srikakulam: **4/5**, yellow **Monitoring**, and a progress bar with 4 of 5 segments.
- No incident.

## 4. The two-minute workflow

| # | Who | Click | Expected result |
|---|---|---|---|
| 1 | Officer | (Overview is open) | **4/5 · Monitoring**. Summary cards: 4 reports, 0 incidents. |
| 2 | Farmer A | Sidebar **Disease Detection** | The **Community disease reporting · Demonstration mode** card is at the top. |
| 3 | Farmer A | Select **Rice Blast — Demo Sample** (the only sample tile) → **Analyze Disease** | Suspected disease: **Rice Blast (suspected)**; crop **Paddy**; district **Srikakulam, Andhra Pradesh**. Labelled *"Demonstration fixture · not an AI diagnosis"*, with no confidence score. |
| 4 | Farmer A | Tick *"I agree to share this crop observation with the agricultural officer for regional monitoring."* → **Submit Community Report** | *"Community report submitted successfully. Your observation has been recorded for officer review."* |
| 5 | Officer | (wait ≈ 3 s, no refresh) | The bar animates to **5/5** and turns orange: **Officer Review Required**. Banner: *New potential incident for officer review*. A **1** badge appears on *Overview* in the sidebar. The **POTENTIAL DISEASE OUTBREAK · DEMONSTRATION SCENARIO** card shows *Awaiting Officer Verification* and a 5-step timeline. |
| 6 | Officer | **View Reports** (optionally **Review Evidence**) | 5 rows with anonymised reporters (e.g. "Reporter 333FBB"), crop, district, disease, time, sample image and *Pending review*. No names are shown. |
| 7 | Officer | **Verify Demo Incident** | The status turns red: **Verified Demo Incident**. **Prepare Broadcast** becomes available. |
| 8 | Officer | **Prepare Broadcast** | The confirm screen of the existing alert system opens, prefilled: *Paddy Disease Advisory — Test*, Crop disease, Warning, Srikakulam + Paddy, valid 24 h, acknowledgement required, TEST. It shows **2 farmers** (A and E). Use **Back** or **Preview as farmer** to edit or preview. |
| 9 | Officer | **Publish to 2 farmers** | Returns to Overview. The incident shows **Advisory Published** with live analytics: 2 eligible farmers, read, acknowledgements and assistance requests. |
| 10 | Farmer E | (no refresh) | The bell count goes up by 1 and a *"New alert"* toast appears. Farmers B, C and D get nothing (crop, district and jurisdiction filtering). |
| 11 | Farmer E | Bell → **Open alert inbox** → **Got it** (సరే, అర్థమైంది in Telugu); the speaker icon reads it aloud | Officer analytics: **Acknowledgements 1** within a few seconds. |
| 12 | Farmer E | **Details** → **I need help** → type a note → **Send** | Officer analytics: **Assistance requests 1**. The officer's **Responses** page lists the request from *Test Farmer E*. |
| 13 | Officer | **Reset Demo Scenario → Confirm reset** | Back to **4/5 · Monitoring**. The test advisory disappears from Farmer E's inbox. The demo can run again. |

Notes:

- **Refreshing does not lose progress.** Everything is stored in the database.
- **A second report from Farmer A is refused** ("You have already reported this observation…"). One account counts once.
- The officer can also **Request Further Review**, **Dismiss Incident**, or (after publishing) **Mark resolved**.

## 5. What the reset does

**Reset Demo Scenario** works only for the test officer account and only when `AGRISMART_ENV` is not `production`. It needs a confirm click.

It removes:

- demo community reports and demo incidents;
- test advisories prepared from them, identified by the TEST flag plus the source *"Community disease surveillance (demo)"*, together with their inbox rows, acknowledgements and feedback.

It then restores the four initial observations. Users, real data and every other alert are untouched.

## 6. Settings

| Variable | Default | Meaning |
|---|---|---|
| `COMMUNITY_DEMO_ENABLED` | `true` | Seeds the scenario and enables the demo sample and the reset. It is always off when `AGRISMART_ENV=production`. |
| `COMMUNITY_DEMO_THRESHOLD` | `5` | Independent farmer reports needed to raise a potential incident |
| `COMMUNITY_WINDOW_DAYS` | `14` | Reports older than this are not counted |

## 7. Automated proof

```powershell
.venv\Scripts\python -m pytest backend\tests -q
npx playwright test tests\e2e\community.spec.js --workers=1
```

`tests/e2e/community.spec.js` runs the complete 19-step sequence **twice**, with a reset in between, in separate browser sessions. It leaves the demo at 4/5.
