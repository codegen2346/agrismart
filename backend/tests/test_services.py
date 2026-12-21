"""Unit tests for weather, economics, history isolation and ranking."""
from __future__ import annotations

import pytest

from backend.config import ROOT
from backend.schemas.crop import EconomicsRequest
from backend.services import economics
from backend.services.ranking import Ranker
from backend.services.weather import monthly_normals, season_summary

from .conftest import advanced_body


# ---------------------------------------------------------------- weather
def test_climate_summary_distinguishes_periods(client):
    d = client.get("/api/weather/climate", params={"lat": 18.3, "lon": 83.9, "season": "kharif"}).json()
    s = d["summary"]
    # kharif months Jun–Oct from the fixture: 140+220+240+260+280
    assert s["season_rainfall_mm"] == pytest.approx(1140, abs=1)
    assert s["season_mean_monthly_rainfall_mm"] == pytest.approx(228, abs=1)
    assert s["annual_rainfall_mm"] == pytest.approx(1390, abs=1)
    assert d["source"].startswith("Open-Meteo Historical")
    assert d["cache_status"] == "live" and d["period"]


def test_climate_cached_second_time(client, transport):
    client.get("/api/weather/climate", params={"lat": 18.3, "lon": 83.9, "season": "rabi"})
    n = transport.calls
    d = client.get("/api/weather/climate", params={"lat": 18.3, "lon": 83.9, "season": "rabi"}).json()
    assert d["cache_status"] == "cached" and transport.calls == n


def test_forecast_and_warnings(client):
    d = client.get("/api/weather/forecast", params={"lat": 18.3, "lon": 83.9}).json()
    assert len(d["daily"]) == 7 and d["source"] == "Open-Meteo Forecast API"
    assert d["warnings"][0]["type"] == "heavy_rain"


def test_geocode(client):
    d = client.get("/api/weather/geocode", params={"q": "Srikakulam"}).json()
    assert d["results"][0]["state"] == "Andhra Pradesh"


def test_monthly_normals_average_years():
    daily = {"time": ["2020-01-01", "2020-01-02", "2021-01-01"], "temperature_2m_mean": [20, 22, 24],
             "relative_humidity_2m_mean": [50, 60, 70], "precipitation_sum": [10, 10, 40]}
    m = monthly_normals(daily)
    assert m["1"]["rain_mm"] == 30  # (20 + 40) / 2 years
    assert m["1"]["temp_mean_c"] == 22
    assert m["2"]["rain_mm"] is None
    s = season_summary(m, "rabi")
    assert s["season_months"] == [11, 12, 1, 2, 3]


# -------------------------------------------------------------- economics
def test_unit_conversions():
    assert economics.to_acres(1, "hectare") == pytest.approx(2.47105)
    assert economics.to_quintals(2500, "kg") == 25
    assert economics.to_quintals(2, "tonne") == 20
    assert economics.per_area_to_per_acre(24.71, "hectare") == pytest.approx(10, rel=1e-3)


def test_economics_formulas(client):
    body = {"crop_id": "rice", "farm_area": 3, "area_unit": "acre",
            "yield_per_area": {"low": 18, "expected": 22, "high": 26}, "yield_unit": "quintal",
            "price_per_quintal": {"low": 2000, "expected": 2300, "high": 2500}, "cost_per_area": 30000}
    d = client.post("/api/economics/estimate", json=body).json()
    e = d["scenarios"]["expected"]
    assert e["total_yield_quintal"] == 66
    assert e["gross_revenue"] == 66 * 2300
    assert e["total_cost"] == 90000
    assert e["net_profit"] == 66 * 2300 - 90000
    assert e["roi_pct"] == round((66 * 2300 - 90000) / 90000 * 100, 1)
    assert e["break_even_price_per_quintal"] == round(90000 / 66, 2)


# 24 — market price unavailable
def test_economics_data_unavailable(client):
    d = client.post("/api/economics/estimate", json={"crop_id": "groundnut", "farm_area": 2}).json()
    assert d["scenarios"] is None
    assert set(d["data_unavailable"]) == {"price", "yield", "cost"}
    assert "Data unavailable" in d["message"]


