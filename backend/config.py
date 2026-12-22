"""Runtime configuration from environment variables (see .env.example)."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT / "backend"
load_dotenv(ROOT / ".env")


def _bool(name: str, default: str) -> bool:
    return os.getenv(name, default).strip().lower() in ("1", "true", "yes", "on")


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
    # ---- broadcast alerts / authentication
    app_env: str = field(default_factory=lambda: os.getenv("AGRISMART_ENV", "development").lower())
    session_ttl_hours: float = field(default_factory=lambda: float(os.getenv("SESSION_TTL_HOURS", "12")))
    session_cookie_secure: bool = field(default_factory=lambda: _bool("SESSION_COOKIE_SECURE", "false"))
    session_cookie_samesite: str = field(default_factory=lambda: os.getenv("SESSION_COOKIE_SAMESITE", "lax").lower())
    demo_login_requested: bool = field(default_factory=lambda: _bool("DEMO_LOGIN_ENABLED", "true"))
    demo_seed_on_startup: bool = field(default_factory=lambda: _bool("DEMO_SEED_ON_STARTUP", "true"))
    auto_migrate: bool = field(default_factory=lambda: _bool("AUTO_MIGRATE", "true"))
    scheduler_interval_s: float = field(default_factory=lambda: float(os.getenv("ALERT_SCHEDULER_INTERVAL_SECONDS", "15")))
    sse_heartbeat_s: float = field(default_factory=lambda: float(os.getenv("SSE_HEARTBEAT_SECONDS", "15")))
    login_rate_limit_per_minute: int = field(default_factory=lambda: int(os.getenv("LOGIN_RATE_LIMIT_PER_MINUTE", "10")))
    upload_dir: Path = field(default_factory=lambda: Path(os.getenv("UPLOAD_DIR", BACKEND_DIR / "data" / "uploads")))
    # ---- community disease early warning (demonstration scenario; never in production)
    community_demo_requested: bool = field(default_factory=lambda: _bool("COMMUNITY_DEMO_ENABLED", "true"))
    community_threshold: int = field(default_factory=lambda: int(os.getenv("COMMUNITY_DEMO_THRESHOLD", "5")))
    community_window_days: int = field(default_factory=lambda: int(os.getenv("COMMUNITY_WINDOW_DAYS", "14")))

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def demo_login_enabled(self) -> bool:
        """Password-less sign-in to seeded *test* accounts: never available in production."""
        return self.demo_login_requested and not self.is_production

    @property
    def community_demo_enabled(self) -> bool:
        """Seeded Rice Blast demonstration scenario + its reset button: local demonstration only."""
        return self.community_demo_requested and not self.is_production


def get_settings() -> Settings:
    return Settings()
