"""Community-driven disease early warning.

"One farmer's scan, an entire community's early warning."

* A farmer shares a crop-disease observation (with explicit consent). District, state and crop come from
  the farmer's confirmed server profile, never from the client.
* Observations are grouped by state + district + crop + suspected disease (+ demo flag). Each account counts
  once per group (database unique constraint), so one farmer can never inflate the number of
  **independent** reports.
* When the number of distinct reporting farmers in the window reaches the configured threshold, a
  *potential incident* is created for officer review — exactly once per group. Nothing is published to
  farmers automatically and no outbreak is declared: an officer verifies, then prepares a broadcast with the
  existing alert system and confirms it.

The only disease "result" offered today is a clearly labelled **demonstration fixture** for one bundled
sample image (Rice Blast — Demo Sample). It is not an AI diagnosis and carries no confidence score.
The threshold of 5 is a software-demonstration setting, not a scientifically validated value.
"""
from __future__ import annotations

import hashlib
import secrets
from datetime import timedelta

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session as DbSession

from .models import (OPEN_INCIDENT_STATUSES, AlertFeedback, AlertRecipient, BroadcastAlert, CommunityIncident,
                     CommunityReport, FarmerProfile, User, as_utc, utcnow)
from .security import error, get_db, hash_password, require_farmer, require_officer
from .service import iso
from .targeting import in_jurisdiction, norm

# ------------------------------------------------------------------ fixtures & demo data
# The bundled demonstration sample. Its "analysis" is a predefined, labelled fixture result.
DEMO_SAMPLES = {
    "rice_blast_demo": {
        "sample_id": "rice_blast_demo",
        "label": "Rice Blast — Demo Sample",
        "image_url": "/demo/rice-blast-demo-sample.svg",
        "crop": "rice",
        "suspected_disease": "rice_blast",
        "disease_label": "Rice Blast (suspected)",
        "result_note": ("Predefined demonstration result for this bundled sample image. It is not an AI diagnosis "
                        "and has no confidence score. A field visit by an agricultural officer is needed to confirm."),
        "symptoms": "Spindle- or diamond-shaped grey lesions with brown borders on the leaf blade.",
    },
}
CROP_LABELS = {"rice": "Paddy", "cotton": "Cotton"}
COMMUNITY_SOURCE = "Community disease surveillance (demo)"   # source_name of advisories prepared from incidents

DEMO_STATE, DEMO_DISTRICT = "Andhra Pradesh", "Srikakulam"
# Scenario roles use the existing local test accounts: Farmer A (Srikakulam, rice) scans the leaf;
# Farmer B (Srikakulam, cotton) shows crop filtering; Farmer C (Kakinada) district filtering; Farmer D
# (Visakhapatnam) jurisdiction filtering. Farmer E is added here to receive the community advisory.
TEST_FARMER_E = {"email": "farmer.e.test@agrismart.local", "name": "Test Farmer E", "village": "Narasannapeta",
                 "crops": ["rice"], "language": "te"}
# Fictional reporters behind the four pre-existing observations. Inactive: they cannot sign in and are never
# alert recipients (targeting only includes active accounts).
COMMUNITY_DEMO_REPORTERS = [
    {"email": f"demo.reporter.{i}@agrismart.local", "name": f"Demo Reporter {i} (fictional)", "village": v}
    for i, v in enumerate(["Amadalavalasa", "Palasa", "Tekkali", "Ponduru"], start=1)
]
SEEDED_REPORT_AGE_HOURS = [52, 30, 20, 6]   # deterministic timeline for the four existing observations


def group_key(state: str, district: str, crop: str, disease: str, is_demo: bool) -> str:
    return "|".join([norm(state) or "", norm(district) or "", crop, disease, "demo" if is_demo else "real"])


def anon_id(farmer_id: int, key: str) -> str:
    """Stable, non-reversible reporter label (no names, villages or contact data are shown)."""
    return "Reporter " + hashlib.sha256(f"{farmer_id}|{key}".encode()).hexdigest()[:6].upper()


