"""Alert lifecycle, delivery records, statistics and analytics.

Status machine::

    draft ──publish──► published ──(expires_at)──► expired
      │                  │ ├─revoke──► revoked
      │                  │ └─correct─► superseded (+ new published version)
      └─schedule─► scheduled ──(scheduled_at)──► published
                       └─cancel──► cancelled

Published content is never edited in place. Changes are corrections (a new
version) or an audited validity extension. Every transition writes an
AlertAuditLog row in the same transaction.
"""
from __future__ import annotations

from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DbSession

from .models import (AlertAuditLog, AlertFeedback, AlertRecipient, AlertTranslation, BroadcastAlert, FarmerProfile,
                     User, as_utc, utcnow)
from .targeting import TargetingError, clean_filters, farmers_in_jurisdiction, resolve, validate

IST = timezone(timedelta(hours=5, minutes=30))
CHANNELS = ["In-app notification (AgriSmart inbox and notification bell)"]
WITHDRAWN_NOTICE_DAYS = 7
FOLLOW_UP_TYPES = ("need_assistance", "observation")


class AlertError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status, self.code, self.message = status, code, message


def _audit(db, alert, actor_id, action, prev, new, reason=None, details=None):
    db.add(AlertAuditLog(alert_id=alert.id, actor_id=actor_id, action=action, previous_status=prev,
                         new_status=new, reason=reason, details=details))


def iso(dt: datetime | None) -> str | None:
    dt = as_utc(dt)
    return dt.isoformat(timespec="seconds").replace("+00:00", "Z") if dt else None


# ---------------------------------------------------------------- create / edit
def _apply_content(alert: BroadcastAlert, body, known_crops, jurisdiction):
    filters = clean_filters(body.targeting.model_dump())
    try:
        validate(filters, jurisdiction, known_crops)
    except TargetingError as e:
        raise AlertError(e.status, e.code, e.message) from e
    alert.title, alert.category, alert.description = body.title, body.category, body.description
    alert.recommended_action, alert.severity = body.recommended_action, body.severity
    alert.targeting_filters = filters
    alert.source_name, alert.source_url = body.source_name, body.source_url
    alert.expires_at, alert.requires_acknowledgement = body.expires_at, body.requires_acknowledgement
    alert.is_test = body.is_test
    existing = {t.language: t for t in alert.translations}
    for lang in list(existing):
        if lang not in body.translations:
            alert.translations.remove(existing.pop(lang))
    for lang, t in body.translations.items():
        row = existing.get(lang)
        if row is None:
            alert.translations.append(AlertTranslation(language=lang, title=t.title, message=t.message,
                                                       recommended_action=t.recommended_action))
        else:
            row.title, row.message, row.recommended_action = t.title, t.message, t.recommended_action
            row.review_status = "officer_entered"
    alert.updated_at = utcnow()


def create(db: DbSession, officer: User, body, known_crops: set[str], origin: str = "manual") -> tuple[BroadcastAlert, bool]:
    """Create a draft. Re-submitting the same client_request_id returns the existing alert (no duplicate)."""
    if body.client_request_id:
        existing = db.scalar(select(BroadcastAlert).where(BroadcastAlert.officer_id == officer.id,
                                                          BroadcastAlert.client_request_id == body.client_request_id))
        if existing:
            return existing, False
    if body.expires_at <= utcnow():
        raise AlertError(422, "EXPIRY_IN_PAST", "Expiry time must be in the future.")
    alert = BroadcastAlert(officer_id=officer.id, client_request_id=body.client_request_id, status="draft", origin=origin)
    _apply_content(alert, body, known_crops, officer.officer_profile.jurisdiction)
    db.add(alert)
    try:
        db.flush()
    except IntegrityError:  # concurrent duplicate submission
        db.rollback()
        return db.scalar(select(BroadcastAlert).where(BroadcastAlert.officer_id == officer.id,
                                                      BroadcastAlert.client_request_id == body.client_request_id)), False
    _audit(db, alert, officer.id, "created", None, "draft", details={"origin": origin})
    db.commit()
    return alert, True


def get_own(db: DbSession, officer: User, alert_id: int) -> BroadcastAlert:
    alert = db.get(BroadcastAlert, alert_id)
    if alert is None or alert.officer_id != officer.id:
        raise AlertError(404, "ALERT_NOT_FOUND", "Alert not found.")
    return alert


