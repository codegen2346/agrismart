"""End-to-end API scenarios. Numbers refer to the scenario list in docs/testing_report.md."""
from __future__ import annotations

import hashlib
import json

from .conftest import advanced_body, basic_body


def post(client, body, path="/api/crop/recommend"):
    return client.post(path, json=body)


# 1 — complete, valid soil details
def test_advanced_complete_inputs(client):
    r = post(client, advanced_body())
    assert r.status_code == 200
    d = r.json()
    assert d["method"] == "hybrid_ml_rules"
    assert d["ml"]["status"] == "ok" and d["ml"]["variant"] == "primary"
    assert 1 <= len(d["recommendations"]) <= 3
    top = d["recommendations"][0]
    assert top["rank"] == 1 and top["status"] in ("suitable", "conditional")
    assert top["ml_probability"] is not None
    assert set(top["score"]["factors_used"]) >= {"ml", "climate", "water", "season", "soil"}
    assert "economic" in top["score"]["factors_missing"]
    assert top["reasons"], "every recommendation must carry reasons"
    assert all(r["status"] != "unsuitable" for r in d["recommendations"])
    scores = [r["final_score"] for r in d["recommendations"]]
    assert scores == sorted(scores, reverse=True)
    for key in ("recommendation_id", "timestamp", "model_version", "data_sources", "disclaimer", "input_summary"):
        assert key in d


# 2 — no NPK: basic mode, no ML, reduced certainty, never fake NPK
def test_basic_mode_without_npk(client):
    d = post(client, basic_body()).json()
    assert d["method"] == "rules_only"
    assert d["ml"]["status"] == "not_used_basic_mode"
    assert d["certainty"] == "low"
    assert d["input_summary"]["soil"] is None
    assert all(r["ml_probability"] is None for r in d["recommendations"])
    assert any(s["code"] == "GET_SOIL_TEST" for s in d["next_steps"])


def test_basic_mode_rejects_npk(client):
    body = basic_body(soil={"nitrogen": 90, "phosphorus": 40, "potassium": 40, "ph": 6.5})
    assert post(client, body).status_code == 422


def test_basic_endpoint_rejects_advanced(client):
    assert post(client, advanced_body(), "/api/crop/recommend/basic").status_code == 422
    assert post(client, basic_body(), "/api/crop/recommend/basic").status_code == 200


# 3 / 13 — no internet / weather API failure: degrade, warn, never invent climate
def test_weather_failure_without_cache(client, transport):
    transport.mode = "fail"
    d = post(client, advanced_body()).json()
    assert d["climate_used"] is None
    codes = [w["code"] for w in d["warnings"]]
    assert "WEATHER_UNAVAILABLE" in codes
    assert d["ml"]["status"] == "missing_inputs"
    assert d["method"] == "rules_only"
    top = d["recommendations"][0] if d["recommendations"] else None
    if top:
        assert top["compatibility"]["temperature"]["status"] == "missing"


def test_weather_failure_uses_labelled_stale_cache(client, transport, monkeypatch):
    post(client, advanced_body())  # populate cache
    import backend.services.weather as w
    monkeypatch.setattr(w, "CLIMATE_TTL", -1)  # force expiry
    transport.mode = "fail"
    d = post(client, advanced_body()).json()
    assert d["climate_used"]["cache_status"] == "stale"
    assert "CLIMATE_STALE_CACHE" in [x["code"] for x in d["warnings"]]


def test_manual_climate_used_offline(client, transport):
    transport.mode = "fail"
    body = advanced_body(climate={"season_mean_temp_c": 28, "annual_mean_temp_c": 27, "season_mean_humidity_pct": 83,
                                  "annual_rainfall_mm": 1400, "season_rainfall_mm": 1150, "source": "manual"})
    d = post(client, body).json()
    assert d["climate_used"]["source"] == "manual"
    assert d["ml"]["status"] == "ok"
    assert transport.calls == 0


# 14 — slow API: timeout handled with structured error
def test_slow_weather_endpoint_times_out(client, transport):
    transport.mode = "timeout"
    r = client.get("/api/weather/forecast", params={"lat": 18.3, "lon": 83.9})
    assert r.status_code == 504
    assert r.json()["error"]["code"] == "WEATHER_UNAVAILABLE"


