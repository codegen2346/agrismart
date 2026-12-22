"""Persistent models for authentication and officer broadcast alerts.

All timestamps are stored in UTC. SQLite drops tzinfo, so values read back are
normalised with ``as_utc``. Schema changes go through Alembic
(backend/migrations); ``Base.metadata`` is the single source for both.
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (JSON, Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Text,
                        UniqueConstraint)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


class Base(DeclarativeBase):
    pass


ROLES = ("farmer", "officer")
CATEGORIES = ("weather", "crop_disease", "pest_warning", "irrigation", "market_information", "government_schemes",
              "crop_insurance", "agricultural_advisory", "emergency", "general_announcement")
SEVERITIES = ("information", "advisory", "warning", "critical")
STATUSES = ("draft", "scheduled", "published", "expired", "cancelled", "revoked", "superseded")
FEEDBACK_TYPES = ("received", "understood", "need_assistance", "affected", "observation")


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    officer_profile: Mapped["OfficerProfile | None"] = relationship(back_populates="user", uselist=False)
    farmer_profile: Mapped["FarmerProfile | None"] = relationship(back_populates="user", uselist=False)
    __table_args__ = (CheckConstraint("role in ('farmer','officer')", name="ck_users_role"),)


class Session(Base):
    __tablename__ = "sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class OfficerProfile(Base):
    __tablename__ = "officer_profiles"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    designation: Mapped[str] = mapped_column(String(160), nullable=False)
    # {"state": "Andhra Pradesh", "districts": ["Srikakulam", "Kakinada"]}; districts null = whole state
    jurisdiction: Mapped[dict] = mapped_column(JSON, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(16), default="pending", nullable=False)
    user: Mapped[User] = relationship(back_populates="officer_profile")


class FarmerProfile(Base):
    __tablename__ = "farmer_profiles"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    state: Mapped[str | None] = mapped_column(String(80), index=True)
    district: Mapped[str | None] = mapped_column(String(80), index=True)
    village: Mapped[str | None] = mapped_column(String(120))
    region_id: Mapped[str | None] = mapped_column(String(40))          # existing broad agricultural region id
    active_crops: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    season: Mapped[str | None] = mapped_column(String(16))
    preferred_language: Mapped[str] = mapped_column(String(8), default="en", nullable=False)
    location_confirmed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    user: Mapped[User] = relationship(back_populates="farmer_profile")


class BroadcastAlert(Base):
    __tablename__ = "broadcast_alerts"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    officer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    client_request_id: Mapped[str | None] = mapped_column(String(64))
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    recommended_action: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(16), nullable=False)
    targeting_filters: Mapped[dict] = mapped_column(JSON, nullable=False)
    source_name: Mapped[str] = mapped_column(String(160), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(16), default="draft", index=True, nullable=False)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoke_reason: Mapped[str | None] = mapped_column(Text)
    requires_acknowledgement: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_test: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    origin: Mapped[str] = mapped_column(String(24), default="manual", nullable=False)  # manual | weather_assisted
    weather_basis: Mapped[dict | None] = mapped_column(JSON)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    supersedes_id: Mapped[int | None] = mapped_column(ForeignKey("broadcast_alerts.id"))
    correction_note: Mapped[str | None] = mapped_column(Text)
    attachment_name: Mapped[str | None] = mapped_column(String(200))
    attachment_path: Mapped[str | None] = mapped_column(String(300))
    attachment_mime: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    translations: Mapped[list["AlertTranslation"]] = relationship(back_populates="alert", cascade="all, delete-orphan")
    officer: Mapped[User] = relationship()
    __table_args__ = (
        UniqueConstraint("officer_id", "client_request_id", name="uq_alert_client_request"),
        Index("ix_alert_status_expiry", "status", "expires_at"),
        Index("ix_alert_status_schedule", "status", "scheduled_at"),
    )


class AlertTranslation(Base):
    __tablename__ = "alert_translations"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    alert_id: Mapped[int] = mapped_column(ForeignKey("broadcast_alerts.id", ondelete="CASCADE"), nullable=False)
    language: Mapped[str] = mapped_column(String(8), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    recommended_action: Mapped[str] = mapped_column(Text, nullable=False)
    review_status: Mapped[str] = mapped_column(String(24), default="officer_entered", nullable=False)
    alert: Mapped[BroadcastAlert] = relationship(back_populates="translations")
    __table_args__ = (UniqueConstraint("alert_id", "language", name="uq_translation_lang"),)


class AlertRecipient(Base):
    __tablename__ = "alert_recipients"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    alert_id: Mapped[int] = mapped_column(ForeignKey("broadcast_alerts.id", ondelete="CASCADE"), nullable=False)
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    # snapshot of targeting-relevant profile data at publication (for analytics; no contact data)
    district: Mapped[str | None] = mapped_column(String(80))
    crops: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    dismissed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (
        UniqueConstraint("alert_id", "farmer_id", name="uq_recipient"),
        Index("ix_recipient_farmer", "farmer_id", "alert_id"),
    )


class AlertAuditLog(Base):
    __tablename__ = "alert_audit_logs"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    alert_id: Mapped[int] = mapped_column(ForeignKey("broadcast_alerts.id", ondelete="CASCADE"), index=True, nullable=False)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))   # null = system scheduler
    action: Mapped[str] = mapped_column(String(32), nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    previous_status: Mapped[str | None] = mapped_column(String(16))
    new_status: Mapped[str | None] = mapped_column(String(16))
    reason: Mapped[str | None] = mapped_column(Text)
    details: Mapped[dict | None] = mapped_column(JSON)


class AlertFeedback(Base):
    __tablename__ = "alert_feedback"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    alert_id: Mapped[int] = mapped_column(ForeignKey("broadcast_alerts.id", ondelete="CASCADE"), index=True, nullable=False)
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    type: Mapped[str] = mapped_column(String(24), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    district: Mapped[str | None] = mapped_column(String(80))
    village: Mapped[str | None] = mapped_column(String(120))
    # need_assistance / observation need officer follow-up
    follow_up_status: Mapped[str] = mapped_column(String(16), default="none", nullable=False)  # none|pending|resolved
    review_status: Mapped[str | None] = mapped_column(String(16))  # observations: unverified|verified|not_confirmed
    officer_note: Mapped[str | None] = mapped_column(Text)
    resolved_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    # One response per type per farmer is enforced in the service (observations may repeat).
    __table_args__ = (Index("ix_feedback_alert_type", "alert_id", "type"),)


# ------------------------------------------------------------------ community disease early warning
INCIDENT_STATUSES = ("review_required", "further_review", "verified", "advisory_published", "dismissed", "resolved")
OPEN_INCIDENT_STATUSES = ("review_required", "further_review", "verified", "advisory_published")


class CommunityReport(Base):
    """One farmer's crop-disease observation shared (with consent) for officer monitoring.

    ``group_key`` = state|district|crop|disease|demo-flag; one report per farmer per group, so a single
    account can never inflate the count of independent reports.
    """
    __tablename__ = "community_reports"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    group_key: Mapped[str] = mapped_column(String(300), index=True, nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False)
    district: Mapped[str] = mapped_column(String(80), nullable=False)
    crop: Mapped[str] = mapped_column(String(40), nullable=False)
    suspected_disease: Mapped[str] = mapped_column(String(60), nullable=False)
    disease_label: Mapped[str] = mapped_column(String(120), nullable=False)
    source: Mapped[str] = mapped_column(String(32), nullable=False)          # demo_fixture
    sample_id: Mapped[str | None] = mapped_column(String(60))
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    consent: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    review_status: Mapped[str] = mapped_column(String(16), default="pending", nullable=False)  # pending|verified|dismissed
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    __table_args__ = (UniqueConstraint("farmer_id", "group_key", name="uq_community_report_farmer_group"),)


class CommunityIncident(Base):
    """A potential incident raised automatically when a group reaches the threshold; officers review it."""
    __tablename__ = "community_incidents"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    group_key: Mapped[str] = mapped_column(String(300), index=True, nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False)
    district: Mapped[str] = mapped_column(String(80), nullable=False)
    crop: Mapped[str] = mapped_column(String(40), nullable=False)
    suspected_disease: Mapped[str] = mapped_column(String(60), nullable=False)
    disease_label: Mapped[str] = mapped_column(String(120), nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    threshold: Mapped[int] = mapped_column(Integer, nullable=False)
    report_count: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="review_required", index=True, nullable=False)
    officer_note: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    alert_id: Mapped[int | None] = mapped_column(ForeignKey("broadcast_alerts.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