def update_draft(db, officer, alert_id, body, known_crops):
    alert = get_own(db, officer, alert_id)
    if alert.status != "draft":
        raise AlertError(409, "NOT_EDITABLE", f"A {alert.status} alert cannot be edited. Use a correction or duplicate it as a new draft.")
    if body.expires_at <= utcnow():
        raise AlertError(422, "EXPIRY_IN_PAST", "Expiry time must be in the future.")
    _apply_content(alert, body, known_crops, officer.officer_profile.jurisdiction)
    _audit(db, alert, officer.id, "edited", "draft", "draft")
    db.commit()
    return alert


def preview(db, officer, body, known_crops) -> dict:
    filters = clean_filters(body.targeting.model_dump())
    try:
        validate(filters, officer.officer_profile.jurisdiction, known_crops)
    except TargetingError as e:
        raise AlertError(e.status, e.code, e.message) from e
    r = resolve(db, filters, officer.officer_profile.jurisdiction)
    warnings = []
    if r["eligible_count"] == 0:
        warnings.append({"code": "NO_ELIGIBLE_FARMERS",
                         "text": "No registered farmer with a confirmed farm location matches this audience. The alert cannot be published to anyone."})
    if r["excluded_unconfirmed_location"]:
        warnings.append({"code": "UNCONFIRMED_LOCATIONS",
                         "text": f"{r['excluded_unconfirmed_location']} farmer(s) in this state have not confirmed their farm location and are not included."})
    missing_lang = [l for l, n in r["by_language"].items() if l != "en" and l not in body.translations]
    if missing_lang:
        warnings.append({"code": "TRANSLATION_MISSING",
                         "text": f"No reviewed version for: {', '.join(missing_lang)}. Those farmers will see the English text."})
    return {"eligible_count": r["eligible_count"], "by_district": r["by_district"], "by_crop": r["by_crop"],
            "by_language": r["by_language"], "excluded_unconfirmed_location": r["excluded_unconfirmed_location"],
            "filters": filters, "jurisdiction": officer.officer_profile.jurisdiction, "channels": CHANNELS,
            "warnings": warnings}


# ---------------------------------------------------------------- publication
def _publish_now(db, alert: BroadcastAlert, actor_id, now, recipients_override=None) -> list[int]:
    officer = db.get(User, alert.officer_id)
    if recipients_override is not None:
        profiles = recipients_override
    else:
        profiles = resolve(db, alert.targeting_filters, officer.officer_profile.jurisdiction)["profiles"]
    if not profiles:
        raise AlertError(409, "NO_ELIGIBLE_FARMERS", "No eligible farmers match this audience; nothing was published.")
    prev = alert.status
    res = db.execute(update(BroadcastAlert)
                     .where(BroadcastAlert.id == alert.id, BroadcastAlert.status == prev)
                     .values(status="published", published_at=now, updated_at=now))
    if res.rowcount != 1:
        db.rollback()
        raise AlertError(409, "STATE_CHANGED", "This alert was changed by another request. Refresh and try again.")
    for p in profiles:
        db.add(AlertRecipient(alert_id=alert.id, farmer_id=p.user_id, district=p.district, crops=list(p.active_crops or []), created_at=now))
    _audit(db, alert, actor_id, "published", prev, "published",
           details={"recipient_count": len(profiles), "filters": alert.targeting_filters})
    db.flush()
    return [p.user_id for p in profiles]


def publish(db, officer, alert_id, body, now=None) -> tuple[BroadcastAlert, bool, list[int]]:
    """Idempotent: publishing an already-published alert returns it unchanged."""
    now = now or utcnow()
    alert = get_own(db, officer, alert_id)
    if alert.status == "published":
        return alert, False, []
    if not body.confirm:
        raise AlertError(422, "CONFIRMATION_REQUIRED", "Confirm the preview before publishing.")
    if alert.status != "draft":
        raise AlertError(409, "INVALID_TRANSITION", f"A {alert.status} alert cannot be published.")
    if alert.origin == "weather_assisted" and not body.confirm_reviewed_weather_draft:
        raise AlertError(422, "REVIEW_REQUIRED", "Confirm you have reviewed this forecast-based draft before publishing.")
    if as_utc(alert.expires_at) <= now:
        raise AlertError(422, "EXPIRY_IN_PAST", "Expiry time has passed; update the draft first.")
    ids = _publish_now(db, alert, officer.id, now)
    db.commit()
    db.refresh(alert)
    return alert, True, ids


