"""HTTP API: /api/auth/*, /api/officer/*, /api/farmer/* and the SSE alert stream."""
from __future__ import annotations

import asyncio
import json
import logging
import uuid
from datetime import timedelta
from pathlib import Path

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession

from . import service as svc
from . import weather_draft
from .models import CATEGORIES, AlertRecipient, BroadcastAlert, FarmerProfile, Session, User, as_utc, utcnow
from .schemas import (AlertIn, CorrectBody, DeliveredBody, DemoLoginBody, ExtendBody, FarmerProfileBody, FeedbackIn,
                      FeedbackUpdate, LoginBody, PublishBody, ReasonBody, RegisterBody, ScheduleBody, WeatherDraftBody)
from .security import (COOKIE_NAME, authenticate, create_session, current_session, current_user, error, get_db,
                       hash_password, require_farmer, require_officer, require_verified_officer, token_hash)
from .targeting import REGION_IDS

log = logging.getLogger("agrismart.broadcast")
auth_router = APIRouter(prefix="/api/auth", tags=["auth"])
officer_router = APIRouter(prefix="/api/officer", tags=["officer"])
farmer_router = APIRouter(prefix="/api/farmer", tags=["farmer"])
files_router = APIRouter(prefix="/api/alerts", tags=["alerts"])

ALLOWED_UPLOADS = {b"\x89PNG\r\n\x1a\n": ("image/png", ".png"), b"\xff\xd8\xff": ("image/jpeg", ".jpg"),
                   b"%PDF-": ("application/pdf", ".pdf")}
MAX_UPLOAD = 2 * 1024 * 1024


def _raise(e: svc.AlertError):
    raise error(e.status, e.code, e.message)


def _crops(request: Request) -> set[str]:
    return set(request.app.state.rules.crops)


def _notify(request: Request, ids, event):
    if ids:
        request.app.state.hub.notify(ids, event)


# ============================================================== auth
def user_payload(u: User) -> dict:
    out = {"id": u.id, "name": u.name, "email": u.email, "role": u.role, "is_demo": u.is_demo}
    if u.officer_profile:
        o = u.officer_profile
        out["officer"] = {"designation": o.designation, "jurisdiction": o.jurisdiction, "verification_status": o.verification_status}
    if u.farmer_profile:
        p = u.farmer_profile
        out["farmer"] = {"state": p.state, "district": p.district, "village": p.village, "region_id": p.region_id,
                         "active_crops": p.active_crops, "season": p.season, "preferred_language": p.preferred_language,
                         "location_confirmed": p.location_confirmed}
    return out


def _set_cookie(request: Request, response: Response, token: str):
    s = request.app.state.settings
    response.set_cookie(COOKIE_NAME, token, httponly=True, secure=s.session_cookie_secure, samesite=s.session_cookie_samesite,
                        max_age=int(s.session_ttl_hours * 3600), path="/")


@auth_router.post("/login")
def login(body: LoginBody, request: Request, response: Response, db: DbSession = Depends(get_db)):
    user = authenticate(db, body.email, body.password)
    if user is None:
        raise error(401, "INVALID_CREDENTIALS", "Incorrect e-mail or password.")
    _set_cookie(request, response, create_session(db, user, request.app.state.settings.session_ttl_hours))
    return {"user": user_payload(user)}


@auth_router.post("/register", status_code=201)
def register(body: RegisterBody, request: Request, response: Response, db: DbSession = Depends(get_db)):
    """Self-registration always creates a *farmer*. Officers are provisioned by an administrator (manage.py)."""
    email = body.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise error(409, "EMAIL_TAKEN", "An account with this e-mail already exists.")
    user = User(email=email, name=body.name, role="farmer", password_hash=hash_password(body.password))
    user.farmer_profile = FarmerProfile(preferred_language=body.preferred_language, active_crops=[])
    db.add(user)
    db.commit()
    _set_cookie(request, response, create_session(db, user, request.app.state.settings.session_ttl_hours))
    return {"user": user_payload(user)}


