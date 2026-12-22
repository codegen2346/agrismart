from __future__ import annotations

import shutil
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.config import ROOT, Settings
from backend.main import create_app
from backend.services.weather import WeatherService

MODEL_DIR = ROOT / "ml" / "models"

# Monthly climate normals resembling coastal north Andhra Pradesh (shape of
# real ERA5 output); used only as a deterministic test fixture.
MONTHLY = {
    "1": (23.0, 70, 8), "2": (25.0, 70, 12), "3": (27.5, 72, 15), "4": (29.5, 75, 30), "5": (31.0, 74, 70),
    "6": (30.0, 80, 140), "7": (28.5, 85, 220), "8": (28.0, 86, 240), "9": (28.0, 85, 260), "10": (27.0, 82, 280),
    "11": (25.0, 76, 100), "12": (23.0, 72, 15),
}


def archive_payload(params: dict) -> dict:
    """Build an Open-Meteo-archive-shaped daily response from MONTHLY."""
    import calendar
    sy, ey = int(params["start_date"][:4]), int(params["end_date"][:4])
    time, t, rh, p = [], [], [], []
    for y in range(sy, ey + 1):
        for m in range(1, 13):
            days = calendar.monthrange(y, m)[1]
            tm, h, rain = MONTHLY[str(m)]
            for d in range(1, days + 1):
                time.append(f"{y}-{m:02d}-{d:02d}")
                t.append(tm)
                rh.append(h)
                p.append(rain / days)
    return {"elevation": 17.0, "daily": {"time": time, "temperature_2m_mean": t,
                                         "relative_humidity_2m_mean": rh, "precipitation_sum": p}}


class FakeTransport(httpx.BaseTransport):
    def __init__(self):
        self.mode = "ok"  # ok | fail | timeout
        self.calls = 0

    def handle_request(self, request: httpx.Request) -> httpx.Response:
        self.calls += 1
        if self.mode == "fail":
            raise httpx.ConnectError("offline", request=request)
        if self.mode == "timeout":
            raise httpx.ReadTimeout("slow", request=request)
        params = dict(request.url.params)
        if "archive" in request.url.host:
            return httpx.Response(200, json=archive_payload(params))
        if "geocoding" in request.url.host:
            return httpx.Response(200, json={"results": [{"name": "Srikakulam", "admin1": "Andhra Pradesh",
                                                          "admin2": "Srikakulam district", "latitude": 18.2989,
                                                          "longitude": 83.8975, "elevation": 14.0, "country_code": "IN"}]})
        days = [f"2026-12-{21 + i}" for i in range(7)]
        return httpx.Response(200, json={"current": {"temperature_2m": 27.0, "relative_humidity_2m": 60},
                                         "daily": {"time": days, "temperature_2m_max": [28] * 7, "temperature_2m_min": [16] * 7,
                                                   "precipitation_sum": [0, 70, 0, 0, 0, 0, 0],
                                                   "precipitation_probability_max": [5, 90, 5, 5, 5, 5, 5],
                                                   "weather_code": [1] * 7, "wind_speed_10m_max": [10] * 7}})


def make_settings(tmp_path: Path, model_dir: Path = MODEL_DIR, rate_limit: int = 10_000) -> Settings:
    s = Settings()
    s.model_dir = model_dir
    s.cache_dir = tmp_path / "cache"
    s.database_url = f"sqlite:///{(tmp_path / 'test.db').as_posix()}"
    s.rate_limit_per_minute = rate_limit
    s.climate_years = 2
    s.scheduler_interval_s = 0          # tests drive the alert scheduler explicitly via service.tick
    s.upload_dir = tmp_path / "uploads"
    s.app_env = "development"
    s.demo_login_requested = True
    s.demo_seed_on_startup = True
    s.community_demo_requested = False   # enabled explicitly in test_community.py
    return s


@pytest.fixture
def transport():
    return FakeTransport()


@pytest.fixture
def client_factory(tmp_path, transport):
    clients = []

    def make(model_dir: Path = MODEL_DIR, rate_limit: int = 10_000):
        s = make_settings(tmp_path, model_dir, rate_limit)
        wx = WeatherService(s, client=httpx.Client(transport=transport))
        c = TestClient(create_app(s, weather_service=wx))
        c.__enter__()
        clients.append(c)
        return c

    yield make
    for c in clients:
        c.__exit__(None, None, None)


@pytest.fixture
def client(client_factory):
    return client_factory()


@pytest.fixture
def model_copy(tmp_path):
    d = tmp_path / "models"
    shutil.copytree(MODEL_DIR, d)
    return d


def advanced_body(**over) -> dict:
    body = {
        "mode": "advanced",
        "location": {"state": "Andhra Pradesh", "district": "Srikakulam", "latitude": 18.3, "longitude": 83.9},
        "farm_area": 3, "area_unit": "acre", "soil_type": "clay_loam", "season": "kharif",
        "irrigation": "partial", "irrigation_source": "borewell", "water_availability": "moderate",
        "budget_inr": 50000,
        "soil": {"nitrogen": 90, "phosphorus": 42, "potassium": 43, "ph": 6.5},
    }
    body.update(over)
    return body


def basic_body(**over) -> dict:
    body = advanced_body(mode="basic")
    body.pop("soil")
    body.update(over)
    return body