# 4 / 5 — limited water, no irrigation
def test_no_irrigation_low_water_excludes_thirsty_crops(client):
    body = basic_body(irrigation="none", irrigation_source="rainfed", water_availability="low",
                      climate={"season_mean_temp_c": 30, "annual_mean_temp_c": 28, "annual_rainfall_mm": 500,
                               "season_rainfall_mm": 250, "source": "manual"})
    d = post(client, body).json()
    rec_ids = {r["crop_id"] for r in d["recommendations"]}
    assert not rec_ids & {"rice", "banana", "sugarcane", "cotton"}
    unsuitable = {u["crop_id"]: u for u in d["unsuitable"]}
    assert "rice" in unsuitable
    assert any(r["code"] in ("RAINFED_DEFICIT", "RAINFED_BELOW_MIN") for r in unsuitable["sugarcane"]["reasons"])


def test_limited_water_marks_water_as_limiting(client):
    body = advanced_body(irrigation="partial", water_availability="low",
                         climate={"season_mean_temp_c": 28, "annual_mean_temp_c": 27, "season_mean_humidity_pct": 83,
                                  "annual_rainfall_mm": 900, "season_rainfall_mm": 300, "source": "manual"})
    d = post(client, body).json()
    for r in d["recommendations"] + d["alternatives"]:
        if r["water_requirement"]["category"] == "high":
            assert r["compatibility"]["water"]["status"] in ("conditional", "unsuitable")


# 6 / 7 / 8 / 9 — invalid inputs
def test_invalid_ph(client):
    body = advanced_body()
    body["soil"]["ph"] = 15
    r = post(client, body)
    assert r.status_code == 422 and r.json()["error"]["details"][0]["field"] == "soil.ph"


def test_negative_nutrients(client):
    body = advanced_body()
    body["soil"]["nitrogen"] = -5
    assert post(client, body).status_code == 422


def test_impossible_humidity(client):
    body = advanced_body(climate={"season_mean_humidity_pct": 140, "source": "manual"})
    assert post(client, body).status_code == 422


def test_unsupported_soil_type(client):
    assert post(client, advanced_body(soil_type="moon_dust")).status_code == 422


def test_unknown_fields_rejected(client):
    assert post(client, advanced_body(nitrogen=90)).status_code == 422


def test_advanced_requires_soil_values(client):
    body = advanced_body()
    body["soil"].pop("potassium")
    assert post(client, body).status_code == 422


# 10 — unsupported region
def test_unsupported_region_state(client):
    body = advanced_body(location={"state": "California"})
    r = post(client, body)
    assert r.status_code == 422 and r.json()["error"]["code"] == "UNSUPPORTED_REGION"


def test_unsupported_region_coordinates(client):
    body = advanced_body(location={"state": "Andhra Pradesh", "latitude": 51.5, "longitude": -0.1})
    assert post(client, body).json()["error"]["code"] == "UNSUPPORTED_REGION"
    assert client.get("/api/weather/forecast", params={"lat": 51.5, "lon": -0.1}).status_code == 422


# 11 — unsupported crop
def test_unsupported_crop(client):
    assert client.get("/api/crops/wheat_of_mars").status_code == 404
    r = client.post("/api/crop/compare", json={"request": advanced_body(), "crop_ids": ["rice", "dragonfruit"]})
    assert r.status_code == 404 and r.json()["error"]["code"] == "UNSUPPORTED_CROP"


def test_crop_catalogue(client):
    d = client.get("/api/crops").json()
    assert len(d["crops"]) == 30
    ml = [c for c in d["crops"] if c["ml_supported"]]
    assert len(ml) == 22
    rice = client.get("/api/crops/rice").json()
    assert rice["names"]["te"] == "వరి" and rice["msp"]["price_rs_per_quintal"] == 2369


# 12 — missing rainfall: fallback model
def test_missing_rainfall_uses_fallback_model(client, transport):
    transport.mode = "fail"
    body = advanced_body(climate={"season_mean_temp_c": 28, "season_mean_humidity_pct": 83, "source": "manual"})
    d = post(client, body).json()
    assert d["ml"]["status"] == "ok" and d["ml"]["variant"] == "fallback_no_rainfall"
    assert "ML_NO_RAINFALL" in [w["code"] for w in d["warnings"]]
    top = d["recommendations"][0]
    assert top["compatibility"]["rainfall"]["status"] == "missing"


