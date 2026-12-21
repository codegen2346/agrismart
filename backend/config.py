"""Runtime configuration from environment variables (see .env.example)."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT / "backend"
load_dotenv(ROOT / ".env")


def _list(name: str, default: str) -> list[str]:
    return [v.strip() for v in os.getenv(name, default).split(",") if v.strip()]


@dataclass
class Settings:
    model_dir: Path = field(default_factory=lambda: Path(os.getenv("MODEL_DIR", ROOT / "ml" / "models")))
    rules_path: Path = field(default_factory=lambda: Path(os.getenv("RULES_PATH", BACKEND_DIR / "data" / "crop_rules.json")))
    ranking_path: Path = field(default_factory=lambda: Path(os.getenv("RANKING_CONFIG_PATH", BACKEND_DIR / "data" / "ranking_config.json")))
    database_url: str = field(default_factory=lambda: os.getenv("DATABASE_URL", f"sqlite:///{(BACKEND_DIR / 'data' / 'agrismart.db').as_posix()}"))
    cors_origins: list[str] = field(default_factory=lambda: _list("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"))
    open_meteo_forecast_url: str = field(default_factory=lambda: os.getenv("OPEN_METEO_FORECAST_URL", "https://api.open-meteo.com/v1/forecast"))
    open_meteo_archive_url: str = field(default_factory=lambda: os.getenv("OPEN_METEO_ARCHIVE_URL", "https://archive-api.open-meteo.com/v1/archive"))
    open_meteo_geocoding_url: str = field(default_factory=lambda: os.getenv("OPEN_METEO_GEOCODING_URL", "https://geocoding-api.open-meteo.com/v1/search"))
    weather_timeout_s: float = field(default_factory=lambda: float(os.getenv("WEATHER_TIMEOUT_SECONDS", "10")))
    climate_timeout_s: float = field(default_factory=lambda: float(os.getenv("CLIMATE_TIMEOUT_SECONDS", "45")))
    climate_years: int = field(default_factory=lambda: int(os.getenv("CLIMATE_YEARS", "10")))
    cache_dir: Path = field(default_factory=lambda: Path(os.getenv("CACHE_DIR", BACKEND_DIR / ".cache")))
    rate_limit_per_minute: int = field(default_factory=lambda: int(os.getenv("RATE_LIMIT_PER_MINUTE", "60")))
    log_level: str = field(default_factory=lambda: os.getenv("LOG_LEVEL", "INFO"))


def get_settings() -> Settings:
    return Settings()
