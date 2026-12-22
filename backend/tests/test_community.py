"""Community-driven disease early warning: reports → threshold → incident → review → advisory → reset."""
from __future__ import annotations

from datetime import timedelta

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.broadcast.community import COMMUNITY_SOURCE
from backend.broadcast.models import utcnow
from backend.main import create_app
from backend.services.weather import WeatherService
from backend.tests.conftest import make_settings
from backend.tests.test_broadcast import login

OFFICER, OFFICER_TG = "officer.test@agrismart.local", "officer.warangal.test@agrismart.local"
FA, FB, FC, FD, FE = (f"farmer.{x}.test@agrismart.local" for x in "abcde")


@pytest.fixture
def cc(tmp_path, transport):
    s = make_settings(tmp_path)
    s.community_demo_requested = True
    c = TestClient(create_app(s, weather_service=WeatherService(s, client=httpx.Client(transport=transport))))
    c.__enter__()
    yield c
    c.__exit__(None, None, None)


@pytest.fixture
def H(cc):
    return {k: login(cc, e) for k, e in {"officer": OFFICER, "officer_tg": OFFICER_TG, "a": FA, "b": FB, "c": FC,
                                         "d": FD, "e": FE}.items()}


def summary(c, h):
    r = c.get("/api/officer/community/summary", headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def rice_blast(s):
    return next(g for g in s["groups"] if g["suspected_disease"] == "rice_blast" and g["district"] == "Srikakulam")


def report(c, h, consent=True):
    return c.post("/api/farmer/community/reports", json={"sample_id": "rice_blast_demo", "consent": consent}, headers=h)


def advisory_body():
    return {"client_request_id": None, "title": "Paddy Disease Advisory — Test", "category": "crop_disease",
            "description": "TEST ADVISORY: Multiple suspected Rice Blast observations have been submitted in the Srikakulam "
                           "demonstration region. Please inspect your crops and contact an agricultural officer if you notice unusual symptoms.",
            "recommended_action": "Inspect your paddy crop and contact an agricultural officer if you notice unusual symptoms.",
            "severity": "warning", "targeting": {"audience": "filtered", "districts": ["Srikakulam"], "crops": ["rice"]},
            "translations": {}, "source_name": COMMUNITY_SOURCE, "source_url": None,
            "expires_at": (utcnow() + timedelta(hours=24)).isoformat(), "requires_acknowledgement": True, "is_test": True}


def feed_ids(c, h):
    return [i["id"] for i in c.get("/api/farmer/alerts", headers=h).json()["items"]]


def run_scenario(c, H):
    # 4/5 monitoring, no incident yet
    s = summary(c, H["officer"])
    g = rice_blast(s)
    assert (g["independent_reports"], g["threshold"], g["status"]) == (4, 5, "monitoring")
    assert s["cards"]["potential_incidents"] == 0 and s["incidents"] == []

    # analyze returns the labelled fixture (no confidence), then Farmer A reports the fifth observation
    a = c.post("/api/farmer/community/analyze", json={"sample_id": "rice_blast_demo"}, headers=H["a"]).json()
    assert a["result_type"] == "demonstration_fixture" and a["confidence"] is None and a["farm"]["district"] == "Srikakulam"
    assert report(c, H["a"], consent=False).status_code == 422
    r = report(c, H["a"])
    assert r.status_code == 201, r.text
    assert r.json()["incident_created"] is True and r.json()["independent_reports"] == 5
    # duplicate from the same account does not count again; no second incident
    dup = report(c, H["a"])
    assert dup.status_code == 409 and dup.json()["error"]["code"] == "DUPLICATE_REPORT"
    # a cotton farmer cannot file a paddy-leaf report
    assert report(c, H["b"]).json()["error"]["code"] == "CROP_NOT_REGISTERED"

    s = summary(c, H["officer"])
    g = rice_blast(s)
    assert (g["independent_reports"], g["status"]) == (5, "review_required")
    assert len(s["incidents"]) == 1 and s["cards"]["pending_reviews"] == 1
    inc = s["incidents"][0]
    assert inc["report_count"] == 5 and inc["is_demo"] is True

    # officer outside the district sees nothing
    assert summary(c, H["officer_tg"])["incidents"] == []
    assert c.get(f"/api/officer/community/incidents/{inc['id']}/reports", headers=H["officer_tg"]).status_code == 404
    # farmers cannot use officer endpoints
    assert c.get("/api/officer/community/summary", headers=H["a"]).status_code == 403

    rep = c.get(f"/api/officer/community/incidents/{inc['id']}/reports", headers=H["officer"]).json()["reports"]
    assert len(rep) == 5 and all(x["reporter"].startswith("Reporter ") for x in rep)
    assert all("name" not in x and "village" not in x and "email" not in x for x in rep)

    # cannot link an advisory before verification
    assert c.post(f"/api/officer/community/incidents/{inc['id']}/advisory", json={"alert_id": 1},
                  headers=H["officer"]).status_code == 409
    v = c.post(f"/api/officer/community/incidents/{inc['id']}/action", json={"action": "verify"}, headers=H["officer"])
    assert v.status_code == 200 and v.json()["incident"]["status"] == "verified"

    # existing broadcast system: Srikakulam + rice reaches Farmers A and E only
    alert = c.post("/api/officer/alerts", json=advisory_body(), headers=H["officer"]).json()["alert"]
    pub = c.post(f"/api/officer/alerts/{alert['id']}/publish", json={"confirm": True}, headers=H["officer"])
    assert pub.status_code == 200 and pub.json()["alert"]["counts"]["recipients"] == 2
    link = c.post(f"/api/officer/community/incidents/{inc['id']}/advisory", json={"alert_id": alert["id"]}, headers=H["officer"])
    assert link.status_code == 200 and link.json()["incident"]["status"] == "advisory_published"
    assert alert["id"] in feed_ids(c, H["a"]) and alert["id"] in feed_ids(c, H["e"])
    for k in ("b", "c", "d"):                                   # crop, district and jurisdiction filtering
        assert alert["id"] not in feed_ids(c, H[k])

    # Farmer E acknowledges and asks for help: analytics come from the database
    assert c.post(f"/api/farmer/alerts/{alert['id']}/acknowledge", headers=H["e"]).status_code == 200
    fb = c.post(f"/api/farmer/alerts/{alert['id']}/feedback", json={"type": "need_assistance", "description": "Leaves have spots"},
                headers=H["e"])
    assert fb.status_code in (200, 201), fb.text
    s = summary(c, H["officer"])
    adv = s["incidents"][0]["advisory"]
    assert (adv["eligible_farmers"], adv["acknowledged"], adv["assistance_requests"]) == (2, 1, 1)
    assert s["cards"] | {} == {"total_reports": 5, "potential_incidents": 1, "pending_reviews": 0, "verified": 1,
                               "published_advisories": 1, "resolved": 0}
    return alert["id"]


def test_full_scenario_and_reset_is_repeatable(cc, H):
    first = run_scenario(cc, H)
    # only the officer test account may reset; it needs confirmation
    assert cc.post("/api/officer/community/demo/reset", json={"confirm": False}, headers=H["officer"]).status_code == 422
    r = cc.post("/api/officer/community/demo/reset", json={"confirm": True}, headers=H["officer"])
    assert r.status_code == 200, r.text
    assert r.json()["removed_alerts"] == 1
    assert first not in feed_ids(cc, H["e"])                    # test notification removed
    run_scenario(cc, H)                                         # 4/5 again, whole workflow repeats


def test_reset_keeps_unrelated_alerts_and_users(cc, H):
    body = advisory_body() | {"source_name": "District Agriculture Office (test)", "title": "TEST: unrelated alert"}
    other = cc.post("/api/officer/alerts", json=body, headers=H["officer"]).json()["alert"]["id"]
    cc.post(f"/api/officer/alerts/{other}/publish", json={"confirm": True}, headers=H["officer"])
    report(cc, H["a"])
    assert cc.post("/api/officer/community/demo/reset", json={"confirm": True}, headers=H["officer"]).status_code == 200
    assert other in feed_ids(cc, H["a"])
    assert rice_blast(summary(cc, H["officer"]))["independent_reports"] == 4
    assert cc.post("/api/auth/demo-login", json={"email": FA}).status_code == 200


def test_threshold_counts_distinct_farmers_only(cc, H):
    assert report(cc, H["a"]).status_code == 201
    assert report(cc, H["a"]).status_code == 409
    assert rice_blast(summary(cc, H["officer"]))["independent_reports"] == 5


def test_reset_disabled_in_production(tmp_path, transport):
    s = make_settings(tmp_path)
    s.community_demo_requested = True
    s.app_env = "production"
    s.demo_login_requested = False
    assert s.community_demo_enabled is False