@auth_router.get("/demo-accounts")
def demo_accounts(request: Request, db: DbSession = Depends(get_db)):
    if not request.app.state.settings.demo_login_enabled:
        return {"enabled": False, "accounts": []}
    users = db.scalars(select(User).where(User.is_demo.is_(True), User.is_active.is_(True)).order_by(User.role.desc(), User.id)).all()
    return {"enabled": True, "accounts": [{
        "email": u.email, "name": u.name, "role": u.role,
        "summary": (f"{u.farmer_profile.district}, {u.farmer_profile.state} · {', '.join(u.farmer_profile.active_crops)}"
                    if u.farmer_profile else
                    f"{u.officer_profile.jurisdiction.get('state')}: "
                    f"{', '.join(u.officer_profile.jurisdiction.get('districts') or ['whole state'])}")} for u in users]}


@auth_router.post("/demo-login")
def demo_login(body: DemoLoginBody, request: Request, response: Response, db: DbSession = Depends(get_db)):
    """Development only: sign in to a seeded *test* account without its password. Disabled in production."""
    if not request.app.state.settings.demo_login_enabled:
        raise error(404, "NOT_FOUND", "Not found.")
    user = db.scalar(select(User).where(User.email == body.email.lower(), User.is_demo.is_(True), User.is_active.is_(True)))
    if user is None:
        raise error(404, "DEMO_ACCOUNT_NOT_FOUND", "No such test account. Run: python -m backend.broadcast.manage seed-demo")
    _set_cookie(request, response, create_session(db, user, request.app.state.settings.session_ttl_hours))
    return {"user": user_payload(user)}


@auth_router.get("/me")
def me(user: User = Depends(current_user)):
    return {"user": user_payload(user)}


@auth_router.post("/logout")
def logout(request: Request, response: Response, sess=Depends(current_session), db: DbSession = Depends(get_db)):
    _, th = sess
    row = db.get(Session, th)
    if row:
        db.delete(row)
        db.commit()
    request.app.state.hub.close_session(th)
    s = request.app.state.settings
    response.delete_cookie(COOKIE_NAME, path="/", secure=s.session_cookie_secure, samesite=s.session_cookie_samesite)
    return {"ok": True}


# ============================================================== officer
def _stats_refresh(request: Request, db):
    """Run the expiry sweep before reporting so counts never include stale 'active' alerts."""
    res = svc.tick(db)
    for ids, ev in res["notify"]:
        _notify(request, ids, ev)


@officer_router.get("/meta")
def officer_meta(request: Request, officer: User = Depends(require_officer)):
    rules = request.app.state.rules.crops
    return {"categories": list(CATEGORIES), "severities": ["information", "advisory", "warning", "critical"],
            "region_ids": list(REGION_IDS), "seasons": ["kharif", "rabi", "zaid"],
            "crops": [{"id": cid, "name": c["names"]} for cid, c in rules.items()],
            "jurisdiction": officer.officer_profile.jurisdiction, "channels": svc.CHANNELS,
            "verification_status": officer.officer_profile.verification_status}