def test_economics_msp_opt_in_and_missing_msp(client):
    d = client.post("/api/economics/estimate", json={
        "crop_id": "rice", "farm_area": 1, "use_msp_as_price": True,
        "yield_per_area": {"low": 20, "expected": 20, "high": 20}, "cost_per_area": 20000}).json()
    assert d["price_source"] == "msp" and d["scenarios"]["expected"]["price_per_quintal"] == 2369
    d2 = client.post("/api/economics/estimate", json={"crop_id": "banana", "farm_area": 1, "use_msp_as_price": True}).json()
    assert "price" in d2["data_unavailable"]  # banana has no MSP


def test_economics_scenario_order_validated():
    with pytest.raises(ValueError):
        EconomicsRequest(crop_id="rice", farm_area=1, yield_per_area={"low": 30, "expected": 20, "high": 25})


# ---------------------------------------------------------------- history
# 27 — history isolation
def test_history_isolation(client):
    t1 = client.post("/api/history/token").json()["token"]
    t2 = client.post("/api/history/token").json()["token"]
    rid = client.post("/api/crop/recommend", json=advanced_body()).json()["recommendation_id"]
    r = client.post("/api/recommendations/history", json={"recommendation_id": rid, "selected_crop": "rice"},
                    headers={"X-Owner-Token": t1})
    assert r.status_code == 201
    hid = r.json()["id"]
    assert len(client.get("/api/recommendations/history", headers={"X-Owner-Token": t1}).json()["items"]) == 1
    assert client.get("/api/recommendations/history", headers={"X-Owner-Token": t2}).json()["items"] == []
    # owner 2 cannot modify or delete owner 1's record
    assert client.patch(f"/api/recommendations/history/{hid}", json={"rating": 1},
                        headers={"X-Owner-Token": t2}).status_code == 404
    assert client.delete(f"/api/recommendations/history/{hid}", headers={"X-Owner-Token": t2}).status_code == 404
    assert client.patch(f"/api/recommendations/history/{hid}", json={"rating": 5, "feedback": "good"},
                        headers={"X-Owner-Token": t1}).status_code == 200
    item = client.get("/api/recommendations/history", headers={"X-Owner-Token": t1}).json()["items"][0]
    assert item["rating"] == 5 and item["selected_crop"] == "rice"
    assert item["environment_snapshot"]["season_rainfall_mm"] > 0


def test_history_requires_token_and_known_recommendation(client):
    assert client.get("/api/recommendations/history").status_code == 401
    t = client.post("/api/history/token").json()["token"]
    r = client.post("/api/recommendations/history", json={"recommendation_id": "deadbeefdeadbeef"},
                    headers={"X-Owner-Token": t})
    assert r.status_code == 404


# ---------------------------------------------------------------- ranking
def test_ranker_renormalises_missing_factors():
    rk = Ranker(ROOT / "backend/data/ranking_config.json")
    full = rk.score({"ml": 1, "climate": 1, "water": 1, "season": 1, "soil": 1, "economic": None})
    assert full["final_score"] == 100 and full["factors_missing"] == ["economic"]
    part = rk.score({"ml": None, "climate": 0.5, "water": 0.5, "season": None, "soil": None, "economic": None})
    assert part["final_score"] == 50
    assert part["breakdown"]["climate"]["weight_effective"] == 0.5
    none = rk.score({k: None for k in rk.weights})
    assert none["final_score"] is None


def test_ranker_rejects_bad_weights(tmp_path):
    p = tmp_path / "w.json"
    p.write_text('{"weights": {"ml": -1, "climate": 0.5}}')
    with pytest.raises(ValueError):
        Ranker(p)


# 17 — missing dataset
def test_missing_dataset_error(tmp_path):
    import sys
    sys.path.insert(0, str(ROOT / "ml"))
    from preprocessing import DatasetError, load_dataset
    with pytest.raises(DatasetError, match="download_data.py"):
        load_dataset(tmp_path / "nope.csv")