def schedule(db, officer, alert_id, body, now=None):
    now = now or utcnow()
    alert = get_own(db, officer, alert_id)
    if not body.confirm:
        raise AlertError(422, "CONFIRMATION_REQUIRED", "Confirm the preview before scheduling.")
    if alert.status == "scheduled" and as_utc(alert.scheduled_at) == body.scheduled_at:
        return alert
    if alert.status != "draft":
        raise AlertError(409, "INVALID_TRANSITION", f"A {alert.status} alert cannot be scheduled.")
    if body.scheduled_at <= now:
        raise AlertError(422, "SCHEDULE_IN_PAST", "Scheduled time must be in the future.")
    if as_utc(alert.expires_at) <= body.scheduled_at:
        raise AlertError(422, "EXPIRY_BEFORE_PUBLICATION", "Expiry must be after the scheduled publication time.")
    if alert.origin == "weather_assisted":
        raise AlertError(422, "REVIEW_REQUIRED", "Forecast-based drafts must be reviewed and published directly, not scheduled.")
    alert.status, alert.scheduled_at, alert.updated_at = "scheduled", body.scheduled_at, now
    _audit(db, alert, officer.id, "scheduled", "draft", "scheduled", details={"scheduled_at": iso(body.scheduled_at)})
    db.commit()
    return alert


def cancel(db, officer, alert_id, reason):
    alert = get_own(db, officer, alert_id)
    if alert.status != "scheduled":
        raise AlertError(409, "INVALID_TRANSITION", "Only scheduled alerts can be cancelled.")
    alert.status, alert.updated_at = "cancelled", utcnow()
    _audit(db, alert, officer.id, "cancelled", "scheduled", "cancelled", reason)
    db.commit()
    return alert


def _recipient_ids(db, alert_id) -> list[int]:
    return list(db.scalars(select(AlertRecipient.farmer_id).where(AlertRecipient.alert_id == alert_id)))


def revoke(db, officer, alert_id, reason):
    alert = get_own(db, officer, alert_id)
    if alert.status == "revoked":
        return alert, []
    if alert.status != "published":
        raise AlertError(409, "INVALID_TRANSITION", "Only published alerts can be revoked.")
    now = utcnow()
    alert.status, alert.revoked_at, alert.revoke_reason, alert.updated_at = "revoked", now, reason, now
    _audit(db, alert, officer.id, "revoked", "published", "revoked", reason)
    db.commit()
    return alert, _recipient_ids(db, alert.id)


def extend(db, officer, alert_id, body):
    alert = get_own(db, officer, alert_id)
    if alert.status != "published":
        raise AlertError(409, "INVALID_TRANSITION", "Only active published alerts can be extended.")
    old = as_utc(alert.expires_at)
    if body.expires_at <= old:
        raise AlertError(422, "NOT_AN_EXTENSION", "The new expiry must be later than the current expiry.")
    alert.expires_at, alert.updated_at = body.expires_at, utcnow()
    _audit(db, alert, officer.id, "extended", "published", "published", body.reason,
           {"previous_expires_at": iso(old), "new_expires_at": iso(body.expires_at)})
    db.commit()
    return alert, _recipient_ids(db, alert.id)


def correct(db, officer, alert_id, body, known_crops):
    """Supersede a published alert with a corrected version sent to the same recipients."""
    old = get_own(db, officer, alert_id)
    if not body.confirm:
        raise AlertError(422, "CONFIRMATION_REQUIRED", "Confirm the correction before publishing.")
    if old.status != "published":
        raise AlertError(409, "INVALID_TRANSITION", "Only published alerts can be corrected.")
    if body.alert.expires_at <= utcnow():
        raise AlertError(422, "EXPIRY_IN_PAST", "Expiry time must be in the future.")
    new = BroadcastAlert(officer_id=officer.id, status="draft", origin=old.origin, weather_basis=old.weather_basis, version=old.version + 1,
                         supersedes_id=old.id, correction_note=body.correction_note)
    _apply_content(new, body.alert, known_crops, officer.officer_profile.jurisdiction)
    new.targeting_filters = old.targeting_filters  # same audience as the alert being corrected
    db.add(new)
    db.flush()
    now = utcnow()
    old.status, old.updated_at = "superseded", now
    _audit(db, old, officer.id, "superseded", "published", "superseded", body.correction_note, {"replaced_by": new.id})
    _audit(db, new, officer.id, "created", None, "draft", details={"correction_of": old.id})
    profiles = [db.get(FarmerProfile, fid) for fid in _recipient_ids(db, old.id)]
    ids = _publish_now(db, new, officer.id, now, recipients_override=[p for p in profiles if p])
    db.commit()
    return new, ids


