"""Officer broadcast alerts: auth, targeting, lifecycle, delivery records, analytics, feedback.

Scenario numbers refer to the broadcast brief (section 17).
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from backend.broadcast import service as svc
from backend.broadcast.models import AlertRecipient, BroadcastAlert, User, utcnow
from backend.main import create_app

OFFICER = "officer.test@agrismart.local"
OFFICER_TG = "officer.warangal.test@agrismart.local"
FA, FB, FC = "farmer.a.test@agrismart.local", "farmer.b.test@agrismart.local", "farmer.c.test@agrismart.local"
FD = "farmer.d.test@agrismart.local"   # rice, Visakhapatnam: outside the test officer's jurisdiction


def iso(dt):
    return dt.astimezone(timezone.utc).isoformat()


def login(client, email) -> dict:
    r = client.post("/api/auth/demo-login", json={"email": email})
    assert r.status_code == 200, r.text
    token = r.cookies.get("agrismart_session") or client.cookies.get("agrismart_session")
    client.cookies.clear()
    return {"Authorization": f"Bearer {token}"}


def bearer_from(resp, client) -> dict:
    token = resp.cookies.get("agrismart_session") or client.cookies.get("agrismart_session")
    client.cookies.clear()
    return {"Authorization": f"Bearer {token}"}


def alert_body(**over):
    body = {
        "client_request_id": None,
        "title": "TEST: Brown planthopper watch for paddy",
        "category": "pest_warning",
        "description": "TEST MESSAGE. Brown planthopper activity has been reported in nearby fields.",
        "recommended_action": "Inspect the base of paddy plants; contact your Agricultural Extension Officer before spraying.",
        "severity": "warning",
        "targeting": {"audience": "filtered", "districts": ["Srikakulam"], "crops": ["rice"]},
        "translations": {"te": {"title": "పరీక్ష: వరిలో దోమపోటు హెచ్చరిక",
                                "message": "పరీక్ష సందేశం. సమీప పొలాల్లో దోమపోటు కనిపించింది.",
                                "recommended_action": "మొక్కల అడుగు భాగాన్ని పరిశీలించండి; పిచికారీకి ముందు వ్యవసాయ అధికారిని సంప్రదించండి."}},
        "source_name": "District Agriculture Office (test)",
        "source_url": "https://example.org/test-advisory",
        "expires_at": iso(utcnow() + timedelta(days=2)),
        "requires_acknowledgement": True,
        "is_test": True,
    }
    body.update(over)
    return body


@pytest.fixture
def app_client(client_factory):
    return client_factory()


@pytest.fixture
def H(app_client):
    return {k: login(app_client, e) for k, e in
            {"officer": OFFICER, "officer_tg": OFFICER_TG, "a": FA, "b": FB, "c": FC, "d": FD}.items()}


def create_and_publish(c, H, **over):
    r = c.post("/api/officer/alerts", json=alert_body(**over), headers=H["officer"])
    assert r.status_code == 201, r.text
    aid = r.json()["alert"]["id"]
    r = c.post(f"/api/officer/alerts/{aid}/publish", json={"confirm": True}, headers=H["officer"])
    assert r.status_code == 200, r.text
    return aid


def feed(c, h, **params):
    r = c.get("/api/farmer/alerts", params=params, headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def ids(c, h):
    return [i["id"] for i in feed(c, h)["items"]]


# ---------------------------------------------------------------- auth & roles
def test_password_login_and_session(app_client):
    c = app_client
    r = c.post("/api/auth/register", json={"name": "New Farmer", "email": "new@example.org", "password": "longpassword1"})
    assert r.status_code == 201 and r.json()["user"]["role"] == "farmer"
    c.cookies.clear()
    assert c.post("/api/auth/login", json={"email": "new@example.org", "password": "wrong"}).status_code == 401
    r = c.post("/api/auth/login", json={"email": "NEW@example.org", "password": "longpassword1"})
    assert r.status_code == 200
    c.cookies.set("agrismart_session", r.cookies.get("agrismart_session") or c.cookies.get("agrismart_session"))
    assert c.get("/api/auth/me").json()["user"]["email"] == "new@example.org"
    # cookie-authenticated writes need the client header (CSRF guard)
    assert c.post("/api/auth/logout").status_code == 403
    assert c.post("/api/auth/logout", headers={"X-AgriSmart-Client": "web"}).status_code == 200
    assert c.get("/api/auth/me").status_code == 401


def test_register_cannot_create_officer(app_client):
    r = app_client.post("/api/auth/register", json={"name": "X", "email": "x@example.org", "password": "longpassword1", "role": "officer"})
    assert r.status_code == 422  # unknown field rejected; there is no way to self-assign a role


def test_passwords_are_hashed(app_client):
    with app_client.app.state.db.session() as db:
        u = db.query(User).filter_by(email=FA).one()
        assert u.password_hash.startswith("scrypt$")


def test_demo_login_disabled_in_production(tmp_path):
    from fastapi.testclient import TestClient
    from backend.tests.conftest import make_settings
    s = make_settings(tmp_path)
    s.app_env = "production"
    s.demo_seed_on_startup = False
    with TestClient(create_app(s)) as c:
        assert c.get("/api/auth/demo-accounts").json() == {"enabled": False, "accounts": []}
        assert c.post("/api/auth/demo-login", json={"email": FA}).status_code == 404


def test_9_farmer_cannot_publish(app_client, H):
    c = app_client
    assert c.post("/api/officer/alerts", json=alert_body(), headers=H["a"]).status_code == 403
    aid = c.post("/api/officer/alerts", json=alert_body(), headers=H["officer"]).json()["alert"]["id"]
    r = c.post(f"/api/officer/alerts/{aid}/publish", json={"confirm": True}, headers=H["a"])
    assert r.status_code == 403 and r.json()["error"]["code"] == "FORBIDDEN_ROLE"


def test_10_farmer_cannot_access_analytics(app_client, H):
    c = app_client
    aid = create_and_publish(c, H)
    for path in ("/api/officer/alerts/statistics", "/api/officer/analytics", f"/api/officer/alerts/{aid}/analytics",
                 "/api/officer/feedback"):
        assert c.get(path, headers=H["a"]).status_code == 403
    assert c.get("/api/officer/alerts/statistics").status_code == 401


def test_11_officer_cannot_target_other_jurisdiction(app_client, H):
    c = app_client
    r = c.post("/api/officer/alerts", json=alert_body(targeting={"audience": "filtered", "districts": ["Warangal"]}), headers=H["officer"])
    assert r.status_code == 403 and r.json()["error"]["code"] == "OUT_OF_JURISDICTION"
    r = c.post("/api/officer/alerts", json=alert_body(targeting={"audience": "filtered", "states": ["Telangana"]}), headers=H["officer"])
    assert r.status_code == 403
    # the Telangana officer's "all farmers" reaches nobody in Andhra Pradesh
    r = c.post("/api/officer/alerts/preview", json=alert_body(targeting={"audience": "all"}), headers=H["officer_tg"])
    assert r.status_code == 200 and r.json()["eligible_count"] == 0
    # an officer cannot read or publish another officer's alert
    aid = c.post("/api/officer/alerts", json=alert_body(), headers=H["officer"]).json()["alert"]["id"]
    assert c.get(f"/api/officer/alerts/{aid}", headers=H["officer_tg"]).status_code == 404
    assert c.post(f"/api/officer/alerts/{aid}/publish", json={"confirm": True}, headers=H["officer_tg"]).status_code == 404


def test_unverified_officer_cannot_publish(app_client, H):
    c = app_client
    with c.app.state.db.session() as db:
        u = db.query(User).filter_by(email=OFFICER).one()
        u.officer_profile.verification_status = "pending"
        db.commit()
    aid = c.post("/api/officer/alerts", json=alert_body(), headers=H["officer"]).json()["alert"]["id"]
    r = c.post(f"/api/officer/alerts/{aid}/publish", json={"confirm": True}, headers=H["officer"])
    assert r.status_code == 403 and r.json()["error"]["code"] == "OFFICER_NOT_VERIFIED"


# ---------------------------------------------------------------- creation & validation
def test_1_2_create_and_draft(app_client, H):
    c = app_client
    r = c.post("/api/officer/alerts", json=alert_body(), headers=H["officer"])
    assert r.status_code == 201
    a = r.json()["alert"]
    assert a["status"] == "draft" and a["translations"]["te"]["review_status"] == "officer_entered"
    r = c.patch(f"/api/officer/alerts/{a['id']}", json=alert_body(title="TEST: Updated draft title"), headers=H["officer"])
    assert r.status_code == 200 and r.json()["alert"]["title"] == "TEST: Updated draft title"
    drafts = c.get("/api/officer/alerts", params={"status": "drafts"}, headers=H["officer"]).json()
    assert [d["id"] for d in drafts["items"]] == [a["id"]]
    assert feed(c, H["a"])["total"] == 0  # drafts reach no farmer


@pytest.mark.parametrize("over,code", [
    ({"description": ""}, "VALIDATION_ERROR"),
    ({"title": "  "}, "VALIDATION_ERROR"),
    ({"expires_at": "2026-01-01T00:00:00"}, "VALIDATION_ERROR"),               # no timezone
    ({"expires_at": iso(datetime(2020, 1, 1, tzinfo=timezone.utc))}, "EXPIRY_IN_PAST"),
    ({"severity": "extreme"}, "VALIDATION_ERROR"),
    ({"category": "rumour"}, "VALIDATION_ERROR"),
    ({"targeting": {"audience": "filtered"}}, "INVALID_AUDIENCE"),
    ({"targeting": {"audience": "all", "crops": ["rice"]}}, "INVALID_AUDIENCE"),
    ({"targeting": {"audience": "filtered", "crops": ["unobtainium"]}}, "UNKNOWN_CROP"),
    ({"targeting": {"audience": "filtered", "villages": ["Palasa"]}}, "VILLAGE_NEEDS_DISTRICT"),
    ({"source_url": "javascript:alert(1)"}, "VALIDATION_ERROR"),
])
def test_validation(app_client, H, over, code):
    r = app_client.post("/api/officer/alerts", json=alert_body(**over), headers=H["officer"])
    assert r.status_code in (403, 422) and r.json()["error"]["code"] == code, r.text


def test_schedule_validation(app_client, H):
    c = app_client
    aid = c.post("/api/officer/alerts", json=alert_body(expires_at=iso(utcnow() + timedelta(hours=2))),
                 headers=H["officer"]).json()["alert"]["id"]
    r = c.post(f"/api/officer/alerts/{aid}/schedule", json={"scheduled_at": iso(utcnow() + timedelta(hours=3)), "confirm": True}, headers=H["officer"])
    assert r.json()["error"]["code"] == "EXPIRY_BEFORE_PUBLICATION"
    r = c.post(f"/api/officer/alerts/{aid}/schedule", json={"scheduled_at": iso(utcnow() - timedelta(hours=1)), "confirm": True}, headers=H["officer"])
    assert r.json()["error"]["code"] == "SCHEDULE_IN_PAST"


def test_publish_requires_confirmation(app_client, H):
    c = app_client
    aid = c.post("/api/officer/alerts", json=alert_body(), headers=H["officer"]).json()["alert"]["id"]
    r = c.post(f"/api/officer/alerts/{aid}/publish", json={"confirm": False}, headers=H["officer"])
    assert r.json()["error"]["code"] == "CONFIRMATION_REQUIRED"


def test_zero_recipients_blocked(app_client, H):
    c = app_client
    body = alert_body(targeting={"audience": "filtered", "districts": ["Kakinada"], "crops": ["cotton"]})
    p = c.post("/api/officer/alerts/preview", json=body, headers=H["officer"]).json()
    assert p["eligible_count"] == 0 and p["warnings"][0]["code"] == "NO_ELIGIBLE_FARMERS"
    aid = c.post("/api/officer/alerts", json=body, headers=H["officer"]).json()["alert"]["id"]
    r = c.post(f"/api/officer/alerts/{aid}/publish", json={"confirm": True}, headers=H["officer"])
    assert r.status_code == 409 and r.json()["error"]["code"] == "NO_ELIGIBLE_FARMERS"
    assert c.get(f"/api/officer/alerts/{aid}", headers=H["officer"]).json()["alert"]["status"] == "draft"


# ---------------------------------------------------------------- targeting
def test_3_4_5_8_publish_combined_crop_and_district(app_client, H):
    c = app_client
    p = c.post("/api/officer/alerts/preview", json=alert_body(), headers=H["officer"]).json()
    assert p["eligible_count"] == 1 and p["by_district"] == {"Srikakulam": 1} and p["by_crop"] == {"rice": 1}
    aid = create_and_publish(c, H)
    assert ids(c, H["a"]) == [aid]           # Srikakulam + rice
    assert ids(c, H["b"]) == []              # Srikakulam but cotton
    assert ids(c, H["c"]) == []              # rice but Kakinada
    assert c.get(f"/api/farmer/alerts/{aid}", headers=H["b"]).status_code == 404
    assert c.post(f"/api/farmer/alerts/{aid}/acknowledge", headers=H["c"]).status_code == 404


def test_6_crop_only_targeting(app_client, H):
    c = app_client
    aid = create_and_publish(c, H, targeting={"audience": "filtered", "crops": ["rice"]})
    assert ids(c, H["a"]) == [aid] and ids(c, H["c"]) == [aid] and ids(c, H["b"]) == []


def test_7_district_only_targeting(app_client, H):
    c = app_client
    aid = create_and_publish(c, H, targeting={"audience": "filtered", "districts": ["srikakulam "]})
    assert ids(c, H["a"]) == [aid] and ids(c, H["b"]) == [aid] and ids(c, H["c"]) == []


def test_village_and_all_targeting(app_client, H):
    c = app_client
    aid = create_and_publish(c, H, targeting={"audience": "filtered", "districts": ["Srikakulam"], "villages": ["Palasa"]})
    assert ids(c, H["b"]) == [aid] and ids(c, H["a"]) == []
    aid2 = create_and_publish(c, H, targeting={"audience": "all"}, title="TEST: all farmers in jurisdiction")
    for k in ("a", "b", "c"):
        assert aid2 in ids(c, H[k])


def test_farmer_outside_jurisdiction_never_receives(app_client, H):
    """Farmer D grows rice like Farmer A but farms in Visakhapatnam, outside Srikakulam & Kakinada."""
    c = app_client
    p = c.post("/api/officer/alerts/preview", json=alert_body(targeting={"audience": "filtered", "crops": ["rice"]}),
               headers=H["officer"]).json()
    assert p["eligible_count"] == 2 and "Visakhapatnam" not in p["by_district"]
    a1 = create_and_publish(c, H)                                                   # Srikakulam + rice
    a2 = create_and_publish(c, H, targeting={"audience": "filtered", "crops": ["rice"]}, title="TEST: all rice farmers")
    a3 = create_and_publish(c, H, targeting={"audience": "all"}, title="TEST: all farmers in jurisdiction")
    assert ids(c, H["d"]) == []
    assert a1 in ids(c, H["a"]) and a2 in ids(c, H["a"]) and a3 in ids(c, H["a"])
    assert c.get(f"/api/farmer/alerts/{a1}", headers=H["d"]).status_code in (403, 404)


def test_unconfirmed_location_not_targeted(app_client, H):
    c = app_client
    hu = bearer_from(c.post("/api/auth/register", json={"name": "Unconfirmed", "email": "u@example.org", "password": "longpassword1"}), c)
    p = c.post("/api/officer/alerts/preview", json=alert_body(targeting={"audience": "all"}), headers=H["officer"]).json()
    assert p["eligible_count"] == 3
    bad = c.put("/api/farmer/profile", json={"state": "Andhra Pradesh", "district": "Kakinada", "confirm_location": False}, headers=hu)
    assert bad.status_code == 422
    ok = c.put("/api/farmer/profile", json={"state": "Andhra Pradesh", "district": "Kakinada", "active_crops": ["rice"],
                                            "confirm_location": True}, headers=hu)
    assert ok.status_code == 200 and ok.json()["user"]["farmer"]["location_confirmed"] is True
    p = c.post("/api/officer/alerts/preview", json=alert_body(targeting={"audience": "all"}), headers=H["officer"]).json()
    assert p["eligible_count"] == 4


# ---------------------------------------------------------------- idempotency
def test_12_duplicate_clicks(app_client, H):
    c = app_client
    body = alert_body(client_request_id="form-1234")
    r1 = c.post("/api/officer/alerts", json=body, headers=H["officer"])
    r2 = c.post("/api/officer/alerts", json=body, headers=H["officer"])
    assert r1.status_code == 201 and r2.status_code == 200 and r1.json()["alert"]["id"] == r2.json()["alert"]["id"]
    aid = r1.json()["alert"]["id"]
    p1 = c.post(f"/api/officer/alerts/{aid}/publish", json={"confirm": True}, headers=H["officer"])
    p2 = c.post(f"/api/officer/alerts/{aid}/publish", json={"confirm": True}, headers=H["officer"])
    assert p1.json()["already_published"] is False and p2.json()["already_published"] is True
    with c.app.state.db.session() as db:
        assert db.query(AlertRecipient).filter_by(alert_id=aid).count() == 1
        assert db.query(BroadcastAlert).count() == 1


# ---------------------------------------------------------------- lifecycle
def test_13_expired_alerts_disappear(app_client, H):
    c = app_client
    aid = create_and_publish(c, H)
    with c.app.state.db.session() as db:
        assert svc.tick(db, now=utcnow() + timedelta(days=3))["expired"] == 1
    assert ids(c, H["a"]) == []
    hist = feed(c, H["a"], scope="all")["items"]
    assert hist[0]["id"] == aid and hist[0]["status"] == "expired"
    assert c.post(f"/api/farmer/alerts/{aid}/acknowledge", headers=H["a"]).json()["error"]["code"] == "ALERT_NOT_ACTIVE"


def test_expiry_is_enforced_at_query_time(app_client, H):
    """Even before the scheduler sweeps, an alert past expires_at is not in the active feed."""
    c = app_client
    aid = create_and_publish(c, H)
    with c.app.state.db.session() as db:
        db.get(BroadcastAlert, aid).expires_at = utcnow() - timedelta(seconds=1)
        db.commit()
    assert ids(c, H["a"]) == []
    assert c.get("/api/farmer/alerts/unread-count", headers=H["a"]).json()["unread"] == 0


def test_14_revoked_alerts_disappear_with_notice(app_client, H):
    c = app_client
    aid = create_and_publish(c, H)
    assert c.post(f"/api/officer/alerts/{aid}/revoke", json={"reason": ""}, headers=H["officer"]).status_code == 422
    r = c.post(f"/api/officer/alerts/{aid}/revoke", json={"reason": "Issued by mistake (test)"}, headers=H["officer"])
    assert r.status_code == 200 and r.json()["alert"]["status"] == "revoked"
    f = feed(c, H["a"])
    assert f["items"] == [] and f["withdrawn"][0]["id"] == aid and f["withdrawn"][0]["reason"] == "Issued by mistake (test)"
    hist = c.get(f"/api/officer/alerts/{aid}", headers=H["officer"]).json()["history"]
    assert [h["action"] for h in hist] == ["created", "published", "revoked"]


def test_15_scheduled_publication(app_client, H):
    c = app_client
    aid = c.post("/api/officer/alerts", json=alert_body(), headers=H["officer"]).json()["alert"]["id"]
    when = utcnow() + timedelta(hours=1)
    r = c.post(f"/api/officer/alerts/{aid}/schedule", json={"scheduled_at": iso(when), "confirm": True}, headers=H["officer"])
    assert r.json()["alert"]["status"] == "scheduled"
    with c.app.state.db.session() as db:
        assert svc.tick(db, now=when - timedelta(minutes=1))["published"] == 0
    assert ids(c, H["a"]) == []
    with c.app.state.db.session() as db:
        assert svc.tick(db, now=when + timedelta(seconds=1))["published"] == 1
    assert ids(c, H["a"]) == [aid]
    hist = c.get(f"/api/officer/alerts/{aid}", headers=H["officer"]).json()["history"]
    assert hist[-1]["action"] == "published" and hist[-1]["actor"] == "system scheduler"


def test_cancel_scheduled(app_client, H):
    c = app_client
    aid = c.post("/api/officer/alerts", json=alert_body(), headers=H["officer"]).json()["alert"]["id"]
    c.post(f"/api/officer/alerts/{aid}/schedule", json={"scheduled_at": iso(utcnow() + timedelta(hours=1)), "confirm": True}, headers=H["officer"])
    r = c.post(f"/api/officer/alerts/{aid}/cancel", json={"reason": "Plans changed (test)"}, headers=H["officer"])
    assert r.json()["alert"]["status"] == "cancelled"
    with c.app.state.db.session() as db:
        assert svc.tick(db, now=utcnow() + timedelta(hours=2))["published"] == 0


def test_correction_supersedes_and_reaches_same_recipients(app_client, H):
    c = app_client
    aid = create_and_publish(c, H)
    assert c.patch(f"/api/officer/alerts/{aid}", json=alert_body(), headers=H["officer"]).json()["error"]["code"] == "NOT_EDITABLE"
    r = c.post(f"/api/officer/alerts/{aid}/correct", json={"correction_note": "Corrected the recommended action (test)", "confirm": True,
                                                          "alert": alert_body(recommended_action="Corrected: inspect fields daily.")},
               headers=H["officer"])
    assert r.status_code == 201, r.text
    new = r.json()["alert"]
    assert new["version"] == 2 and new["supersedes_id"] == aid and new["status"] == "published"
    f = feed(c, H["a"])
    assert [i["id"] for i in f["items"]] == [new["id"]] and f["withdrawn"][0]["replaced_by"] == new["id"]
    assert c.get(f"/api/officer/alerts/{aid}", headers=H["officer"]).json()["alert"]["status"] == "superseded"


def test_extend_and_duplicate(app_client, H):
    c = app_client
    aid = create_and_publish(c, H)
    later = iso(utcnow() + timedelta(days=5))
    r = c.post(f"/api/officer/alerts/{aid}/extend", json={"expires_at": later, "reason": "Pest pressure continues (test)"}, headers=H["officer"])
    assert r.status_code == 200
    hist = c.get(f"/api/officer/alerts/{aid}", headers=H["officer"]).json()["history"]
    assert hist[-1]["action"] == "extended" and hist[-1]["details"]["previous_expires_at"]
    r = c.post(f"/api/officer/alerts/{aid}/extend", json={"expires_at": iso(utcnow() + timedelta(days=1)), "reason": "shorter (test)"}, headers=H["officer"])
    assert r.json()["error"]["code"] == "NOT_AN_EXTENSION"
    d = c.post(f"/api/officer/alerts/{aid}/duplicate", headers=H["officer"]).json()["alert"]
    assert d["status"] == "draft" and d["id"] != aid and d["title"].startswith("TEST")


# ---------------------------------------------------------------- farmer receipts
def test_16_17_18_read_ack_persist_and_duplicate_ack(app_client, H):
    c = app_client
    aid = create_and_publish(c, H)
    assert c.get("/api/farmer/alerts/unread-count", headers=H["a"]).json() == {"unread": 1, "critical_unacknowledged": 0}
    c.post("/api/farmer/alerts/delivered", json={"alert_ids": [aid]}, headers=H["a"])
    assert c.post(f"/api/farmer/alerts/{aid}/read", headers=H["a"]).json()["alert"]["read_at"]
    a1 = c.post(f"/api/farmer/alerts/{aid}/acknowledge", headers=H["a"]).json()
    a2 = c.post(f"/api/farmer/alerts/{aid}/acknowledge", headers=H["a"]).json()
    assert a1["changed"] is True and a2["changed"] is False
    assert a1["alert"]["acknowledged_at"] == a2["alert"]["acknowledged_at"]
    h2 = login(c, FA)  # new login session
    item = feed(c, h2)["items"][0]
    assert item["read_at"] and item["acknowledged_at"]
    assert c.get("/api/farmer/alerts/unread-count", headers=h2).json()["unread"] == 0


def test_dismiss_rules_and_read_all(app_client, H):
    c = app_client
    crit = create_and_publish(c, H, severity="critical", requires_acknowledgement=False, title="TEST: critical")
    info = create_and_publish(c, H, severity="information", requires_acknowledgement=False, title="TEST: info")
    assert c.post(f"/api/farmer/alerts/{crit}/dismiss", headers=H["a"]).json()["error"]["code"] == "DISMISS_NOT_PERMITTED"
    assert c.post(f"/api/farmer/alerts/{info}/dismiss", headers=H["a"]).status_code == 200
    assert ids(c, H["a"]) == [crit]
    assert c.get("/api/farmer/alerts/unread-count", headers=H["a"]).json()["critical_unacknowledged"] == 1
    assert c.post("/api/farmer/alerts/read-all", headers=H["a"]).json()["marked"] == 1
    assert feed(c, H["a"], read="unread")["total"] == 0


def test_feed_filters_and_search(app_client, H):
    c = app_client
    w = create_and_publish(c, H, category="weather", title="TEST: heavy rain watch", translations={})
    p = create_and_publish(c, H, title="TEST: pest watch")
    assert [i["id"] for i in feed(c, H["a"], category="weather")["items"]] == [w]
    assert [i["id"] for i in feed(c, H["a"], q="దోమపోటు")["items"]] == [p]
    assert [i["id"] for i in feed(c, H["a"], q="heavy rain")["items"]] == [w]


def test_22_language_versions(app_client, H):
    c = app_client
    create_and_publish(c, H, targeting={"audience": "filtered", "districts": ["Srikakulam"]})
    a = feed(c, H["a"])["items"][0]          # Farmer A prefers Telugu
    assert a["content"]["language"] == "te" and a["content"]["title"].startswith("పరీక్ష") and not a["content"]["fallback"]
    b = feed(c, H["b"])["items"][0]          # Farmer B prefers English
    assert b["content"]["language"] == "en" and set(b["versions"]) == {"en", "te"}
    aid2 = create_and_publish(c, H, translations={}, title="TEST: English only")
    a2 = next(i for i in feed(c, H["a"])["items"] if i["id"] == aid2)
    assert a2["content"]["language"] == "en" and a2["content"]["fallback"] is True


def test_21_data_isolation_between_farmers(app_client, H):
    c = app_client
    aid = create_and_publish(c, H, targeting={"audience": "filtered", "districts": ["Srikakulam"], "crops": ["rice"]})
    c.post(f"/api/farmer/alerts/{aid}/read", headers=H["a"])
    assert c.get(f"/api/farmer/alerts/{aid}/feedback", headers=H["b"]).status_code == 404
    assert c.post(f"/api/farmer/alerts/{aid}/read", headers=H["b"]).status_code == 404
    assert c.post("/api/farmer/alerts/delivered", json={"alert_ids": [aid]}, headers=H["b"]).json()["marked"] == 0


def test_logout_invalidates_session(app_client):
    c = app_client
    h = login(c, FA)
    assert c.get("/api/farmer/alerts", headers=h).status_code == 200
    assert c.post("/api/auth/logout", headers=h).status_code == 200
    assert c.get("/api/farmer/alerts", headers=h).status_code == 401


# ---------------------------------------------------------------- analytics & feedback
def test_19_analytics_match_database(app_client, H):
    c = app_client
    aid = create_and_publish(c, H, targeting={"audience": "filtered", "districts": ["Srikakulam"]})   # A and B
    c.post("/api/farmer/alerts/delivered", json={"alert_ids": [aid]}, headers=H["a"])
    c.post("/api/farmer/alerts/delivered", json={"alert_ids": [aid]}, headers=H["b"])
    c.post(f"/api/farmer/alerts/{aid}/acknowledge", headers=H["a"])
    an = c.get(f"/api/officer/alerts/{aid}/analytics", headers=H["officer"]).json()
    assert an["funnel"] == {"published_inbox_records": 2, "delivered_to_app": 2, "viewed": 1, "acknowledged": 1, "unread": 1}
    assert an["read_pct"] == 50.0 and an["ack_pct"] == 50.0
    crops = {r["key"]: r for r in an["by_crop"]}
    assert crops["rice"]["acknowledged"] == 1 and crops["cotton"]["acknowledged"] == 0
    with c.app.state.db.session() as db:
        rows = db.query(AlertRecipient).filter_by(alert_id=aid).all()
        assert sum(r.acknowledged_at is not None for r in rows) == an["funnel"]["acknowledged"]
    st = c.get("/api/officer/alerts/statistics", headers=H["officer"]).json()
    assert st["total_published"] == 1 and st["active"] == 1 and st["eligible_farmers"] == 3
    assert st["inbox_records"] == 2 and st["viewed"] == 1 and st["acknowledged"] == 1 and st["unread_active"] == 1
    ov = c.get("/api/officer/analytics", headers=H["officer"]).json()
    assert ov["by_category"] == {"pest_warning": 1} and ov["timeline"][0]["published"] == 1


def test_24_feedback_reaches_officer(app_client, H):
    c = app_client
    aid = create_and_publish(c, H)
    r = c.post(f"/api/farmer/alerts/{aid}/feedback", json={"type": "need_assistance", "description": "Need help identifying the pest (test)"}, headers=H["a"])
    assert r.status_code == 201 and r.json()["feedback"]["follow_up_status"] == "pending"
    again = c.post(f"/api/farmer/alerts/{aid}/feedback", json={"type": "need_assistance"}, headers=H["a"])
    assert again.status_code == 200 and again.json()["created"] is False
    obs = c.post(f"/api/farmer/alerts/{aid}/feedback", json={"type": "observation", "description": "Hoppers seen near the canal (test)"}, headers=H["a"])
    assert obs.json()["feedback"]["review_status"] == "unverified"
    assert c.post(f"/api/farmer/alerts/{aid}/feedback", json={"type": "observation"}, headers=H["a"]).status_code == 422
    items = c.get("/api/officer/feedback", params={"status": "pending"}, headers=H["officer"]).json()["items"]
    assert {i["type"] for i in items} == {"need_assistance", "observation"}
    help_req = next(i for i in items if i["type"] == "need_assistance")
    assert help_req["farmer_name"] == "Test Farmer A" and help_req["district"] == "Srikakulam"
    assert "farmer_name" not in next(i for i in items if i["type"] == "observation")
    c.patch(f"/api/officer/feedback/{help_req['id']}", json={"follow_up_status": "resolved", "officer_note": "Called (test)"}, headers=H["officer"])
    assert c.get("/api/officer/alerts/statistics", headers=H["officer"]).json()["pending_follow_ups"] == 1
    an = c.get(f"/api/officer/alerts/{aid}/analytics", headers=H["officer"]).json()["feedback"]
    assert an["by_type"] == {"need_assistance": 1, "observation": 1} and an["resolved_follow_ups"] == 1
    assert c.get("/api/officer/feedback", headers=H["officer_tg"]).json()["items"] == []
    assert c.patch(f"/api/officer/feedback/{help_req['id']}", json={"follow_up_status": "pending"}, headers=H["officer_tg"]).status_code == 404


# ---------------------------------------------------------------- weather drafts
def test_weather_assisted_draft_requires_review(app_client, H):
    c = app_client
    r = c.post("/api/officer/alerts/weather-draft", json={"latitude": 18.3, "longitude": 83.9, "location_label": "Srikakulam",
                                                         "district": "Srikakulam"}, headers=H["officer"])
    assert r.status_code == 201, r.text
    d = r.json()["draft"]
    # fixture forecast has 70 mm on day 2 -> heavy-rain trigger; value copied from the forecast
    assert d["origin"] == "weather_assisted" and d["severity"] == "advisory" and "70" in d["description"]
    assert "not an official" in d["source_name"] and d["weather_basis"]["triggers"][0]["type"] == "heavy_rain"
    r = c.post(f"/api/officer/alerts/{d['id']}/publish", json={"confirm": True}, headers=H["officer"])
    assert r.json()["error"]["code"] == "REVIEW_REQUIRED"
    r = c.post(f"/api/officer/alerts/{d['id']}/publish", json={"confirm": True, "confirm_reviewed_weather_draft": True}, headers=H["officer"])
    assert r.status_code == 200 and r.json()["alert"]["status"] == "published"


def test_weather_draft_unavailable(app_client, H, transport):
    transport.mode = "fail"
    r = app_client.post("/api/officer/alerts/weather-draft", json={"latitude": 19.0, "longitude": 83.0, "location_label": "Palasa"}, headers=H["officer"])
    assert r.status_code == 502 and r.json()["error"]["code"] == "WEATHER_UNAVAILABLE"


# ---------------------------------------------------------------- attachments
def test_attachments(app_client, H):
    c = app_client
    aid = c.post("/api/officer/alerts", json=alert_body(), headers=H["officer"]).json()["alert"]["id"]
    bad = c.post(f"/api/officer/alerts/{aid}/attachment", files={"file": ("x.exe", b"MZ\x90\x00", "application/octet-stream")}, headers=H["officer"])
    assert bad.status_code == 415
    pdf = b"%PDF-1.4\n% test\n"
    ok = c.post(f"/api/officer/alerts/{aid}/attachment", files={"file": ("advisory.pdf", pdf, "application/pdf")}, headers=H["officer"])
    assert ok.status_code == 200 and ok.json()["attachment"]["mime"] == "application/pdf"
    c.post(f"/api/officer/alerts/{aid}/publish", json={"confirm": True}, headers=H["officer"])
    assert c.get(f"/api/alerts/{aid}/attachment", headers=H["a"]).content == pdf
    assert c.get(f"/api/alerts/{aid}/attachment", headers=H["b"]).status_code == 404


# ---------------------------------------------------------------- real-time hub & restart
def test_20_missed_alerts_available_after_reconnect(app_client, H):
    """Clients resync from the DB on (re)connect; an alert published while offline is in the next fetch."""
    c = app_client
    before = feed(c, H["a"])["total"]
    aid = create_and_publish(c, H)     # no stream connected
    after = feed(c, H["a"])
    assert after["total"] == before + 1 and after["items"][0]["id"] == aid


def test_hub_delivers_only_to_targeted_users():
    import asyncio
    from backend.broadcast.events import AlertHub

    async def run():
        hub = AlertHub()
        hub.bind(asyncio.get_running_loop())
        qa, qb = hub.subscribe(1, "sa"), hub.subscribe(2, "sb")
        hub.notify([1], {"type": "alert.published", "alert_id": 7})
        await asyncio.sleep(0)
        assert qa.get_nowait() == {"type": "alert.published", "alert_id": 7} and qb.empty()
        hub.close_session("sb")
        await asyncio.sleep(0)
        assert qb.get_nowait() is None
        hub.unsubscribe(1, qa)
        assert hub.connected(1) == 0
    asyncio.run(run())


def test_stream_requires_farmer(app_client, H):
    assert app_client.get("/api/farmer/alerts/stream", headers=H["officer"]).status_code == 403
    assert app_client.get("/api/farmer/alerts/stream").status_code == 401


def test_28_restart_preserves_published_and_scheduled(client_factory):
    c1 = client_factory()
    H = {k: login(c1, e) for k, e in {"officer": OFFICER, "a": FA}.items()}
    pub = create_and_publish(c1, H)
    sch = c1.post("/api/officer/alerts", json=alert_body(title="TEST: scheduled"), headers=H["officer"]).json()["alert"]["id"]
    when = utcnow() + timedelta(minutes=30)
    c1.post(f"/api/officer/alerts/{sch}/schedule", json={"scheduled_at": iso(when), "confirm": True}, headers=H["officer"])
    c1.__exit__(None, None, None)
    c2 = client_factory()       # same database file, fresh app instance
    H2 = {k: login(c2, e) for k, e in {"officer": OFFICER, "a": FA}.items()}
    assert ids(c2, H2["a"]) == [pub]
    sched = c2.get("/api/officer/alerts", params={"status": "scheduled"}, headers=H2["officer"]).json()["items"]
    assert [a["id"] for a in sched] == [sch]
    with c2.app.state.db.session() as db:
        assert svc.tick(db, now=when + timedelta(seconds=5))["published"] == 1
    assert set(ids(c2, H2["a"])) == {pub, sch}


def test_migrations_create_all_tables(tmp_path):
    from sqlalchemy import create_engine, inspect
    from backend.broadcast.db import run_migrations
    url = f"sqlite:///{(tmp_path / 'm.db').as_posix()}"
    run_migrations(url)
    run_migrations(url)   # idempotent
    names = set(inspect(create_engine(url)).get_table_names())
    assert {"users", "sessions", "officer_profiles", "farmer_profiles", "broadcast_alerts", "alert_translations",
            "alert_recipients", "alert_audit_logs", "alert_feedback", "alembic_version"} <= names
