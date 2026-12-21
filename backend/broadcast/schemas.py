"""Request schemas for auth, officer broadcast and farmer alert endpoints."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .models import CATEGORIES, SEVERITIES

Category = Literal[CATEGORIES]  # type: ignore[valid-type]
Severity = Literal[SEVERITIES]  # type: ignore[valid-type]
Lang = Literal["en", "te", "hi", "ta", "kn", "mr"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


def _utc(v: datetime | None) -> datetime | None:
    if v is None:
        return None
    if v.tzinfo is None:
        raise ValueError("Timestamp must include a timezone offset (e.g. +05:30 or Z)")
    return v.astimezone(timezone.utc)


class LoginBody(Strict):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=200)


class RegisterBody(Strict):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=8, max_length=200)
    preferred_language: Lang = "en"


class DemoLoginBody(Strict):
    email: str


class FarmerProfileBody(Strict):
    state: str = Field(min_length=2, max_length=80)
    district: str = Field(min_length=2, max_length=80)
    village: str | None = Field(default=None, max_length=120)
    region_id: str | None = Field(default=None, max_length=40)
    active_crops: list[str] = Field(default_factory=list, max_length=10)
    season: Literal["kharif", "rabi", "zaid"] | None = None
    preferred_language: Lang = "en"
    confirm_location: bool = Field(description="Farmer confirms this is the registered farm location")

    @model_validator(mode="after")
    def _confirm(self):
        if not self.confirm_location:
            raise ValueError("LOCATION_NOT_CONFIRMED: please confirm your farm location")
        return self


class Targeting(Strict):
    audience: Literal["all", "filtered"] = "filtered"
    region_ids: list[str] = Field(default_factory=list, max_length=10)
    states: list[str] = Field(default_factory=list, max_length=5)
    districts: list[str] = Field(default_factory=list, max_length=50)
    villages: list[str] = Field(default_factory=list, max_length=100)
    crops: list[str] = Field(default_factory=list, max_length=30)
    seasons: list[Literal["kharif", "rabi", "zaid"]] = Field(default_factory=list, max_length=3)


class TranslationIn(Strict):
    title: str = Field(min_length=3, max_length=160)
    message: str = Field(min_length=10, max_length=4000)
    recommended_action: str = Field(min_length=3, max_length=2000)


class AlertIn(Strict):
    """English content lives in the top-level fields; other reviewed versions in ``translations``."""
    client_request_id: str | None = Field(default=None, max_length=64)
    title: str = Field(min_length=3, max_length=160)
    category: Category
    description: str = Field(min_length=10, max_length=4000)
    recommended_action: str = Field(min_length=3, max_length=2000)
    severity: Severity
    targeting: Targeting
    translations: dict[Lang, TranslationIn] = Field(default_factory=dict)
    source_name: str = Field(min_length=2, max_length=160)
    source_url: str | None = Field(default=None, max_length=500)
    expires_at: datetime
    requires_acknowledgement: bool = False
    is_test: bool = False

    @field_validator("expires_at")
    @classmethod
    def _tz(cls, v):
        return _utc(v)

    @field_validator("source_url")
    @classmethod
    def _url(cls, v):
        if v and not v.startswith(("https://", "http://")):
            raise ValueError("Source URL must start with http:// or https://")
        return v or None

    @field_validator("translations")
    @classmethod
    def _no_en(cls, v):
        if "en" in v:
            raise ValueError("English text goes in the main fields, not in translations")
        return v


class PublishBody(Strict):
    confirm: bool
    confirm_reviewed_weather_draft: bool = False


class ScheduleBody(Strict):
    scheduled_at: datetime
    confirm: bool
    @field_validator("scheduled_at")
    @classmethod
    def _tz(cls, v):
        return _utc(v)


class ReasonBody(Strict):
    reason: str = Field(min_length=5, max_length=1000)


class ExtendBody(Strict):
    expires_at: datetime
    reason: str = Field(min_length=5, max_length=1000)
    @field_validator("expires_at")
    @classmethod
    def _tz(cls, v):
        return _utc(v)


class CorrectBody(Strict):
    correction_note: str = Field(min_length=5, max_length=1000)
    alert: AlertIn
    confirm: bool


class WeatherDraftBody(Strict):
    latitude: float = Field(ge=6.0, le=37.6)
    longitude: float = Field(ge=68.0, le=97.5)
    location_label: str = Field(min_length=2, max_length=120)
    district: str | None = Field(default=None, max_length=80)


class DeliveredBody(Strict):
    alert_ids: list[int] = Field(min_length=1, max_length=200)


class FeedbackIn(Strict):
    type: Literal["received", "understood", "need_assistance", "affected", "observation"]
    description: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def _desc(self):
        if self.type == "observation" and not (self.description and len(self.description) >= 5):
            raise ValueError("Describe what you observed (at least 5 characters)")
        return self


class FeedbackUpdate(Strict):
    follow_up_status: Literal["pending", "resolved"] | None = None
    review_status: Literal["unverified", "verified", "not_confirmed"] | None = None
    officer_note: str | None = Field(default=None, max_length=1000)