# ------------------------------------------------------------------ core logic
def _window_start(settings):
    return utcnow() - timedelta(days=settings.community_window_days)


def distinct_reporters(db: DbSession, key: str, settings) -> int:
    return db.scalar(select(func.count(func.distinct(CommunityReport.farmer_id)))
                     .where(CommunityReport.group_key == key, CommunityReport.created_at >= _window_start(settings))) or 0


def evaluate_group(db: DbSession, key: str, settings) -> tuple[int, CommunityIncident | None, bool]:
    """Count independent reporters; create the potential incident once when the threshold is reached."""
    count = distinct_reporters(db, key, settings)
    incident = db.scalar(select(CommunityIncident).where(CommunityIncident.group_key == key,
                                                         CommunityIncident.created_at >= _window_start(settings))
                         .order_by(CommunityIncident.id.desc()))
    created = False
    if incident is not None:
        if incident.status in OPEN_INCIDENT_STATUSES and incident.report_count != count:
            incident.report_count = count
            incident.updated_at = utcnow()
    elif count >= settings.community_threshold:
        sample = db.scalar(select(CommunityReport).where(CommunityReport.group_key == key).order_by(CommunityReport.id))
        incident = CommunityIncident(group_key=key, state=sample.state, district=sample.district, crop=sample.crop,
                                     suspected_disease=sample.suspected_disease, disease_label=sample.disease_label,
                                     is_demo=sample.is_demo, threshold=settings.community_threshold, report_count=count,
                                     status="review_required")
        db.add(incident)
        created = True
    return count, incident, created


def submit_report(db: DbSession, farmer: User, sample_id: str, consent: bool, settings) -> dict:
    if not consent:
        raise error(422, "CONSENT_REQUIRED", "Please tick the consent box to share this observation with the officer.")
    sample = DEMO_SAMPLES.get(sample_id)
    if sample is None:
        raise error(422, "UNSUPPORTED_SAMPLE",
                    "Community reports currently accept the labelled demonstration sample only.")
    if not settings.community_demo_enabled:
        raise error(403, "DEMO_DISABLED", "The demonstration sample is not available on this server.")
    p = farmer.farmer_profile
    if p is None or not p.location_confirmed or not p.district or not p.state:
        raise error(409, "FARM_LOCATION_REQUIRED", "Confirm your farm location (Officer Alerts → Edit farm location) first.")
    if sample["crop"] not in (p.active_crops or []):
        raise error(422, "CROP_NOT_REGISTERED",
                    f"This sample is a {CROP_LABELS.get(sample['crop'], sample['crop'])} leaf, but {CROP_LABELS.get(sample['crop'], sample['crop'])} "
                    "is not one of your registered crops.")
    key = group_key(p.state, p.district, sample["crop"], sample["suspected_disease"], True)
    if db.scalar(select(CommunityReport.id).where(CommunityReport.farmer_id == farmer.id, CommunityReport.group_key == key)):
        raise error(409, "DUPLICATE_REPORT",
                    "You have already reported this observation. Each farmer counts once, so the officer sees independent reports.")
    report = CommunityReport(farmer_id=farmer.id, group_key=key, state=p.state, district=p.district, crop=sample["crop"],
                             suspected_disease=sample["suspected_disease"], disease_label=sample["disease_label"],
                             source="demo_fixture", sample_id=sample_id, is_demo=True, consent=True)
    db.add(report)
    db.flush()
    count, incident, created = evaluate_group(db, key, settings)
    db.commit()
    return {"report": {"id": report.id, "district": report.district, "crop": report.crop,
                       "disease_label": report.disease_label, "created_at": iso(report.created_at)},
            "independent_reports": count, "threshold": settings.community_threshold,
            "incident_created": created, "message": "Community report submitted successfully. "
                                                     "Your observation has been recorded for officer review."}