def duplicate(db, officer, alert_id):
    src = get_own(db, officer, alert_id)
    now = utcnow()
    copy = BroadcastAlert(officer_id=officer.id, status="draft", title=src.title, category=src.category,
                          description=src.description, recommended_action=src.recommended_action, severity=src.severity,
                          targeting_filters=src.targeting_filters, source_name=src.source_name, source_url=src.source_url,
                          expires_at=max(as_utc(src.expires_at), now + timedelta(days=1)),
                          requires_acknowledgement=src.requires_acknowledgement, is_test=src.is_test, origin="manual",
                          translations=[AlertTranslation(language=t.language, title=t.title, message=t.message,
                                                         recommended_action=t.recommended_action) for t in src.translations])
    db.add(copy)
    db.flush()
    _audit(db, copy, officer.id, "created", None, "draft", details={"duplicated_from": src.id})
    db.commit()
    return copy


# ---------------------------------------------------------------- scheduler
def tick(db: DbSession, now: datetime | None = None) -> dict:
    """Publish due scheduled alerts and expire ended ones. Returns farmer ids to notify per event."""
    now = now or utcnow()
    notify: list[tuple[list[int], dict]] = []
    published = expired = 0
    due = db.scalars(select(BroadcastAlert).where(BroadcastAlert.status == "scheduled",
                                                  BroadcastAlert.scheduled_at <= now)).all()
    for alert in due:
        if as_utc(alert.expires_at) <= now:
            alert.status = "expired"
            _audit(db, alert, None, "expired", "scheduled", "expired", "Expiry passed before scheduled publication")
            db.commit()
            continue
        try:
            ids = _publish_now(db, alert, None, now)
            db.commit()
            published += 1
            notify.append((ids, {"type": "alert.published", "alert_id": alert.id}))
        except AlertError as e:
            db.rollback()
            alert = db.get(BroadcastAlert, alert.id)
            if e.code == "NO_ELIGIBLE_FARMERS":
                alert.status = "cancelled"
                _audit(db, alert, None, "cancelled", "scheduled", "cancelled", "No eligible farmers at scheduled publication time")
                db.commit()
    ended = db.scalars(select(BroadcastAlert).where(BroadcastAlert.status == "published",
                                                    BroadcastAlert.expires_at <= now)).all()
    for alert in ended:
        alert.status, alert.updated_at = "expired", now
        _audit(db, alert, None, "expired", "published", "expired")
        db.commit()
        expired += 1
        notify.append((_recipient_ids(db, alert.id), {"type": "alert.expired", "alert_id": alert.id}))
    return {"published": published, "expired": expired, "notify": notify}


# ---------------------------------------------------------------- serialisation
def target_summary(f: dict, jurisdiction: dict) -> str:
    if f.get("audience") == "all":
        d = jurisdiction.get("districts")
        return f"All farmers in {', '.join(d) + ', ' if d else ''}{jurisdiction.get('state')}"
    parts = [", ".join(f[k]) for k in ("villages", "districts", "states") if f.get(k)]
    if f.get("region_ids"):
        parts.append("region: " + ", ".join(f["region_ids"]))
    return "; ".join(parts) or jurisdiction.get("state", "")


def officer_view(db, alert: BroadcastAlert, with_counts=True) -> dict:
    out = {
        "id": alert.id, "status": alert.status, "title": alert.title, "category": alert.category,
        "description": alert.description, "recommended_action": alert.recommended_action, "severity": alert.severity,
        "targeting": alert.targeting_filters, "source_name": alert.source_name, "source_url": alert.source_url,
        "scheduled_at": iso(alert.scheduled_at), "published_at": iso(alert.published_at), "expires_at": iso(alert.expires_at),
        "revoked_at": iso(alert.revoked_at), "revoke_reason": alert.revoke_reason,
        "requires_acknowledgement": alert.requires_acknowledgement, "is_test": alert.is_test, "origin": alert.origin,
        "weather_basis": alert.weather_basis, "version": alert.version, "supersedes_id": alert.supersedes_id,
        "correction_note": alert.correction_note, "created_at": iso(alert.created_at), "updated_at": iso(alert.updated_at),
        "translations": {t.language: {"title": t.title, "message": t.message, "recommended_action": t.recommended_action,
                                      "review_status": t.review_status} for t in alert.translations},
        "attachment": {"name": alert.attachment_name, "mime": alert.attachment_mime} if alert.attachment_path else None,
        "target_summary": target_summary(alert.targeting_filters, alert.officer.officer_profile.jurisdiction),
    }
    if with_counts:
        out["counts"] = recipient_counts(db, [alert.id]).get(alert.id, _zero())
    return out


