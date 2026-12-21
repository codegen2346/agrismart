"""Server-side audience targeting.

Rules:
* Only farmers with a *confirmed* registered farm location (state + district)
  are matched. A broad agricultural region never implies a district, and
  device GPS is never used.
* Every match is intersected with the officer's jurisdiction, so even
  "all farmers" means "all farmers in my jurisdiction".
* Filters combine with AND across kinds and OR within one kind.
"""
from __future__ import annotations

from collections import Counter

from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession

from .models import FarmerProfile, User

REGION_IDS = ("punjab_plains", "deccan_plateau", "coastal_south", "central_india", "eastern_deltas")
SEASONS = ("kharif", "rabi", "zaid")
FILTER_KEYS = ("region_ids", "states", "districts", "villages", "crops", "seasons")


class TargetingError(ValueError):
    def __init__(self, code: str, message: str, status: int = 422):
        super().__init__(message)
        self.code, self.message, self.status = code, message, status


def norm(s: str | None) -> str | None:
    return " ".join(s.split()).casefold() if s and s.strip() else None


def clean_filters(raw: dict) -> dict:
    out = {"audience": raw.get("audience", "filtered")}
    for k in FILTER_KEYS:
        vals = raw.get(k) or []
        seen, cleaned = set(), []
        for v in vals:
            v = " ".join(str(v).split())
            if v and v.casefold() not in seen:
                seen.add(v.casefold())
                cleaned.append(v)
        out[k] = cleaned
    return out


def validate(filters: dict, jurisdiction: dict, known_crops: set[str]) -> None:
    aud = filters["audience"]
    has_filters = any(filters[k] for k in FILTER_KEYS)
    if aud not in ("all", "filtered"):
        raise TargetingError("INVALID_AUDIENCE", "Audience must be 'all' or 'filtered'.")
    if aud == "all" and has_filters:
        raise TargetingError("INVALID_AUDIENCE", "'All farmers in my jurisdiction' cannot be combined with filters.")
    if aud == "filtered" and not has_filters:
        raise TargetingError("INVALID_AUDIENCE", "Choose at least one area, crop or season, or select all farmers in your jurisdiction.")
    j_state, j_districts = norm(jurisdiction.get("state")), jurisdiction.get("districts")
    for s in filters["states"]:
        if norm(s) != j_state:
            raise TargetingError("OUT_OF_JURISDICTION", f"'{s}' is outside your authorised jurisdiction.", 403)
    if j_districts:
        allowed = {norm(d) for d in j_districts}
        for d in filters["districts"]:
            if norm(d) not in allowed:
                raise TargetingError("OUT_OF_JURISDICTION", f"District '{d}' is outside your authorised jurisdiction.", 403)
    if filters["villages"] and not filters["districts"]:
        raise TargetingError("VILLAGE_NEEDS_DISTRICT", "Select the district(s) the villages belong to; village names repeat across districts.")
    bad_regions = [r for r in filters["region_ids"] if r not in REGION_IDS]
    if bad_regions:
        raise TargetingError("UNKNOWN_REGION", f"Unknown agricultural region: {', '.join(bad_regions)}.")
    bad_crops = [c for c in filters["crops"] if c not in known_crops]
    if bad_crops:
        raise TargetingError("UNKNOWN_CROP", f"Unknown crop: {', '.join(bad_crops)}.")
    bad_seasons = [s for s in filters["seasons"] if s not in SEASONS]
    if bad_seasons:
        raise TargetingError("UNKNOWN_SEASON", f"Unknown season: {', '.join(bad_seasons)}.")


def in_jurisdiction(p: FarmerProfile, jurisdiction: dict) -> bool:
    if not p.location_confirmed or norm(p.state) != norm(jurisdiction.get("state")) or not p.district:
        return False
    j_districts = jurisdiction.get("districts")
    return not j_districts or norm(p.district) in {norm(d) for d in j_districts}


def matches(p: FarmerProfile, f: dict) -> bool:
    if f["region_ids"] and p.region_id not in f["region_ids"]:
        return False
    if f["states"] and norm(p.state) not in {norm(s) for s in f["states"]}:
        return False
    if f["districts"] and norm(p.district) not in {norm(d) for d in f["districts"]}:
        return False
    if f["villages"] and norm(p.village) not in {norm(v) for v in f["villages"]}:
        return False
    if f["crops"] and not set(p.active_crops or []) & set(f["crops"]):
        return False
    if f["seasons"] and p.season not in f["seasons"]:
        return False
    return True


def farmers_in_jurisdiction(db: DbSession, jurisdiction: dict) -> tuple[list[FarmerProfile], int]:
    """Return (confirmed farmers inside the jurisdiction, farmers in the state excluded for unconfirmed location)."""
    rows = db.scalars(select(FarmerProfile).join(User, User.id == FarmerProfile.user_id)
                      .where(User.is_active.is_(True), User.role == "farmer")).all()
    j_state = norm(jurisdiction.get("state"))
    inside = [p for p in rows if in_jurisdiction(p, jurisdiction)]
    unconfirmed = sum(1 for p in rows if not p.location_confirmed and norm(p.state) == j_state)
    return inside, unconfirmed


def resolve(db: DbSession, filters: dict, jurisdiction: dict) -> dict:
    pool, unconfirmed = farmers_in_jurisdiction(db, jurisdiction)
    chosen = [p for p in pool if filters["audience"] == "all" or matches(p, filters)]
    by_district = Counter(p.district for p in chosen)
    by_crop = Counter(c for p in chosen for c in (p.active_crops or []))
    by_lang = Counter(p.preferred_language for p in chosen)
    return {"profiles": chosen, "eligible_count": len(chosen), "excluded_unconfirmed_location": unconfirmed,
            "by_district": dict(by_district), "by_crop": dict(by_crop), "by_language": dict(by_lang)}
