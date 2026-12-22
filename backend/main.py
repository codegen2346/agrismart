"""AgriSmart API: crop recommendation, weather, history and officer broadcast alerts.

    uvicorn backend.main:app --reload --port 8000
"""
from __future__ import annotations

import asyncio
import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .broadcast import service as alert_service
from .broadcast.db import Database
from .broadcast.events import AlertHub
from .broadcast.community import farmer_community, officer_community
from .broadcast.routes import auth_router, farmer_router, files_router, officer_router
from .config import Settings, get_settings
from .routes import crop, history, weather
from .services.crop_rules import RuleEngine
from .services.history import HistoryStore
from .services.prediction import ModelService
from .services.ranking import Ranker
from .services.recommender import Recommender
from .services.weather import WeatherService

RATE_LIMITED_PREFIXES = ("/api/crop/", "/api/economics/", "/api/weather/", "/api/recommendations/",
                         "/api/officer/", "/api/farmer/", "/api/auth/", "/api/alerts/")
LOGIN_PATHS = ("/api/auth/login", "/api/auth/register", "/api/auth/demo-login")
log = logging.getLogger("agrismart")


async def alert_scheduler(app: FastAPI) -> None:
    """Publish due scheduled alerts and expire ended ones. State lives in the DB, so this survives restarts."""
    interval = app.state.settings.scheduler_interval_s

    def run_once():
        with app.state.db.session() as db:
            return alert_service.tick(db)
    while True:
        try:
            res = await asyncio.to_thread(run_once)
            for ids, ev in res["notify"]:
                app.state.hub.notify(ids, ev)
            if res["published"] or res["expired"]:
                log.info("alert scheduler: published=%s expired=%s", res["published"], res["expired"])
        except Exception:  # keep the loop alive; the next tick retries
            log.exception("alert scheduler tick failed")
        await asyncio.sleep(interval)


def create_app(settings: Settings | None = None, weather_service: WeatherService | None = None) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        model = ModelService(settings.model_dir)
        model.load()  # loaded once at startup; never retrained per request
        rules = RuleEngine(settings.rules_path)
        ranker = Ranker(settings.ranking_path)
        wx = weather_service or WeatherService(settings)
        app.state.settings = settings
        app.state.model, app.state.rules, app.state.weather = model, rules, wx
        app.state.recommender = Recommender(model, rules, ranker, wx)
        app.state.history = HistoryStore(settings.database_url)
        app.state.db = Database(settings.database_url, auto_migrate=settings.auto_migrate)
        app.state.hub = AlertHub()
        app.state.hub.bind(asyncio.get_running_loop())
        if settings.demo_seed_on_startup and not settings.is_production:
            from .broadcast.manage import seed_demo
            with app.state.db.session() as db:
                seed_demo(db, password=None, quiet=True)
        if settings.community_demo_enabled and settings.demo_seed_on_startup:
            from .broadcast.community import seed_community_demo
            with app.state.db.session() as db:
                seed_community_demo(db)
        task = asyncio.create_task(alert_scheduler(app)) if settings.scheduler_interval_s > 0 else None
        yield
        if task:
            task.cancel()

    app = FastAPI(title="AgriSmart API", version="1.1.0", lifespan=lifespan)
    # Credentials are allowed only for the explicit origin allow-list (never "*").
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=True,
                       allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
                       allow_headers=["Content-Type", "X-Owner-Token", "X-AgriSmart-Client", "Authorization"])

    hits: dict[str, deque] = defaultdict(deque)
    login_hits: dict[str, deque] = defaultdict(deque)

    def _limited(store, key, limit) -> bool:
        now, q = time.monotonic(), store[key]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= limit:
            return True
        q.append(now)
        return False

    @app.middleware("http")
    async def rate_limit(request: Request, call_next):
        path = request.url.path
        if path.startswith(RATE_LIMITED_PREFIXES) and request.method != "OPTIONS":
            key = request.client.host if request.client else "unknown"
            too_many = (path in LOGIN_PATHS and _limited(login_hits, key, settings.login_rate_limit_per_minute)) \
                or _limited(hits, key, settings.rate_limit_per_minute)
            if too_many:
                return JSONResponse(status_code=429, content={"error": {
                    "code": "RATE_LIMITED", "message": "Too many requests; please wait a minute and retry."}})
        return await call_next(request)

    @app.exception_handler(RequestValidationError)
    async def validation_handler(request: Request, exc: RequestValidationError):
        details = [{"field": ".".join(str(p) for p in e["loc"][1:]), "message": e["msg"].removeprefix("Value error, ")}
                   for e in exc.errors()]
        code = "UNSUPPORTED_REGION" if any("UNSUPPORTED_REGION" in d["message"] for d in details) else "VALIDATION_ERROR"
        return JSONResponse(status_code=422, content={"error": {"code": code, "message": "Invalid input", "details": details}})

    @app.exception_handler(HTTPException)
    async def http_handler(request: Request, exc: HTTPException):
        detail = exc.detail if isinstance(exc.detail, dict) else {"code": "HTTP_ERROR", "message": str(exc.detail)}
        return JSONResponse(status_code=exc.status_code, content={"error": detail})

    @app.get("/api/health")
    def health(request: Request):
        m = request.app.state.model
        return {"status": "ok", "model_loaded": m.available, "model_error": m.error,
                "model_version": m.metadata["model_version"] if m.metadata else None,
                "rules_loaded": len(request.app.state.rules.crops)}

    @app.get("/api/model/info")
    def model_info(request: Request):
        return request.app.state.model.info() | {"ranking": request.app.state.recommender.ranker.config}

    app.include_router(crop.router)
    app.include_router(weather.router)
    app.include_router(history.router)
    app.include_router(auth_router)
    app.include_router(officer_router)
    app.include_router(farmer_router)
    app.include_router(files_router)
    app.include_router(farmer_community)
    app.include_router(officer_community)
    return app


app = create_app()