def _zero():
    return {"recipients": 0, "delivered": 0, "viewed": 0, "acknowledged": 0, "unread": 0, "dismissed": 0}


def recipient_counts(db, alert_ids: list[int]) -> dict[int, dict]:
    if not alert_ids:
        return {}
    R = AlertRecipient
    rows = db.execute(select(R.alert_id, func.count(), func.count(R.delivered_at), func.count(R.read_at),
                             func.count(R.acknowledged_at), func.count(R.dismissed_at))
                      .where(R.alert_id.in_(alert_ids)).group_by(R.alert_id)).all()
    return {a: {"recipients": n, "delivered": d, "viewed": v, "acknowledged": k, "unread": n - v, "dismissed": x}
            for a, n, d, v, k, x in rows}


def pick_language(alert: BroadcastAlert, lang: str) -> dict:
    tr = {t.language: t for t in alert.translations}
    if lang != "en" and lang in tr:
        t = tr[lang]
        return {"language": lang, "title": t.title, "description": t.message, "recommended_action": t.recommended_action,
                "fallback": False}
    return {"language": "en", "title": alert.title, "description": alert.description,
            "recommended_action": alert.recommended_action, "fallback": lang != "en"}


def farmer_view(alert: BroadcastAlert, rec: AlertRecipient, lang: str, now: datetime) -> dict:
    officer = alert.officer
    versions = {"en": {"title": alert.title, "description": alert.description, "recommended_action": alert.recommended_action}}
    versions.update({t.language: {"title": t.title, "description": t.message, "recommended_action": t.recommended_action}
                     for t in alert.translations})
    active = alert.status == "published" and as_utc(alert.expires_at) > now
    can_dismiss = active and alert.severity != "critical" and (not alert.requires_acknowledgement or rec.acknowledged_at is not None)
    return {
        "id": alert.id, "status": alert.status if alert.status != "published" or active else "expired", "active": active,
        "category": alert.category, "severity": alert.severity, "is_test": alert.is_test,
        "content": pick_language(alert, lang), "versions": versions,
        "issuing_officer": {"name": officer.name, "designation": officer.officer_profile.designation},
        "target_summary": target_summary(alert.targeting_filters, officer.officer_profile.jurisdiction),
        "crops": alert.targeting_filters.get("crops", []),
        "published_at": iso(alert.published_at), "expires_at": iso(alert.expires_at),
        "source_name": alert.source_name, "source_url": alert.source_url,
        "requires_acknowledgement": alert.requires_acknowledgement,
        "read_at": iso(rec.read_at), "acknowledged_at": iso(rec.acknowledged_at), "dismissed_at": iso(rec.dismissed_at),
        "can_dismiss": can_dismiss, "version": alert.version, "correction_note": alert.correction_note,
        "origin": alert.origin, "weather_basis": alert.weather_basis,
        "revoked_at": iso(alert.revoked_at), "revoke_reason": alert.revoke_reason,
        "has_attachment": bool(alert.attachment_path),
    }


# ---------------------------------------------------------------- farmer side
def _rec(db, farmer_id, alert_id) -> tuple[BroadcastAlert, AlertRecipient]:
    rec = db.scalar(select(AlertRecipient).where(AlertRecipient.alert_id == alert_id, AlertRecipient.farmer_id == farmer_id))
    if rec is None:  # 404, not 403: do not reveal alerts outside the farmer's audience
        raise AlertError(404, "ALERT_NOT_FOUND", "Alert not found.")
    return db.get(BroadcastAlert, alert_id), rec


