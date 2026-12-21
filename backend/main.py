"""AgriSmart crop recommendation API.

    uvicorn backend.main:app --reload --port 8000
"""
from __future__ import annotations

import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import Settings, get_settings
from .routes import crop, history, weather
from .services.crop_rules import RuleEngine
from .services.history import HistoryStore
from .services.prediction import ModelService
from .services.ranking import Ranker
from .services.recommender import Recommender
from .services.weather import WeatherService

RATE_LIMITED_PREFIXES = ("/api/crop/", "/api/economics/", "/api/weather/", "/api/recommendations/")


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
        yield

    app = FastAPI(title="AgriSmart Crop Recommendation API", version="1.0.0", lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=False,
                       allow_methods=["GET", "POST", "PATCH", "DELETE"], allow_headers=["Content-Type", "X-Owner-Token"])

    hits: dict[str, deque] = defaultdict(deque)

    @app.middleware("http")
    async def rate_limit(request: Request, call_next):
        if request.url.path.startswith(RATE_LIMITED_PREFIXES) and request.method != "OPTIONS":
            key = request.client.host if request.client else "unknown"
            now, q = time.monotonic(), hits[key]
            while q and now - q[0] > 60:
                q.popleft()
            if len(q) >= settings.rate_limit_per_minute:
                return JSONResponse(status_code=429, content={"error": {
                    "code": "RATE_LIMITED", "message": "Too many requests; please wait a minute and retry."}})
            q.append(now)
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
    return app


app = create_app()