# ------------------------------------------------------------------ officer views
def _in_area(officer: User, state: str, district: str) -> bool:
    j = officer.officer_profile.jurisdiction
    if norm(state) != norm(j.get("state")):
        return False
    return not j.get("districts") or norm(district) in {norm(d) for d in j["districts"]}


def _advisory(db: DbSession, alert_id: int | None) -> dict | None:
    if not alert_id:
        return None
    a = db.get(BroadcastAlert, alert_id)
    if a is None:
        return None
    q = select(func.count()).select_from(AlertRecipient).where(AlertRecipient.alert_id == a.id)
    return {"alert_id": a.id, "title": a.title, "status": a.status, "published_at": iso(a.published_at),
            "eligible_farmers": db.scalar(q) or 0,
            "acknowledged": db.scalar(q.where(AlertRecipient.acknowledged_at.is_not(None))) or 0,
            "viewed": db.scalar(q.where(AlertRecipient.read_at.is_not(None))) or 0,
            "assistance_requests": db.scalar(select(func.count()).select_from(AlertFeedback)
                                             .where(AlertFeedback.alert_id == a.id, AlertFeedback.type == "need_assistance")) or 0}


def incident_view(db: DbSession, i: CommunityIncident) -> dict:
    return {"id": i.id, "state": i.state, "district": i.district, "crop": i.crop, "crop_label": CROP_LABELS.get(i.crop, i.crop),
            "suspected_disease": i.suspected_disease, "disease_label": i.disease_label, "is_demo": i.is_demo,
            "threshold": i.threshold, "report_count": i.report_count, "status": i.status, "officer_note": i.officer_note,
            "created_at": iso(i.created_at), "updated_at": iso(i.updated_at), "verified_at": iso(i.verified_at),
            "source": "Farmer disease scan submissions", "advisory": _advisory(db, i.alert_id)}


def summary(db: DbSession, officer: User, settings) -> dict:
    since = _window_start(settings)
    reports = [r for r in db.scalars(select(CommunityReport).where(CommunityReport.created_at >= since)).all()
               if _in_area(officer, r.state, r.district)]
    incidents = [i for i in db.scalars(select(CommunityIncident).order_by(CommunityIncident.id.desc())).all()
                 if _in_area(officer, i.state, i.district)]
    latest_by_group = {}
    for i in incidents:
        latest_by_group.setdefault(i.group_key, i)
    groups = {}
    for r in reports:
        g = groups.setdefault(r.group_key, {"key": r.group_key, "state": r.state, "district": r.district, "crop": r.crop,
                                            "crop_label": CROP_LABELS.get(r.crop, r.crop), "suspected_disease": r.suspected_disease,
                                            "disease_label": r.disease_label, "is_demo": r.is_demo, "reporters": set(),
                                            "last_report_at": r.created_at})
        g["reporters"].add(r.farmer_id)
        g["last_report_at"] = max(as_utc(g["last_report_at"]), as_utc(r.created_at))
    out_groups = []
    for key, g in groups.items():
        inc = latest_by_group.get(key)
        out_groups.append({**{k: v for k, v in g.items() if k not in ("reporters", "last_report_at")},
                           "independent_reports": len(g["reporters"]), "threshold": settings.community_threshold,
                           "last_report_at": iso(g["last_report_at"]),
                           "status": inc.status if inc else "monitoring", "incident_id": inc.id if inc else None})
    out_groups.sort(key=lambda g: (g["status"] == "monitoring", -g["independent_reports"]))
    st = [i.status for i in incidents]
    return {
        "demo_mode": settings.community_demo_enabled,
        "threshold": settings.community_threshold,
        "threshold_note": "Demonstration threshold for the software workflow — not scientifically validated.",
        "cards": {
            "total_reports": len(reports),
            "potential_incidents": len(incidents),
            "pending_reviews": sum(s in ("review_required", "further_review") for s in st),
            "verified": sum(s in ("verified", "advisory_published") for s in st),
            "published_advisories": sum(1 for i in incidents if i.alert_id and (db.get(BroadcastAlert, i.alert_id) or None)
                                        and db.get(BroadcastAlert, i.alert_id).status == "published"),
            "resolved": sum(s == "resolved" for s in st),
        },
        "groups": out_groups,
        "incidents": [incident_view(db, i) for i in incidents],
    }