def farmer_list(db, farmer: User, *, scope="active", read=None, category=None, q=None, page=1, page_size=20, now=None) -> dict:
    now = now or utcnow()
    lang = farmer.farmer_profile.preferred_language if farmer.farmer_profile else "en"
    A, R = BroadcastAlert, AlertRecipient
    stmt = select(A, R).join(R, R.alert_id == A.id).where(R.farmer_id == farmer.id)
    if scope == "active":
        stmt = stmt.where(A.status == "published", A.expires_at > now, R.dismissed_at.is_(None))
    if read == "unread":
        stmt = stmt.where(R.read_at.is_(None))
    elif read == "read":
        stmt = stmt.where(R.read_at.is_not(None))
    if category:
        stmt = stmt.where(A.category == category)
    rows = db.execute(stmt.order_by(A.published_at.desc())).all()
    items = [farmer_view(a, r, lang, now) for a, r in rows]
    if q:
        ql = q.casefold()
        items = [i for i in items if any(ql in (v.get("title", "") + " " + v.get("description", "")).casefold()
                                         for v in i["versions"].values())]
    severity_rank = {"critical": 0, "warning": 1, "advisory": 2, "information": 3}
    if scope == "active":
        items.sort(key=lambda i: (severity_rank[i["severity"]], -(datetime.fromisoformat(i["published_at"].replace("Z", "+00:00")).timestamp())))
    total = len(items)
    start = (page - 1) * page_size
    withdrawn = []
    if scope == "active":
        since = now - timedelta(days=WITHDRAWN_NOTICE_DAYS)
        wrows = db.execute(select(A).join(R, R.alert_id == A.id).where(
            R.farmer_id == farmer.id, A.status.in_(("revoked", "superseded")), A.updated_at >= since)).scalars().all()
        for a in wrows:
            replaced = db.scalar(select(A.id).where(A.supersedes_id == a.id)) if a.status == "superseded" else None
            withdrawn.append({"id": a.id, "status": a.status, "title": pick_language(a, lang)["title"],
                              "reason": a.revoke_reason, "replaced_by": replaced, "at": iso(a.revoked_at or a.updated_at)})
    return {"items": items[start:start + page_size], "total": total, "page": page, "page_size": page_size,
            "withdrawn": withdrawn, "server_time": iso(now)}


def unread_count(db, farmer, now=None) -> dict:
    now = now or utcnow()
    A, R = BroadcastAlert, AlertRecipient
    base = select(func.count()).select_from(R).join(A, A.id == R.alert_id).where(
        R.farmer_id == farmer.id, A.status == "published", A.expires_at > now, R.dismissed_at.is_(None))
    unread = db.scalar(base.where(R.read_at.is_(None)))
    critical = db.scalar(base.where(A.severity == "critical", R.acknowledged_at.is_(None)))
    return {"unread": unread, "critical_unacknowledged": critical}


def farmer_get(db, farmer, alert_id, now=None):
    alert, rec = _rec(db, farmer.id, alert_id)
    return farmer_view(alert, rec, farmer.farmer_profile.preferred_language if farmer.farmer_profile else "en", now or utcnow())


def mark_read(db, farmer, alert_id):
    alert, rec = _rec(db, farmer.id, alert_id)
    if rec.read_at is None:
        rec.read_at = utcnow()
        rec.delivered_at = rec.delivered_at or rec.read_at
        db.commit()
    return rec


def acknowledge(db, farmer, alert_id) -> tuple[AlertRecipient, bool]:
    alert, rec = _rec(db, farmer.id, alert_id)
    if rec.acknowledged_at is not None:
        return rec, False   # duplicate acknowledgement: no change, original time kept
    if alert.status != "published" or as_utc(alert.expires_at) <= utcnow():
        raise AlertError(409, "ALERT_NOT_ACTIVE", "This alert is no longer active and cannot be acknowledged.")
    now = utcnow()
    rec.acknowledged_at = now
    rec.read_at = rec.read_at or now
    rec.delivered_at = rec.delivered_at or now
    db.commit()
    return rec, True


def dismiss(db, farmer, alert_id):
    alert, rec = _rec(db, farmer.id, alert_id)
    view = farmer_view(alert, rec, "en", utcnow())
    if rec.dismissed_at:
        return rec
    if not view["can_dismiss"]:
        raise AlertError(409, "DISMISS_NOT_PERMITTED",
                         "Critical alerts, and alerts that need acknowledgement, stay in your feed until they expire or are acknowledged.")
    rec.dismissed_at = utcnow()
    rec.read_at = rec.read_at or rec.dismissed_at
    db.commit()
    return rec


def read_all(db, farmer, now=None) -> int:
    now = now or utcnow()
    A, R = BroadcastAlert, AlertRecipient
    ids = db.scalars(select(R.id).join(A, A.id == R.alert_id).where(
        R.farmer_id == farmer.id, R.read_at.is_(None), A.status == "published", A.expires_at > now)).all()
    if ids:
        db.execute(update(R).where(R.id.in_(ids)).values(read_at=now))
        db.execute(update(R).where(R.id.in_(ids), R.delivered_at.is_(None)).values(delivered_at=now))
        db.commit()
    return len(ids)


def mark_delivered(db, farmer, alert_ids: list[int]) -> int:
    R = AlertRecipient
    res = db.execute(update(R).where(R.farmer_id == farmer.id, R.alert_id.in_(alert_ids), R.delivered_at.is_(None))
                     .values(delivered_at=utcnow()))
    db.commit()
    return res.rowcount