# 15 / 16 — missing / corrupted model artifacts
def test_missing_model_degrades_to_rules(client_factory, tmp_path):
    empty = tmp_path / "no_models"
    empty.mkdir()
    c = client_factory(model_dir=empty)
    h = c.get("/api/health").json()
    assert h["model_loaded"] is False and "not found" in h["model_error"]
    d = post(c, advanced_body()).json()
    assert d["ml"]["status"] == "unavailable" and d["method"] == "rules_only"
    assert "ML_UNAVAILABLE" in [w["code"] for w in d["warnings"]]


def test_corrupted_model_is_not_loaded(client_factory, model_copy):
    p = model_copy / "crop_model.joblib"
    p.write_bytes(p.read_bytes()[:-100] + b"tampered" * 10)
    c = client_factory(model_dir=model_copy)
    h = c.get("/api/health").json()
    assert h["model_loaded"] is False and "checksum mismatch" in h["model_error"]


# 18 — conflicting units: kg/ha soil-card values are not fed to the ML model
def test_kg_per_ha_units_skip_ml(client):
    body = advanced_body()
    body["soil"].update({"nitrogen": 280, "phosphorus": 25, "potassium": 200, "nutrient_unit": "kg_per_ha"})
    d = post(client, body).json()
    assert d["ml"]["status"] == "unit_mismatch"
    assert d["method"] == "rules_only"


def test_unconfirmed_soil_card_rejected(client):
    body = advanced_body()
    body["soil"].update({"source": "soil_health_card", "confirmed_by_farmer": False})
    r = post(client, body)
    assert r.status_code == 422 and "confirmed" in r.json()["error"]["details"][0]["message"]


# 20 — crop unsuitable for season
def test_season_mismatch_is_mandatory(client):
    d = client.post("/api/crop/compare", json={"request": advanced_body(season="kharif"),
                                                "crop_ids": ["chickpea", "rice"]}).json()
    chickpea = next(r for r in d["recommendations"] if r["crop_id"] == "chickpea")
    assert chickpea["status"] == "unsuitable"
    assert chickpea["mandatory_failures"][0]["code"] == "SEASON_MISMATCH"


# ML never overrides mandatory rules
def test_ml_favourite_rejected_by_rules_is_reported(client):
    # Rice-like soil and climate (the ML model favours rice), but zaid season,
    # in which rice is not a listed crop: the rule layer must reject it.
    body = advanced_body(season="zaid",
                         climate={"season_mean_temp_c": 25, "annual_mean_temp_c": 26, "season_mean_humidity_pct": 82,
                                  "annual_rainfall_mm": 1400, "season_rainfall_mm": 720, "season_months": 3,
                                  "source": "manual"})
    d = post(client, body).json()
    assert d["ml"]["status"] == "ok"
    assert "rice" not in [r["crop_id"] for r in d["recommendations"]]
    rej = {x["crop_id"]: x for x in d["ml_suggested_but_unsuitable"]}
    assert "rice" in rej and rej["rice"]["ml_probability"] >= 0.1
    assert rej["rice"]["reasons"][0]["code"] == "SEASON_MISMATCH"


def test_season_rain_cannot_exceed_annual(client):
    body = advanced_body(climate={"annual_rainfall_mm": 600, "season_rainfall_mm": 1150, "source": "manual"})
    assert post(client, body).status_code == 422


# 21 — no suitable crops
def test_no_suitable_crops(client):
    body = basic_body(irrigation="none", water_availability="low",
                      soil={"ph": 3.2},
                      climate={"season_mean_temp_c": 50, "annual_mean_temp_c": 50, "annual_rainfall_mm": 20,
                               "season_rainfall_mm": 5, "source": "manual"})
    d = post(client, body).json()
    assert d["status"] == "insufficient_suitability"
    assert d["recommendations"] == []
    assert d["next_steps"] and d["message"]
    assert len(d["unsuitable"]) == 30