def _officer_incident(db: DbSession, officer: User, incident_id: int) -> CommunityIncident:
    i = db.get(CommunityIncident, incident_id)
    if i is None or not _in_area(officer, i.state, i.district):
        raise error(404, "INCIDENT_NOT_FOUND", "No such incident in your jurisdiction.")
    return i


def incident_reports(db: DbSession, officer: User, incident_id: int, settings) -> dict:
    i = _officer_incident(db, officer, incident_id)
    rows = db.scalars(select(CommunityReport).where(CommunityReport.group_key == i.group_key,
                                                    CommunityReport.created_at >= _window_start(settings))
                      .order_by(CommunityReport.created_at)).all()
    return {"incident": incident_view(db, i), "reports": [{
        "id": r.id, "reporter": anon_id(r.farmer_id, r.group_key), "crop": r.crop, "crop_label": CROP_LABELS.get(r.crop, r.crop),
        "district": r.district, "state": r.state, "disease_label": r.disease_label, "submitted_at": iso(r.created_at),
        "source": "Demonstration sample (fixture)" if r.source == "demo_fixture" else r.source,
        "image_url": DEMO_SAMPLES.get(r.sample_id or "", {}).get("image_url"), "verification_status": r.review_status,
        "is_demo": r.is_demo} for r in rows]}


TRANSITIONS = {
    "verify": ({"review_required", "further_review"}, "verified"),
    "further_review": ({"review_required", "verified"}, "further_review"),
    "dismiss": ({"review_required", "further_review", "verified"}, "dismissed"),
    "resolve": ({"verified", "advisory_published"}, "resolved"),
}


def incident_action(db: DbSession, officer: User, incident_id: int, action: str, note: str | None) -> dict:
    i = _officer_incident(db, officer, incident_id)
    if action not in TRANSITIONS:
        raise error(422, "UNKNOWN_ACTION", "Unknown incident action.")
    allowed, new = TRANSITIONS[action]
    if i.status not in allowed:
        raise error(409, "INVALID_TRANSITION", f"An incident that is '{i.status}' cannot be changed with '{action}'.")
    i.status, i.reviewed_by, i.updated_at = new, officer.id, utcnow()
    if note:
        i.officer_note = note.strip()[:1000]
    if new == "verified":
        i.verified_at = utcnow()
    review = {"verified": "verified", "dismissed": "dismissed"}.get(new)
    if review:
        for r in db.scalars(select(CommunityReport).where(CommunityReport.group_key == i.group_key)).all():
            r.review_status = review
    db.commit()
    return incident_view(db, i)


def link_advisory(db: DbSession, officer: User, incident_id: int, alert_id: int) -> dict:
    i = _officer_incident(db, officer, incident_id)
    if i.status not in ("verified", "advisory_published"):
        raise error(409, "NOT_VERIFIED", "Verify the incident before linking a broadcast advisory.")
    a = db.get(BroadcastAlert, alert_id)
    if a is None or a.officer_id != officer.id or a.status != "published":
        raise error(422, "ALERT_NOT_PUBLISHED", "Link a published alert that you issued.")
    i.alert_id, i.status, i.updated_at = a.id, "advisory_published", utcnow()
    db.commit()
    return incident_view(db, i)