def add_feedback(db, farmer, alert_id, body) -> tuple[AlertFeedback, bool]:
    alert, rec = _rec(db, farmer.id, alert_id)
    if alert.status not in ("published", "expired"):
        raise AlertError(409, "ALERT_NOT_ACTIVE", "This alert was withdrawn; feedback is closed.")
    if body.type != "observation":
        existing = db.scalar(select(AlertFeedback).where(AlertFeedback.alert_id == alert_id,
                                                         AlertFeedback.farmer_id == farmer.id, AlertFeedback.type == body.type))
        if existing:
            if body.description and body.description != existing.description:
                existing.description = body.description
                db.commit()
            return existing, False
    p = farmer.farmer_profile
    fb = AlertFeedback(alert_id=alert_id, farmer_id=farmer.id, type=body.type, description=body.description,
                       district=p.district if p else None, village=p.village if p else None,
                       follow_up_status="pending" if body.type in FOLLOW_UP_TYPES else "none",
                       review_status="unverified" if body.type == "observation" else None)
    db.add(fb)
    db.commit()
    return fb, True


# ---------------------------------------------------------------- officer stats & analytics
def statistics(db, officer, now=None) -> dict:
    now = now or utcnow()
    A, R = BroadcastAlert, AlertRecipient
    mine = db.scalars(select(A).where(A.officer_id == officer.id)).all()
    active = [a for a in mine if a.status == "published" and as_utc(a.expires_at) > now]
    eligible, unconfirmed = farmers_in_jurisdiction(db, officer.officer_profile.jurisdiction)
    ids = [a.id for a in mine if a.published_at is not None]
    counts = recipient_counts(db, ids)
    tot = Counter()
    for c in counts.values():
        tot.update(c)
    active_unread = sum(counts.get(a.id, _zero())["unread"] for a in active)
    return {
        "total_published": len(ids), "active": len(active),
        "critical_active": sum(1 for a in active if a.severity == "critical"),
        "scheduled": sum(1 for a in mine if a.status == "scheduled"),
        "expired": sum(1 for a in mine if a.status == "expired" or (a.status == "published" and as_utc(a.expires_at) <= now)),
        "revoked": sum(1 for a in mine if a.status == "revoked"),
        "drafts": sum(1 for a in mine if a.status == "draft"),
        "eligible_farmers": len(eligible), "farmers_unconfirmed_location": unconfirmed,
        "inbox_records": tot["recipients"], "delivered": tot["delivered"], "viewed": tot["viewed"],
        "acknowledged": tot["acknowledged"], "unread_active": active_unread,
        "pending_follow_ups": db.scalar(select(func.count()).select_from(AlertFeedback).join(A, A.id == AlertFeedback.alert_id)
                                        .where(A.officer_id == officer.id, AlertFeedback.follow_up_status == "pending")),
        "computed_at": iso(now),
    }


def _engagement(rows) -> list[dict]:
    agg = defaultdict(Counter)
    for key, rec in rows:
        agg[key].update({"recipients": 1, "delivered": rec.delivered_at is not None, "viewed": rec.read_at is not None,
                         "acknowledged": rec.acknowledged_at is not None})
    return [{"key": k or "unknown", **{m: v[m] for m in ("recipients", "delivered", "viewed", "acknowledged")}}
            for k, v in sorted(agg.items(), key=lambda kv: -kv[1]["recipients"])]


def feedback_summary(db, alert_ids: list[int]) -> dict:
    if not alert_ids:
        return {"by_type": {}, "by_district": [], "pending_follow_ups": 0, "resolved_follow_ups": 0}
    F = AlertFeedback
    rows = db.scalars(select(F).where(F.alert_id.in_(alert_ids))).all()
    by_district = defaultdict(Counter)
    for f in rows:
        by_district[f.district or "unknown"][f.type] += 1
    return {"by_type": dict(Counter(f.type for f in rows)),
            "by_district": [{"district": d, **c} for d, c in by_district.items()],
            "pending_follow_ups": sum(1 for f in rows if f.follow_up_status == "pending"),
            "resolved_follow_ups": sum(1 for f in rows if f.follow_up_status == "resolved")}