# 22 — similar rankings flagged; deterministic tie-break
def test_similar_scores_flag(client):
    d = client.post("/api/crop/compare", json={"request": basic_body(season="kharif"),
                                                "crop_ids": ["mungbean", "blackgram", "pigeonpeas"]}).json()
    scores = [r["final_score"] for r in d["recommendations"]]
    if len(scores) >= 2 and abs(scores[0] - scores[1]) <= 3:
        assert "SIMILAR_SCORES" in [w["code"] for w in d["warnings"]]


# 23 — budget given but no cost data: disclosed, not invented
def test_budget_not_invented(client):
    d = post(client, advanced_body(budget_inr=50000)).json()
    assert "BUDGET_NOT_COMPARED" in [w["code"] for w in d["warnings"]]
    assert all(r["economics"]["status"] == "data_unavailable" for r in d["recommendations"])
    d2 = post(client, advanced_body(budget_inr=None)).json()
    assert "BUDGET_NOT_COMPARED" not in [w["code"] for w in d2["warnings"]]


# 28 — repeated identical requests are deterministic
def test_repeated_requests_identical(client):
    a = post(client, advanced_body()).json()
    b = post(client, advanced_body()).json()
    strip = lambda d: [(r["crop_id"], r["final_score"], r["ml_probability"]) for r in d["recommendations"]]  # noqa: E731
    assert strip(a) == strip(b)
    assert a["recommendation_id"] != b["recommendation_id"]


# 29 — extreme values outside training range: ML not used
def test_out_of_distribution_inputs(client):
    body = advanced_body()
    body["soil"].update({"nitrogen": 600, "potassium": 900})
    d = post(client, body).json()
    assert d["ml"]["status"] == "out_of_distribution"
    feats = {o["feature"] for o in d["ml"]["ood_features"]}
    assert feats == {"N", "K"}
    assert d["method"] == "rules_only"


def test_objective_short_duration_prefers_short_crops(client):
    base = post(client, basic_body()).json()
    short = post(client, basic_body(objective="short_duration")).json()
    def days(d):
        return [r["duration_days"][0] for r in d["recommendations"] if r["duration_days"]]
    assert sum(days(short)) / max(len(days(short)), 1) <= sum(days(base)) / max(len(days(base)), 1)


def test_rotation_same_crop_warning(client):
    d = client.post("/api/crop/compare", json={"request": advanced_body(previous_crop="rice"),
                                                "crop_ids": ["rice", "blackgram"]}).json()
    rice = next(r for r in d["recommendations"] if r["crop_id"] == "rice")
    assert "ROTATION_SAME_CROP" in [r["code"] for r in rice["risks"]]
    bg = next(r for r in d["recommendations"] if r["crop_id"] == "blackgram")
    assert "ROTATION_LEGUME_AFTER_CEREAL" in [r["code"] for r in bg["reasons"]]


def test_elevation_rule_excludes_coffee_on_coast(client):
    d = client.post("/api/crop/compare", json={"request": advanced_body(), "crop_ids": ["coffee", "rice"]}).json()
    coffee = next(r for r in d["recommendations"] if r["crop_id"] == "coffee")
    assert coffee["status"] == "unsuitable"
    assert "ELEVATION_TOO_LOW" in [r["code"] for r in coffee["mandatory_failures"]]


def test_model_info(client):
    d = client.get("/api/model/info").json()
    assert d["loaded"] and d["algorithm"] and len(d["labels"]) == 22
    assert d["ranking"]["validated"] is False


def test_model_metadata_hash_matches_artifacts():
    from backend.config import ROOT
    meta = json.loads((ROOT / "ml/models/model_metadata.json").read_text())
    for art in meta["artifacts"].values():
        assert hashlib.sha256((ROOT / "ml/models" / art["file"]).read_bytes()).hexdigest() == art["sha256"]


def test_rate_limit(client_factory):
    c = client_factory(rate_limit=3)
    codes = [c.post("/api/crop/recommend", json=basic_body(fetch_climate=False)).status_code for _ in range(4)]
    assert codes[:3] == [200, 200, 200] and codes[3] == 429


def test_cors_allows_only_configured_origin(client):
    ok = client.options("/api/crop/recommend", headers={"Origin": "http://localhost:5173",
                                                         "Access-Control-Request-Method": "POST"})
    bad = client.options("/api/crop/recommend", headers={"Origin": "https://evil.example",
                                                          "Access-Control-Request-Method": "POST"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "access-control-allow-origin" not in bad.headers