# ------------------------------------------------------------------ demo seed & reset
def seed_community_demo(db: DbSession) -> None:
    """Create Test Farmer E and the fictional reporters (idempotent) and, when no demo reports exist, the four observations."""
    f = TEST_FARMER_E
    if not db.scalar(select(User).where(User.email == f["email"])):
        u = User(email=f["email"], name=f["name"], role="farmer", password_hash=hash_password(secrets.token_urlsafe(18)),
                 is_demo=True)
        u.farmer_profile = FarmerProfile(state=DEMO_STATE, district=DEMO_DISTRICT, village=f["village"], region_id="coastal_south",
                                         active_crops=f["crops"], season="kharif", preferred_language=f["language"],
                                         location_confirmed=True)
        db.add(u)
    for f in COMMUNITY_DEMO_REPORTERS:
        if db.scalar(select(User).where(User.email == f["email"])):
            continue
        u = User(email=f["email"], name=f["name"], role="farmer", password_hash=hash_password(secrets.token_urlsafe(18)),
                 is_demo=True, is_active=False)
        u.farmer_profile = FarmerProfile(state=DEMO_STATE, district=DEMO_DISTRICT, village=f["village"], region_id="coastal_south",
                                         active_crops=["rice"], season="kharif", preferred_language="te", location_confirmed=True)
        db.add(u)
    db.flush()
    if not db.scalar(select(CommunityReport.id).where(CommunityReport.is_demo.is_(True))):
        _seed_reports(db)
    db.commit()


def _seed_reports(db: DbSession) -> None:
    s = DEMO_SAMPLES["rice_blast_demo"]
    key = group_key(DEMO_STATE, DEMO_DISTRICT, s["crop"], s["suspected_disease"], True)
    now = utcnow()
    for f, hours in zip(COMMUNITY_DEMO_REPORTERS, SEEDED_REPORT_AGE_HOURS):
        u = db.scalar(select(User).where(User.email == f["email"]))
        db.add(CommunityReport(farmer_id=u.id, group_key=key, state=DEMO_STATE, district=DEMO_DISTRICT, crop=s["crop"],
                               suspected_disease=s["suspected_disease"], disease_label=s["disease_label"], source="demo_fixture",
                               sample_id=s["sample_id"], is_demo=True, consent=True, created_at=now - timedelta(hours=hours)))


def reset_demo(db: DbSession) -> dict:
    """Remove only demonstration community data and the test advisories prepared from it; restore 4/5.

    Deletes: demo community reports and incidents; alerts linked to demo incidents or carrying the
    community-demo source label *and* the TEST flag (their recipients, acknowledgements, feedback and audit
    rows cascade). Users, real reports and every other alert are untouched.
    """
    linked = set(db.scalars(select(CommunityIncident.alert_id).where(CommunityIncident.is_demo.is_(True),
                                                                     CommunityIncident.alert_id.is_not(None))).all())
    tagged = set(db.scalars(select(BroadcastAlert.id).where(BroadcastAlert.is_test.is_(True),
                                                            BroadcastAlert.source_name == COMMUNITY_SOURCE)).all())
    alert_ids = sorted(linked | tagged, reverse=True)
    notify = sorted(set(db.scalars(select(AlertRecipient.farmer_id).where(AlertRecipient.alert_id.in_(alert_ids))).all())) if alert_ids else []
    removed_reports = db.execute(delete(CommunityReport).where(CommunityReport.is_demo.is_(True))).rowcount
    removed_incidents = db.execute(delete(CommunityIncident).where(CommunityIncident.is_demo.is_(True))).rowcount
    # corrections reference their original: clear the link before deleting
    if alert_ids:
        for a in db.scalars(select(BroadcastAlert).where(BroadcastAlert.supersedes_id.in_(alert_ids))).all():
            a.supersedes_id = None
        db.flush()
        for aid in alert_ids:
            a = db.get(BroadcastAlert, aid)
            if a is not None:
                db.delete(a)
    db.flush()
    seed_community_demo(db)
    return {"removed_reports": removed_reports, "removed_incidents": removed_incidents, "removed_alerts": len(alert_ids),
            "notify_farmers": notify}


# ------------------------------------------------------------------ HTTP
class ReportIn(BaseModel):
    sample_id: str = Field(min_length=1, max_length=60)
    consent: bool = False