@officer_router.get("/alerts/statistics")
def officer_statistics(request: Request, officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    _stats_refresh(request, db)
    return svc.statistics(db, officer)


@officer_router.get("/analytics")
def officer_overview(request: Request, officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    _stats_refresh(request, db)
    return svc.overview_analytics(db, officer)


@officer_router.post("/alerts/preview")
def preview(body: AlertIn, request: Request, officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    try:
        return svc.preview(db, officer, body, _crops(request))
    except svc.AlertError as e:
        _raise(e)


@officer_router.post("/alerts/weather-draft", status_code=201)
def weather_assisted_draft(body: WeatherDraftBody, request: Request, officer: User = Depends(require_officer),
                           db: DbSession = Depends(get_db)):
    from ..services.weather import WeatherError
    try:
        fc = request.app.state.weather.forecast(body.latitude, body.longitude)
    except WeatherError as e:
        raise error(502, "WEATHER_UNAVAILABLE", f"Forecast could not be retrieved: {e}. No draft was created.")
    built = weather_draft.build(fc, body.location_label)
    if built["draft"] is None:
        return {"draft": None, "basis": built["basis"],
                "message": "No forecast threshold was met for the next 7 days, so no advisory draft was created."}
    d = built["draft"]
    j = officer.officer_profile.jurisdiction
    targeting = {"audience": "filtered", "districts": [body.district]} if body.district else {"audience": "all"}
    alert_in = AlertIn(title=d["title"], category=d["category"], description=d["description"],
                       recommended_action=d["recommended_action"], severity=d["severity"], targeting=targeting,
                       source_name=d["source_name"], source_url=d["source_url"], expires_at=d["expires_at"])
    try:
        alert, _ = svc.create(db, officer, alert_in, _crops(request), origin="weather_assisted")
    except svc.AlertError as e:
        _raise(e)
    alert.weather_basis = built["basis"]
    db.commit()
    log.info("weather-assisted draft %s created by officer %s for %s", alert.id, officer.id, j.get("state"))
    return {"draft": svc.officer_view(db, alert), "basis": built["basis"]}


@officer_router.post("/alerts", status_code=201)
def create_alert(body: AlertIn, request: Request, response: Response, officer: User = Depends(require_officer),
                 db: DbSession = Depends(get_db)):
    try:
        alert, created = svc.create(db, officer, body, _crops(request))
    except svc.AlertError as e:
        _raise(e)
    if not created:
        response.status_code = 200
    return {"alert": svc.officer_view(db, alert), "created": created}


SCOPES = {"active": ("published",), "scheduled": ("scheduled",), "drafts": ("draft",),
          "history": ("published", "expired", "cancelled", "revoked", "superseded")}


@officer_router.get("/alerts")
def list_alerts(request: Request, status: str = Query("history", pattern="^(active|scheduled|drafts|history)$"),
                page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
                officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    _stats_refresh(request, db)
    stmt = select(BroadcastAlert).where(BroadcastAlert.officer_id == officer.id, BroadcastAlert.status.in_(SCOPES[status]))
    order = BroadcastAlert.scheduled_at.asc() if status == "scheduled" else BroadcastAlert.updated_at.desc()
    rows = db.scalars(stmt.order_by(order)).all()
    if status == "active":
        now = utcnow()
        rows = [a for a in rows if as_utc(a.expires_at) > now]
    page_rows = rows[(page - 1) * page_size: page * page_size]
    counts = svc.recipient_counts(db, [a.id for a in page_rows])
    items = []
    for a in page_rows:
        v = svc.officer_view(db, a, with_counts=False)
        v["counts"] = counts.get(a.id, svc._zero())
        items.append(v)
    return {"items": items, "total": len(rows), "page": page, "page_size": page_size}


@officer_router.get("/alerts/{alert_id}")
def get_alert(alert_id: int, officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    try:
        alert = svc.get_own(db, officer, alert_id)
        return {"alert": svc.officer_view(db, alert), "history": svc.audit_history(db, officer, alert_id)}
    except svc.AlertError as e:
        _raise(e)


@officer_router.patch("/alerts/{alert_id}")
def edit_draft(alert_id: int, body: AlertIn, request: Request, officer: User = Depends(require_officer),
               db: DbSession = Depends(get_db)):
    try:
        return {"alert": svc.officer_view(db, svc.update_draft(db, officer, alert_id, body, _crops(request)))}
    except svc.AlertError as e:
        _raise(e)


@officer_router.post("/alerts/{alert_id}/publish")
def publish(alert_id: int, body: PublishBody, request: Request, officer: User = Depends(require_verified_officer),
            db: DbSession = Depends(get_db)):
    try:
        alert, changed, ids = svc.publish(db, officer, alert_id, body)
    except svc.AlertError as e:
        _raise(e)
    _notify(request, ids, {"type": "alert.published", "alert_id": alert.id})
    if changed:
        log.info("alert %s published by officer %s to %d farmers", alert.id, officer.id, len(ids))
    return {"alert": svc.officer_view(db, alert), "already_published": not changed}


@officer_router.post("/alerts/{alert_id}/schedule")
def schedule(alert_id: int, body: ScheduleBody, officer: User = Depends(require_verified_officer), db: DbSession = Depends(get_db)):
    try:
        return {"alert": svc.officer_view(db, svc.schedule(db, officer, alert_id, body))}
    except svc.AlertError as e:
        _raise(e)


@officer_router.post("/alerts/{alert_id}/cancel")
def cancel(alert_id: int, body: ReasonBody, officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    try:
        return {"alert": svc.officer_view(db, svc.cancel(db, officer, alert_id, body.reason))}
    except svc.AlertError as e:
        _raise(e)


@officer_router.post("/alerts/{alert_id}/revoke")
def revoke(alert_id: int, body: ReasonBody, request: Request, officer: User = Depends(require_officer),
           db: DbSession = Depends(get_db)):
    try:
        alert, ids = svc.revoke(db, officer, alert_id, body.reason)
    except svc.AlertError as e:
        _raise(e)
    _notify(request, ids, {"type": "alert.revoked", "alert_id": alert.id})
    log.info("alert %s revoked by officer %s", alert.id, officer.id)
    return {"alert": svc.officer_view(db, alert)}


@officer_router.post("/alerts/{alert_id}/correct", status_code=201)
def correct(alert_id: int, body: CorrectBody, request: Request, officer: User = Depends(require_verified_officer),
            db: DbSession = Depends(get_db)):
    try:
        new, ids = svc.correct(db, officer, alert_id, body, _crops(request))
    except svc.AlertError as e:
        _raise(e)
    _notify(request, ids, {"type": "alert.corrected", "alert_id": new.id, "replaces": alert_id})
    return {"alert": svc.officer_view(db, new)}


@officer_router.post("/alerts/{alert_id}/extend")
def extend(alert_id: int, body: ExtendBody, request: Request, officer: User = Depends(require_officer),
           db: DbSession = Depends(get_db)):
    try:
        alert, ids = svc.extend(db, officer, alert_id, body)
    except svc.AlertError as e:
        _raise(e)
    _notify(request, ids, {"type": "alert.updated", "alert_id": alert.id})
    return {"alert": svc.officer_view(db, alert)}


@officer_router.post("/alerts/{alert_id}/duplicate", status_code=201)
def duplicate(alert_id: int, officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    try:
        return {"alert": svc.officer_view(db, svc.duplicate(db, officer, alert_id))}
    except svc.AlertError as e:
        _raise(e)


@officer_router.get("/alerts/{alert_id}/analytics")
def alert_analytics(alert_id: int, officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    try:
        return svc.alert_analytics(db, officer, alert_id)
    except svc.AlertError as e:
        _raise(e)


@officer_router.get("/feedback")
def officer_feedback(status: str | None = Query(None, pattern="^(pending|resolved|none)$"),
                     officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    return {"items": svc.officer_feedback(db, officer, status)}


@officer_router.patch("/feedback/{fid}")
def update_feedback(fid: int, body: FeedbackUpdate, officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    try:
        svc.update_feedback(db, officer, fid, body)
    except svc.AlertError as e:
        _raise(e)
    return {"ok": True}


@officer_router.post("/alerts/{alert_id}/attachment")
async def upload_attachment(alert_id: int, request: Request, file: UploadFile = File(...),
                            officer: User = Depends(require_officer), db: DbSession = Depends(get_db)):
    try:
        alert = svc.get_own(db, officer, alert_id)
    except svc.AlertError as e:
        _raise(e)
    if alert.status != "draft":
        raise error(409, "NOT_EDITABLE", "Attachments can only be changed on drafts.")
    data = await file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise error(413, "ATTACHMENT_TOO_LARGE", "Attachment must be 2 MB or smaller.")
    kind = next((v for magic, v in ALLOWED_UPLOADS.items() if data.startswith(magic)), None)
    if kind is None:
        raise error(415, "UNSUPPORTED_ATTACHMENT", "Only PNG, JPEG or PDF files are accepted.")
    folder: Path = request.app.state.settings.upload_dir
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{kind[1]}"
    (folder / name).write_bytes(data)
    if alert.attachment_path:
        (folder / alert.attachment_path).unlink(missing_ok=True)
    alert.attachment_path, alert.attachment_mime = name, kind[0]
    alert.attachment_name = Path(file.filename or f"attachment{kind[1]}").name[:200]
    db.commit()
    return {"attachment": {"name": alert.attachment_name, "mime": alert.attachment_mime}}


@files_router.get("/{alert_id}/attachment")
def get_attachment(alert_id: int, request: Request, user: User = Depends(current_user), db: DbSession = Depends(get_db)):
    alert = db.get(BroadcastAlert, alert_id)
    allowed = alert is not None and alert.attachment_path and (
        alert.officer_id == user.id or
        db.scalar(select(AlertRecipient.id).where(AlertRecipient.alert_id == alert_id, AlertRecipient.farmer_id == user.id)))
    if not allowed:
        raise error(404, "NOT_FOUND", "Attachment not found.")
    return FileResponse(request.app.state.settings.upload_dir / alert.attachment_path, media_type=alert.attachment_mime,
                        filename=alert.attachment_name, headers={"X-Content-Type-Options": "nosniff"})


# ============================================================== farmer
@farmer_router.get("/profile")
def get_profile(farmer: User = Depends(require_farmer)):
    return {"user": user_payload(farmer)}


@farmer_router.put("/profile")
def put_profile(body: FarmerProfileBody, request: Request, farmer: User = Depends(require_farmer), db: DbSession = Depends(get_db)):
    bad = [c for c in body.active_crops if c not in _crops(request)]
    if bad:
        raise error(422, "UNKNOWN_CROP", f"Unknown crop: {', '.join(bad)}")
    if body.region_id and body.region_id not in REGION_IDS:
        raise error(422, "UNKNOWN_REGION", "Unknown agricultural region.")
    p = farmer.farmer_profile or FarmerProfile(user_id=farmer.id)
    p.state, p.district, p.village = body.state, body.district, body.village
    p.region_id, p.active_crops, p.season = body.region_id, list(dict.fromkeys(body.active_crops)), body.season
    p.preferred_language, p.location_confirmed, p.updated_at = body.preferred_language, True, utcnow()
    if farmer.farmer_profile is None:
        db.add(p)
    db.commit()
    db.refresh(farmer)
    return {"user": user_payload(farmer)}


@farmer_router.get("/alerts")
def farmer_alerts(scope: str = Query("active", pattern="^(active|all)$"), read: str | None = Query(None, pattern="^(read|unread)$"),
                  category: str | None = None, q: str | None = Query(None, max_length=100),
                  page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
                  farmer: User = Depends(require_farmer), db: DbSession = Depends(get_db)):
    if category and category not in CATEGORIES:
        raise error(422, "UNKNOWN_CATEGORY", "Unknown category.")
    return svc.farmer_list(db, farmer, scope=scope, read=read, category=category, q=q, page=page, page_size=page_size)


@farmer_router.get("/alerts/unread-count")
def farmer_unread(farmer: User = Depends(require_farmer), db: DbSession = Depends(get_db)):
    return svc.unread_count(db, farmer)


@farmer_router.post("/alerts/read-all")
def farmer_read_all(farmer: User = Depends(require_farmer), db: DbSession = Depends(get_db)):
    return {"marked": svc.read_all(db, farmer)}


@farmer_router.post("/alerts/delivered")
def farmer_delivered(body: DeliveredBody, farmer: User = Depends(require_farmer), db: DbSession = Depends(get_db)):
    return {"marked": svc.mark_delivered(db, farmer, body.alert_ids)}


async def _stream(request: Request, user: User, session_hash: str):
    hub = request.app.state.hub
    q = hub.subscribe(user.id, session_hash)
    db_factory = request.app.state.db.session

    def session_valid() -> bool:
        with db_factory() as db:
            s = db.get(Session, session_hash)
            return s is not None and as_utc(s.expires_at) > utcnow()
    try:
        yield f"retry: 5000\nevent: hello\ndata: {json.dumps({'server_time': svc.iso(utcnow())})}\n\n"
        while True:
            try:
                ev = await asyncio.wait_for(q.get(), timeout=request.app.state.settings.sse_heartbeat_s)
            except asyncio.TimeoutError:
                if await request.is_disconnected() or not await run_in_threadpool(session_valid):
                    break
                yield ": keep-alive\n\n"
                continue
            if ev is None:   # session logged out
                yield "event: logout\ndata: {}\n\n"
                break
            yield f"event: alert\ndata: {json.dumps(ev)}\n\n"
    finally:
        hub.unsubscribe(user.id, q)


@farmer_router.get("/alerts/stream")
async def farmer_stream(request: Request, sess=Depends(current_session)):
    user, th = sess
    if user.role != "farmer":
        raise error(403, "FORBIDDEN_ROLE", "This action is only available to farmer accounts.")
    return StreamingResponse(_stream(request, user, th), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@farmer_router.get("/alerts/{alert_id}")
def farmer_alert(alert_id: int, farmer: User = Depends(require_farmer), db: DbSession = Depends(get_db)):
    try:
        return {"alert": svc.farmer_get(db, farmer, alert_id)}
    except svc.AlertError as e:
        _raise(e)


def _farmer_action(fn):
    def handler(alert_id: int, farmer: User = Depends(require_farmer), db: DbSession = Depends(get_db)):
        try:
            result = fn(db, farmer, alert_id)
        except svc.AlertError as e:
            _raise(e)
        changed = result[1] if isinstance(result, tuple) else True
        return {"alert": svc.farmer_get(db, farmer, alert_id), "changed": changed}
    return handler


farmer_router.add_api_route("/alerts/{alert_id}/read", _farmer_action(svc.mark_read), methods=["POST"])
farmer_router.add_api_route("/alerts/{alert_id}/acknowledge", _farmer_action(svc.acknowledge), methods=["POST"])
farmer_router.add_api_route("/alerts/{alert_id}/dismiss", _farmer_action(svc.dismiss), methods=["POST"])


@farmer_router.post("/alerts/{alert_id}/feedback", status_code=201)
def farmer_feedback(alert_id: int, body: FeedbackIn, response: Response, farmer: User = Depends(require_farmer),
                    db: DbSession = Depends(get_db)):
    try:
        fb, created = svc.add_feedback(db, farmer, alert_id, body)
    except svc.AlertError as e:
        _raise(e)
    if not created:
        response.status_code = 200
    return {"feedback": {"id": fb.id, "type": fb.type, "follow_up_status": fb.follow_up_status,
                         "review_status": fb.review_status, "created_at": svc.iso(fb.created_at)}, "created": created}


@farmer_router.get("/alerts/{alert_id}/feedback")
def my_feedback(alert_id: int, farmer: User = Depends(require_farmer), db: DbSession = Depends(get_db)):
    from .models import AlertFeedback
    try:
        svc._rec(db, farmer.id, alert_id)
    except svc.AlertError as e:
        _raise(e)
    rows = db.scalars(select(AlertFeedback).where(AlertFeedback.alert_id == alert_id, AlertFeedback.farmer_id == farmer.id)).all()
    return {"items": [{"id": f.id, "type": f.type, "description": f.description, "follow_up_status": f.follow_up_status,
                       "review_status": f.review_status, "created_at": svc.iso(f.created_at)} for f in rows]}
