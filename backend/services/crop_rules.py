"""Agricultural feasibility engine (Layer 2).

Evaluates every crop against structured rules from backend/data/crop_rules.json.
Each factor returns a 0..1 compatibility score, a status and farmer-readable
reasons. A failed *mandatory* constraint makes the crop unsuitable whatever the
ML model says. Everything else is a preference that lowers the score.

Reasons are machine-readable ({code, kind, params}) plus an English `text`, so
the frontend can translate them.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

# Mapping of AgriSmart soil types to FAO EcoCrop texture classes. This mapping
# is an AgriSmart assumption (documented in docs/crop_recommendation.md).
SOIL_TEXTURE = {
    "alluvial": ["medium"],
    "black": ["heavy"],
    "red": ["light", "medium"],
    "clay_loam": ["heavy", "medium"],
    "sandy_loam": ["light"],
    "clay": ["heavy"],
    "laterite": ["light", "medium"],
}
WATER_ORD = {"low": 1, "moderate": 2, "high": 3}
CEREALS = {"rice", "maize", "sorghum", "pearl_millet", "foxtail_millet", "wheat"}
CONDITIONAL_BELOW = 0.7
SRC_ROTATION = "FAO Conservation Agriculture principles — crop diversification and rotation"


@dataclass
class FarmContext:
    season: str
    soil_type: str
    irrigation: str
    water_availability: str
    ph: float | None = None
    season_temp: float | None = None
    annual_temp: float | None = None
    annual_rain: float | None = None
    season_rain: float | None = None
    elevation_m: float | None = None
    previous_crop: str | None = None
    preferred_duration: str = "any"


@dataclass
class Factor:
    name: str
    score: float | None
    status: str  # suitable | conditional | unsuitable | not_applicable | missing
    mandatory_failed: bool = False
    reasons: list[dict] = field(default_factory=list)
    sources: list[str] = field(default_factory=list)


def reason(code: str, kind: str, text: str, **params) -> dict:
    return {"code": code, "kind": kind, "text": text, "params": params}


def _ramp(v: float, opt: list, abs_: list) -> float:
    """1 inside optimum, linear to 0 at the absolute limits."""
    lo_o, hi_o = opt
    lo_a, hi_a = abs_
    if lo_o <= v <= hi_o:
        return 1.0
    if v < lo_o:
        return max(0.0, (v - lo_a) / (lo_o - lo_a)) if lo_o > lo_a else 0.0
    return max(0.0, (hi_a - v) / (hi_a - hi_o)) if hi_a > hi_o else 0.0


def _status(score: float) -> str:
    return "suitable" if score >= CONDITIONAL_BELOW else "conditional"


class RuleEngine:
    def __init__(self, path: Path):
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        self.meta = {k: v for k, v in data.items() if k != "crops"}
        self.crops = {c["id"]: c for c in data["crops"]}
        self.by_label = {c["ml_label"]: c for c in data["crops"] if c["ml_label"]}

    # ----------------------------------------------------------------- season
    def season(self, crop: dict, ctx: FarmContext) -> Factor:
        if crop["perennial"]:
            return Factor("season", 0.8, "not_applicable", reasons=[reason(
                "SEASON_PERENNIAL", "info",
                "This is a perennial/plantation crop. It occupies the land for one or more years, so the season choice matters less than long-term water and climate.")])
        seasons = crop["seasons"]
        if ctx.season in seasons:
            src = crop["season_sources"].get(ctx.season)
            review = "requires expert review" in (src or "")
            return Factor("season", 1.0, "suitable", sources=[src] if src else [], reasons=[reason(
                "SEASON_MATCH", "positive" if not review else "info",
                f"{ctx.season.title()} is a recognised growing season for this crop"
                + (" (local sowing calendar should be confirmed with your agriculture officer)." if review else "."),
                season=ctx.season, needs_review=review)])
        return Factor("season", 0.0, "unsuitable", mandatory_failed=True,
                      sources=[s for s in crop["season_sources"].values()], reasons=[reason(
            "SEASON_MISMATCH", "negative",
            f"Not normally grown in {ctx.season.title()}; usual season(s): {', '.join(s.title() for s in seasons)}.",
            season=ctx.season, usual=seasons)])

    # ------------------------------------------------------------ temperature
    def temperature(self, crop: dict, ctx: FarmContext) -> Factor:
        eco = crop["ecocrop"]
        t = ctx.annual_temp if crop["perennial"] else ctx.season_temp
        basis = "annual" if crop["perennial"] else "season"
        if t is None:
            return Factor("temperature", None, "missing", reasons=[reason(
                "TEMP_MISSING", "missing", "Temperature data is not available, so climate fit could not be checked.")])
        lo_a, hi_a = eco["temp_abs"]
        if t < lo_a or t > hi_a:
            return Factor("temperature", 0.0, "unsuitable", mandatory_failed=True, sources=[eco["source"]], reasons=[reason(
                "TEMP_OUTSIDE_ABSOLUTE", "negative",
                f"Average {basis} temperature {t:.1f}°C is outside the survivable range for this crop ({lo_a:g}–{hi_a:g}°C).",
                value=round(t, 1), min=lo_a, max=hi_a, basis=basis)])
        s = _ramp(t, eco["temp_opt"], eco["temp_abs"])
        lo_o, hi_o = eco["temp_opt"]
        if s == 1.0:
            r = reason("TEMP_OPTIMAL", "positive",
                       f"Average {basis} temperature {t:.1f}°C is within the ideal range ({lo_o:g}–{hi_o:g}°C).",
                       value=round(t, 1), min=lo_o, max=hi_o, basis=basis)
        else:
            r = reason("TEMP_MARGINAL", "warning",
                       f"Average {basis} temperature {t:.1f}°C is outside the ideal range ({lo_o:g}–{hi_o:g}°C); expect lower yields.",
                       value=round(t, 1), min=lo_o, max=hi_o, basis=basis)
        return Factor("temperature", s, _status(s), sources=[eco["source"]], reasons=[r])

    # --------------------------------------------------------------- rainfall
    def rainfall(self, crop: dict, ctx: FarmContext) -> Factor:
        eco = crop["ecocrop"]
        r = ctx.annual_rain
        if r is None:
            return Factor("rainfall", None, "missing", reasons=[reason(
                "RAIN_MISSING", "missing", "Historical rainfall is not available for your location.")])
        lo_o, hi_o = eco["rain_annual_opt"]
        lo_a, hi_a = eco["rain_annual_abs"]
        irrigated = ctx.irrigation != "none"
        if r > hi_a:
            return Factor("rainfall", 0.2, "conditional", sources=[eco["source"]], reasons=[reason(
                "RAIN_EXCESS", "warning",
                f"Annual rainfall ({r:.0f} mm) is above what this crop tolerates ({hi_a:g} mm); waterlogging and disease risk.",
                value=round(r), max=hi_a)])
        s = _ramp(r, [lo_o, hi_o], [lo_a, hi_a])
        if s == 1.0:
            rr = reason("RAIN_OPTIMAL", "positive",
                        f"Annual rainfall ({r:.0f} mm) is within the ideal range for this crop ({lo_o:g}–{hi_o:g} mm).",
                        value=round(r), min=lo_o, max=hi_o)
        elif r < lo_o and irrigated:
            s = max(s, 0.7)
            rr = reason("RAIN_LOW_IRRIGATED", "info",
                        f"Annual rainfall ({r:.0f} mm) is below the ideal {lo_o:g} mm, but you have irrigation to cover the gap.",
                        value=round(r), min=lo_o)
        elif r < lo_o:
            rr = reason("RAIN_LOW", "warning",
                        f"Annual rainfall ({r:.0f} mm) is below the ideal {lo_o:g} mm for this crop.",
                        value=round(r), min=lo_o)
        else:
            rr = reason("RAIN_HIGH", "warning",
                        f"Annual rainfall ({r:.0f} mm) is above the ideal {hi_o:g} mm; drainage is important.",
                        value=round(r), max=hi_o)
        return Factor("rainfall", s, _status(s), sources=[eco["source"]], reasons=[rr])

    # ------------------------------------------------------------------- soil
    def soil(self, crop: dict, ctx: FarmContext) -> Factor:
        eco = crop["ecocrop"]
        parts, reasons, failed = [], [], False
        if ctx.ph is not None:
            lo_a, hi_a = eco["ph_abs"]
            lo_o, hi_o = eco["ph_opt"]
            if ctx.ph < lo_a or ctx.ph > hi_a:
                failed = True
                parts.append(0.0)
                reasons.append(reason("PH_OUTSIDE_ABSOLUTE", "negative",
                                      f"Soil pH {ctx.ph:.1f} is outside the range this crop tolerates ({lo_a:g}–{hi_a:g}).",
                                      value=ctx.ph, min=lo_a, max=hi_a))
            else:
                s = _ramp(ctx.ph, eco["ph_opt"], eco["ph_abs"])
                parts.append(s)
                reasons.append(reason("PH_OPTIMAL" if s == 1 else "PH_MARGINAL", "positive" if s == 1 else "warning",
                                      f"Soil pH {ctx.ph:.1f} is {'within' if s == 1 else 'outside'} the ideal range ({lo_o:g}–{hi_o:g})"
                                      + ("." if s == 1 else "; soil amendment (lime or gypsum) may be needed — confirm with a soil test lab."),
                                      value=ctx.ph, min=lo_o, max=hi_o))
        else:
            reasons.append(reason("PH_MISSING", "missing", "Soil pH not provided. A soil test would improve this recommendation."))
        tex = SOIL_TEXTURE.get(ctx.soil_type, [])
        opt, abs_ = eco["texture_opt"], eco["texture_abs"]
        if opt is None and abs_ is None:
            reasons.append(reason("TEXTURE_NO_DATA", "missing", "No soil texture preference is recorded for this crop."))
        elif opt and ("wide" in opt or set(tex) & set(opt)):
            parts.append(1.0)
            reasons.append(reason("SOIL_MATCH", "positive", "Your soil type suits this crop.", soil=ctx.soil_type))
        elif abs_ and ("wide" in abs_ or set(tex) & set(abs_)):
            parts.append(0.6)
            reasons.append(reason("SOIL_TOLERATED", "warning",
                                  "Your soil type is tolerated but not ideal for this crop.", soil=ctx.soil_type))
        else:
            parts.append(0.2)
            reasons.append(reason("SOIL_POOR", "warning",
                                  "Your soil type is a poor match for this crop (texture outside the recorded range).",
                                  soil=ctx.soil_type))
        if failed:
            return Factor("soil", 0.0, "unsuitable", mandatory_failed=True, reasons=reasons, sources=[eco["source"]])
        if not parts:
            return Factor("soil", None, "missing", reasons=reasons)
        s = sum(parts) / len(parts)
        return Factor("soil", s, _status(s), reasons=reasons, sources=[eco["source"]])

    # ------------------------------------------------------------------ water
    @staticmethod
    def _irrigation_level(ctx: FarmContext) -> int:
        if ctx.irrigation == "none":
            return 0
        table = {("partial", "low"): 1, ("partial", "moderate"): 2, ("partial", "high"): 2,
                 ("full", "low"): 1, ("full", "moderate"): 2, ("full", "high"): 3}
        return table[(ctx.irrigation, ctx.water_availability)]

    def water(self, crop: dict, ctx: FarmContext) -> Factor:
        w = crop["water"]
        need_ord = WATER_ORD.get(w["category"], 2)
        need = w["need_mm_season"]
        rain = ctx.annual_rain if crop["perennial"] else ctx.season_rain
        irr = self._irrigation_level(ctx)
        src = [w["source"]]
        cat = w["category"]
        cover = (rain / need[0]) if (need and rain is not None) else None
        if cover is not None and cover >= 1.0 and cat != "high":
            return Factor("water", 1.0, "suitable", sources=src, reasons=[reason(
                "RAIN_COVERS_NEED", "positive",
                f"Average {'annual' if crop['perennial'] else 'season'} rainfall ({rain:.0f} mm) usually meets this crop's water need "
                f"({need[0]:g}–{need[1]:g} mm); dry years still need a backup.", rain=round(rain), need_min=need[0], need_max=need[1])])
        if irr >= need_ord:
            return Factor("water", 1.0, "suitable", sources=src, reasons=[reason(
                "IRRIGATION_MATCHES", "positive",
                f"Your irrigation and water availability match this crop's {cat} water requirement.", need=cat)])
        if cover is not None and cover >= 1.0:  # high-need crop, rain covers on average
            return Factor("water", 0.8, "suitable", sources=src, reasons=[reason(
                "RAIN_COVERS_HIGH_NEED", "info",
                f"Rainfall ({rain:.0f} mm) covers the minimum need on average, but this is a high-water crop; a dependable water source reduces risk.",
                rain=round(rain), need_min=need[0])])
        if irr == 0:
            if cover is not None and cover < 0.6:
                return Factor("water", 0.0, "unsuitable", mandatory_failed=True, sources=src, reasons=[reason(
                    "RAINFED_DEFICIT", "negative",
                    f"Without irrigation, rainfall ({rain:.0f} mm) covers less than 60% of the minimum water need ({need[0]:g} mm).",
                    rain=round(rain), need_min=need[0])])
            if cover is None and ctx.annual_rain is not None and ctx.annual_rain < crop["ecocrop"]["rain_annual_abs"][0]:
                rmin = crop["ecocrop"]["rain_annual_abs"][0]
                return Factor("water", 0.0, "unsuitable", mandatory_failed=True, sources=[crop["ecocrop"]["source"]], reasons=[reason(
                    "RAINFED_BELOW_MIN", "negative",
                    f"Without irrigation, annual rainfall ({ctx.annual_rain:.0f} mm) is below this crop's minimum ({rmin:g} mm).",
                    rain=round(ctx.annual_rain), min=rmin)])
            if cover is not None:
                return Factor("water", 0.4, "conditional", sources=src, reasons=[reason(
                    "RAINFED_PARTIAL", "warning",
                    f"Rainfed only: rainfall ({rain:.0f} mm) covers about {cover * 100:.0f}% of the minimum water need. Drought risk.",
                    rain=round(rain), pct=round(cover * 100))])
            s = 0.2 if need_ord == 3 else 0.5
            return Factor("water", s, "conditional", sources=src, reasons=[reason(
                "NO_IRRIGATION_UNCERTAIN", "warning",
                f"No irrigation and this crop has a {cat} water requirement; water availability is a limiting factor.", need=cat)])
        return Factor("water", 0.55, "conditional", sources=src, reasons=[reason(
            "WATER_LIMITING", "warning",
            f"Your available water is below this crop's {cat} requirement; water is a limiting factor.", need=cat)])

    # --------------------------------------------------------------- regional
    def regional(self, crop: dict, ctx: FarmContext) -> Factor:
        reasons, failed = [], False
        for c in crop["regional_constraints"]:
            if c["type"] == "min_elevation_m":
                if ctx.elevation_m is None:
                    reasons.append(reason("ELEVATION_UNKNOWN", "missing",
                                          f"Needs elevation above about {c['value']} m; your elevation is unknown. {c['explanation']}",
                                          min=c["value"]))
                elif ctx.elevation_m < c["value"]:
                    failed = c["mandatory"]
                    reasons.append(reason("ELEVATION_TOO_LOW", "negative",
                                          f"Your farm is at about {ctx.elevation_m:.0f} m; this crop needs at least {c['value']} m. {c['explanation']}",
                                          value=round(ctx.elevation_m), min=c["value"]))
                else:
                    reasons.append(reason("ELEVATION_OK", "positive", "Your farm elevation suits this crop.", value=round(ctx.elevation_m)))
        if not crop["regional_constraints"]:
            return Factor("regional", None, "not_applicable")
        srcs = [c["source"] for c in crop["regional_constraints"]]
        if failed:
            return Factor("regional", 0.0, "unsuitable", mandatory_failed=True, reasons=reasons, sources=srcs)
        return Factor("regional", None, "suitable", reasons=reasons, sources=srcs)

    # ------------------------------------------------------- preferences only
    def preferences(self, crop: dict, ctx: FarmContext, objective: str | None) -> tuple[float, list[dict]]:
        adj, reasons = 0.0, []
        cyc = crop["ecocrop"]["cycle_days"]
        cmin = cyc[0] if cyc and cyc[0] else None
        if ctx.previous_crop:
            prev = ctx.previous_crop.strip().lower()
            if prev in (crop["id"], (crop["ml_label"] or ""), crop["names"]["en"].lower()):
                adj -= 0.05
                reasons.append(reason("ROTATION_SAME_CROP", "warning",
                                      "Same crop as last season; continuous cropping can build up pests and diseases. Rotation is advised.",
                                      source=SRC_ROTATION))
            elif prev in CEREALS and crop["category"] == "pulse":
                adj += 0.03
                reasons.append(reason("ROTATION_LEGUME_AFTER_CEREAL", "positive",
                                      "A pulse after a cereal is a good rotation: it adds nitrogen and breaks pest cycles.",
                                      source=SRC_ROTATION))
        want_short = ctx.preferred_duration == "short" or objective == "short_duration"
        if want_short and cmin:
            if cmin <= 100:
                adj += 0.03
                reasons.append(reason("DURATION_SHORT_OK", "positive", f"Short-duration crop (from about {cmin:.0f} days).", days=cmin))
            elif cmin > 150 or crop["perennial"]:
                adj -= 0.05
                reasons.append(reason("DURATION_TOO_LONG", "warning", f"Long duration (at least {cmin:.0f} days) — does not match your short-duration preference.", days=cmin))
        elif ctx.preferred_duration == "medium" and cmin and (cmin > 180 or crop["perennial"]):
            adj -= 0.03
            reasons.append(reason("DURATION_TOO_LONG", "warning", f"Long duration (at least {cmin:.0f} days).", days=cmin))
        if objective == "lower_water":
            cat = crop["water"]["category"]
            delta = {"low": 0.05, "moderate": 0.0, "high": -0.05}.get(cat, 0.0)
            if delta:
                adj += delta
                reasons.append(reason("OBJECTIVE_WATER", "positive" if delta > 0 else "warning",
                                      f"{cat.title()} water requirement — {'fits' if delta > 0 else 'conflicts with'} your goal of using less water.",
                                      need=cat))
        return adj, reasons

    # -------------------------------------------------------------- aggregate
    def evaluate(self, crop_id: str, ctx: FarmContext, objective: str | None = None) -> dict:
        crop = self.crops[crop_id]
        factors = {f.name: f for f in (
            self.season(crop, ctx), self.temperature(crop, ctx), self.rainfall(crop, ctx),
            self.soil(crop, ctx), self.water(crop, ctx), self.regional(crop, ctx))}
        pref_adj, pref_reasons = self.preferences(crop, ctx, objective)
        mandatory = [f for f in factors.values() if f.mandatory_failed]
        scored = [f for f in factors.values() if f.score is not None and f.status != "not_applicable"]
        if mandatory:
            status = "unsuitable"
        elif any(f.status == "conditional" for f in scored):
            status = "conditional"
        else:
            status = "suitable"
        climate_parts = [f.score for f in (factors["temperature"], factors["rainfall"]) if f.score is not None]
        return {
            "crop": crop,
            "status": status,
            "factors": factors,
            "climate_score": (sum(climate_parts) / len(climate_parts)) if climate_parts else None,
            "preference_adjustment": round(pref_adj, 3),
            "preference_reasons": pref_reasons,
            "mandatory_failures": [r for f in mandatory for r in f.reasons if r["kind"] == "negative"],
        }