class AnalyzeIn(BaseModel):
    sample_id: str = Field(min_length=1, max_length=60)


class ActionIn(BaseModel):
    action: str = Field(min_length=1, max_length=20)
    note: str | None = Field(default=None, max_length=1000)


class LinkIn(BaseModel):
    alert_id: int


class ResetIn(BaseModel):
    confirm: bool = False


farmer_community = APIRouter(prefix="/api/farmer/community", tags=["community"])
officer_community = APIRouter(prefix="/api/officer/community", tags=["community"])


def _settings(request: Request):
    return request.app.state.settings


@farmer_community.get("/demo-samples")
def demo_samples(request: Request, farmer: User = Depends(require_farmer)):
    if not _settings(request).community_demo_enabled:
        return {"enabled": False, "samples": []}
    return {"enabled": True, "samples": [{k: s[k] for k in ("sample_id", "label", "image_url", "crop")} for s in DEMO_SAMPLES.values()]}


@farmer_community.post("/analyze")
def analyze(body: AnalyzeIn, request: Request, farmer: User = Depends(require_farmer)):
    """Return the predefined, labelled result for a bundled demonstration sample (no AI, no confidence)."""
    s = DEMO_SAMPLES.get(body.sample_id)
    if s is None or not _settings(request).community_demo_enabled:
        raise error(422, "UNSUPPORTED_SAMPLE", "Only the labelled demonstration sample can be analysed here.")
    p = farmer.farmer_profile
    return {"sample_id": s["sample_id"], "label": s["label"], "result_type": "demonstration_fixture",
            "suspected_disease": s["suspected_disease"], "disease_label": s["disease_label"], "crop": s["crop"],
            "crop_label": CROP_LABELS.get(s["crop"], s["crop"]), "symptoms": s["symptoms"], "note": s["result_note"],
            "confidence": None,
            "farm": {"district": p.district if p else None, "state": p.state if p else None,
                     "location_confirmed": bool(p and p.location_confirmed),
                     "grows_crop": bool(p and s["crop"] in (p.active_crops or []))}}


@farmer_community.post("/reports", status_code=201)
def create_report(body: ReportIn, request: Request, farmer: User = Depends(require_farmer), db: DbSession = Depends(get_db)):
    return submit_report(db, farmer, body.sample_id, body.consent, _settings(request))


@officer_community.get("/summary")
def officer_summary(request: Request, officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    return summary(db, officer, _settings(request))


@officer_community.get("/incidents/{incident_id}/reports")
def officer_incident_reports(incident_id: int, request: Request, officer: User = Depends(require_officer),
                             db: DbSession = Depends(get_db)):
    return incident_reports(db, officer, incident_id, _settings(request))


@officer_community.post("/incidents/{incident_id}/action")
def officer_incident_action(incident_id: int, body: ActionIn, officer: User = Depends(require_officer),
                            db: DbSession = Depends(get_db)):
    return {"incident": incident_action(db, officer, incident_id, body.action, body.note)}


@officer_community.post("/incidents/{incident_id}/advisory")
def officer_link_advisory(incident_id: int, body: LinkIn, officer: User = Depends(require_officer),
                          db: DbSession = Depends(get_db)):
    return {"incident": link_advisory(db, officer, incident_id, body.alert_id)}


@officer_community.post("/demo/reset")
def officer_reset_demo(body: ResetIn, request: Request, officer: User = Depends(require_officer),
                       db: DbSession = Depends(get_db)):
    if not _settings(request).community_demo_enabled or not officer.is_demo:
        raise error(404, "NOT_FOUND", "Not found.")
    if not body.confirm:
        raise error(422, "CONFIRMATION_REQUIRED", "Confirm the reset.")
    res = reset_demo(db)
    if res["notify_farmers"]:
        request.app.state.hub.notify(res["notify_farmers"], {"type": "alert.removed"})
    return {k: v for k, v in res.items() if k != "notify_farmers"} | {"summary": summary(db, officer, _settings(request))}
