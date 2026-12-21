"""Recommendation history persistence.

Works with SQLite (local development default) or PostgreSQL (set
DATABASE_URL=postgresql+psycopg://...). AgriSmart's existing login is
front-end only, so the server cannot verify who a farmer is. Until real
authentication exists, each browser gets a random secret *owner token*; only
its SHA-256 hash is stored, and every query is filtered by it, so one owner
cannot list or read another owner's records.
"""
from __future__ import annotations

import hashlib
import json
import secrets
import uuid
from datetime import datetime, timezone

from sqlalchemy import (Column, DateTime, Integer, MetaData, String, Table, Text, create_engine, delete, insert,
                        select, update)

metadata = MetaData()
recommendations = Table(
    "recommendations", metadata,
    Column("id", String(36), primary_key=True),
    Column("owner_hash", String(64), index=True, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("model_version", String(32)),
    Column("mode", String(16)),
    Column("farm_profile", Text, nullable=False),       # JSON: location, area, soil type, season, water
    Column("soil_test", Text),                          # JSON
    Column("environment_snapshot", Text),               # JSON: climate used
    Column("result", Text, nullable=False),             # JSON: ranked crops summary
    Column("selected_crop", String(40)),
    Column("feedback", Text),
    Column("rating", Integer),
)


def new_token() -> str:
    return secrets.token_urlsafe(32)


def owner_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class HistoryStore:
    def __init__(self, url: str):
        kw = {"connect_args": {"check_same_thread": False}} if url.startswith("sqlite") else {"pool_pre_ping": True}
        self.engine = create_engine(url, **kw)
        metadata.create_all(self.engine)

    def save(self, token: str, rec: dict, selected_crop: str | None) -> str:
        req = rec["input_summary"]
        hid = str(uuid.uuid4())
        with self.engine.begin() as c:
            c.execute(insert(recommendations).values(
                id=hid, owner_hash=owner_hash(token), created_at=datetime.now(timezone.utc),
                model_version=rec.get("model_version"), mode=req.get("mode"),
                farm_profile=json.dumps({k: req.get(k) for k in (
                    "location", "farm_area", "area_unit", "soil_type", "season", "irrigation",
                    "irrigation_source", "water_availability", "previous_crop", "budget_inr", "objective")}),
                soil_test=json.dumps(req.get("soil")),
                environment_snapshot=json.dumps(rec.get("climate_used")),
                result=json.dumps({
                    "recommendation_id": rec["recommendation_id"],
                    "recommendations": [{"crop_id": r["crop_id"], "name": r["name"], "final_score": r["final_score"],
                                         "status": r["status"]} for r in rec["recommendations"]],
                    "certainty": rec["certainty"], "timestamp": rec["timestamp"]}),
                selected_crop=selected_crop))
        return hid

    def list(self, token: str, limit: int = 50) -> list[dict]:
        with self.engine.connect() as c:
            rows = c.execute(select(recommendations).where(recommendations.c.owner_hash == owner_hash(token))
                             .order_by(recommendations.c.created_at.desc()).limit(limit)).mappings().all()
        return [self._row(r) for r in rows]

    def update(self, token: str, hid: str, **fields) -> bool:
        with self.engine.begin() as c:
            res = c.execute(update(recommendations).where(recommendations.c.id == hid,
                                                          recommendations.c.owner_hash == owner_hash(token))
                            .values(**{k: v for k, v in fields.items() if v is not None}))
        return res.rowcount > 0

    def delete(self, token: str, hid: str) -> bool:
        with self.engine.begin() as c:
            res = c.execute(delete(recommendations).where(recommendations.c.id == hid,
                                                          recommendations.c.owner_hash == owner_hash(token)))
        return res.rowcount > 0

    @staticmethod
    def _row(r) -> dict:
        return {
            "id": r["id"], "created_at": r["created_at"].isoformat() if r["created_at"] else None,
            "model_version": r["model_version"], "mode": r["mode"],
            "farm_profile": json.loads(r["farm_profile"]), "soil_test": json.loads(r["soil_test"] or "null"),
            "environment_snapshot": json.loads(r["environment_snapshot"] or "null"),
            "result": json.loads(r["result"]), "selected_crop": r["selected_crop"],
            "feedback": r["feedback"], "rating": r["rating"],
        }