def alert_analytics(db, officer, alert_id) -> dict:
    alert = get_own(db, officer, alert_id)
    recs = db.scalars(select(AlertRecipient).where(AlertRecipient.alert_id == alert.id)).all()
    c = recipient_counts(db, [alert.id]).get(alert.id, _zero())
    n = c["recipients"]
    return {
        "alert_id": alert.id, "status": alert.status,
        "funnel": {"published_inbox_records": n, "delivered_to_app": c["delivered"], "viewed": c["viewed"],
                   "acknowledged": c["acknowledged"], "unread": c["unread"]},
        "read_pct": round(100 * c["viewed"] / n, 1) if n else None,
        "ack_pct": round(100 * c["acknowledged"] / n, 1) if n else None,
        "by_district": _engagement((r.district, r) for r in recs),
        "by_crop": _engagement((crop, r) for r in recs for crop in (r.crops or ["none listed"])),
        "feedback": feedback_summary(db, [alert.id]),
        "definitions": DEFINITIONS,
    }


DEFINITIONS = {
    "published_inbox_records": "Farmers whose inbox received the alert at publication (recipient snapshot).",
    "delivered_to_app": "The farmer's AgriSmart app fetched and displayed the alert (reported by the device).",
    "viewed": "The farmer opened the alert or marked it as read.",
    "acknowledged": "The farmer pressed 'Acknowledge'.",
    "note": "An inbox record is not proof that the farmer saw the alert. No SMS, WhatsApp, e-mail or push delivery is used.",
}


def overview_analytics(db, officer, now=None) -> dict:
    now = now or utcnow()
    A, R = BroadcastAlert, AlertRecipient
    alerts = db.scalars(select(A).where(A.officer_id == officer.id)).all()
    published = [a for a in alerts if a.published_at is not None]
    ids = [a.id for a in published]
    recs = db.scalars(select(R).where(R.alert_id.in_(ids))).all() if ids else []
    timeline = Counter(as_utc(a.published_at).astimezone(IST).date().isoformat() for a in published)
    return {
        "by_category": dict(Counter(a.category for a in published)),
        "by_severity": dict(Counter(a.severity for a in published)),
        "by_status": dict(Counter(a.status for a in alerts)),
        "timeline": [{"date": d, "published": n} for d, n in sorted(timeline.items())],
        "by_district": _engagement((r.district, r) for r in recs),
        "by_crop": _engagement((crop, r) for r in recs for crop in (r.crops or ["none listed"])),
        "feedback": feedback_summary(db, ids),
        "definitions": DEFINITIONS, "computed_at": iso(now),
    }


def officer_feedback(db, officer, status=None) -> list[dict]:
    F, A = AlertFeedback, BroadcastAlert
    stmt = select(F, A).join(A, A.id == F.alert_id).where(A.officer_id == officer.id)
    if status:
        stmt = stmt.where(F.follow_up_status == status)
    out = []
    for f, a in db.execute(stmt.order_by(F.created_at.desc())).all():
        item = {"id": f.id, "alert_id": a.id, "alert_title": a.title, "type": f.type, "description": f.description,
                "district": f.district, "village": f.village, "follow_up_status": f.follow_up_status,
                "review_status": f.review_status, "officer_note": f.officer_note, "created_at": iso(f.created_at),
                "resolved_at": iso(f.resolved_at), "farmer_ref": f"F-{f.farmer_id:04d}"}
        if f.type == "need_assistance":  # farmer was told their name is shared when asking for help
            item["farmer_name"] = db.get(User, f.farmer_id).name
        out.append(item)
    return out


def update_feedback(db, officer, fid, body):
    f = db.get(AlertFeedback, fid)
    if f is None or db.get(BroadcastAlert, f.alert_id).officer_id != officer.id:
        raise AlertError(404, "FEEDBACK_NOT_FOUND", "Feedback not found.")
    if body.review_status and f.type != "observation":
        raise AlertError(422, "NOT_AN_OBSERVATION", "Only observations have a review status.")
    if body.follow_up_status:
        f.follow_up_status = body.follow_up_status
        if body.follow_up_status == "resolved":
            f.resolved_by, f.resolved_at = officer.id, utcnow()
    if body.review_status:
        f.review_status = body.review_status
    if body.officer_note is not None:
        f.officer_note = body.officer_note
    db.commit()
    return f


def audit_history(db, officer, alert_id) -> list[dict]:
    get_own(db, officer, alert_id)
    rows = db.scalars(select(AlertAuditLog).where(AlertAuditLog.alert_id == alert_id).order_by(AlertAuditLog.id)).all()
    return [{"action": r.action, "timestamp": iso(r.timestamp), "actor_id": r.actor_id,
             "actor": "system scheduler" if r.actor_id is None else db.get(User, r.actor_id).name,
             "previous_status": r.previous_status, "new_status": r.new_status, "reason": r.reason, "details": r.details}
            for r in rows]
