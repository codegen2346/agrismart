"""Hybrid recommendation orchestration: ML (Layer 1) → feasibility rules
(Layer 2) → personalised ranking (Layer 3)."""
from __future__ import annotations

import uuid
from collections import OrderedDict
from datetime import datetime, timezone

from .crop_rules import FarmContext, RuleEngine
from .explanation import ml_reasons
from .prediction import ModelService
from .ranking import Ranker
from .weather import SEASON_MONTHS, WeatherError, WeatherService

MAX_RECOMMENDATIONS = 3
SIMILAR_SCORE_POINTS = 3.0
ML_NOTABLE_PROB = 0.10
KISAN_CALL_CENTRE = "Kisan Call Centre 1800-180-1551 (toll-free)"


class RecommendationCache:
    """Recent results kept in memory so 'save to history' stores exactly what
    the server produced (clients cannot submit their own results)."""

    def __init__(self, size: int = 500):
        self.size, self.items = size, OrderedDict()

    def put(self, rid: str, value: dict) -> None:
        self.items[rid] = value
        self.items.move_to_end(rid)
        while len(self.items) > self.size:
            self.items.popitem(last=False)

    def get(self, rid: str) -> dict | None:
        return self.items.get(rid)


class Recommender:
    def __init__(self, model: ModelService, rules: RuleEngine, ranker: Ranker, weather: WeatherService):
        self.model, self.rules, self.ranker, self.weather = model, rules, ranker, weather
        self.cache = RecommendationCache()

    # --------------------------------------------------------------- climate
    def resolve_climate(self, req) -> tuple[dict | None, list[dict]]:
        warnings = []
        if req.climate is not None:
            c = req.climate.model_dump()
            months = c.get("season_months") or len(SEASON_MONTHS[req.season])
            c["season_months"] = months
            c["season_mean_monthly_rainfall_mm"] = (round(c["season_rainfall_mm"] / months, 1)
                                                    if c.get("season_rainfall_mm") is not None else None)
            c["cache_status"] = "manual" if c["source"] == "manual" else c.get("cache_status")
            return c, warnings
        loc = req.location
        if not req.fetch_climate or loc.latitude is None:
            warnings.append({"code": "CLIMATE_NOT_PROVIDED", "kind": "missing",
                             "text": "No location coordinates or climate values were given, so temperature and rainfall could not be checked."})
            return None, warnings
        try:
            w = self.weather.climate(loc.latitude, loc.longitude, req.season)
        except WeatherError as exc:
            warnings.append({"code": "WEATHER_UNAVAILABLE", "kind": "warning",
                             "text": f"Historical climate service unavailable ({exc}). Enter temperature and rainfall manually or retry."})
            return None, warnings
        s = w["summary"]
        climate = {**s, "source": "open-meteo-archive", "provider": w["source"], "period": w["period"],
                   "fetched_at": w["fetched_at"], "cache_status": w["cache_status"], "cached_at": w.get("cached_at"),
                   "elevation_m": w.get("elevation_m"), "season_months": len(s["season_months"])}
        if w["cache_status"] == "stale":
            warnings.append({"code": "CLIMATE_STALE_CACHE", "kind": "info",
                             "text": f"Climate service unreachable; using cached climate data from {w.get('cached_at')}."})
        return climate, warnings

    # ------------------------------------------------------------------- ML
    def run_ml(self, req, climate: dict | None):
        if req.mode != "advanced":
            return None
        s = req.soil
        if s.nutrient_unit != "dataset_scale":
            from .prediction import MLResult
            return MLResult(status="unit_mismatch", message=(
                "Your N, P, K values are in kg/ha (soil test available nutrients). The ML training data uses an "
                "undocumented 'ratio' scale, so the values cannot be converted reliably and the AI model was not used."))
        c = climate or {}
        feats = {"N": s.nitrogen, "P": s.phosphorus, "K": s.potassium, "ph": s.ph,
                 "temperature": c.get("season_mean_temp_c"), "humidity": c.get("season_mean_humidity_pct"),
                 "rainfall": c.get("season_mean_monthly_rainfall_mm")}
        return self.model.predict(feats)

    # ------------------------------------------------------------ recommend
    def recommend(self, req, only_crops: list[str] | None = None) -> dict:
        climate, warnings = self.resolve_climate(req)
        c = climate or {}
        elevation = req.location.elevation_m if req.location.elevation_m is not None else c.get("elevation_m")
        ctx = FarmContext(
            season=req.season, soil_type=req.soil_type, irrigation=req.irrigation,
            water_availability=req.water_availability, ph=req.soil.ph if req.soil else None,
            season_temp=c.get("season_mean_temp_c"), annual_temp=c.get("annual_mean_temp_c"),
            annual_rain=c.get("annual_rainfall_mm"), season_rain=c.get("season_rainfall_mm"),
            elevation_m=elevation, previous_crop=req.previous_crop, preferred_duration=req.preferred_duration)
        ml = self.run_ml(req, climate)
        ml_ok = ml is not None and ml.status == "ok"
        if ml is not None and not ml_ok:
            warnings.append(self._ml_warning(ml))
        if ml_ok and ml.variant == "fallback_no_rainfall":
            warnings.append({"code": "ML_NO_RAINFALL", "kind": "info",
                             "text": "Rainfall was unavailable, so a model trained without rainfall was used (lower test accuracy)."})

        crop_ids = only_crops or list(self.rules.crops)
        evaluated = []
        for cid in crop_ids:
            ev = self.rules.evaluate(cid, ctx, req.objective)
            evaluated.append(self._assemble(ev, ml if ml_ok else None, req))

        if only_crops:
            pool, alt_pool = evaluated, []
        elif ml_ok:
            pool = [e for e in evaluated if e["ml_covered"] and e["status"] != "unsuitable"]
            alt_pool = [e for e in evaluated if not e["ml_covered"] and e["status"] != "unsuitable"]
        else:
            pool = [e for e in evaluated if e["status"] != "unsuitable"]
            alt_pool = []
        key = lambda e: (-(e["final_score"] or 0), e["crop_id"])  # noqa: E731 — deterministic tie-break
        pool.sort(key=key)
        alt_pool.sort(key=key)
        if only_crops:
            recs, alternatives = pool, []
        else:
            recs = pool[:MAX_RECOMMENDATIONS]
            alternatives = pool[MAX_RECOMMENDATIONS:MAX_RECOMMENDATIONS + 3]
        for i, r in enumerate(recs, 1):
            r["rank"] = i
        for r in recs:
            r["certainty"] = self._certainty(req, ml, r, climate)

        unsuitable = sorted([e for e in evaluated if e["status"] == "unsuitable"], key=lambda e: e["crop_id"])
        ml_rejected = []
        if ml_ok:
            for e in unsuitable:
                if (e["ml_probability"] or 0) >= ML_NOTABLE_PROB:
                    ml_rejected.append({"crop_id": e["crop_id"], "name": e["name"], "ml_probability": e["ml_probability"],
                                        "reasons": e["mandatory_failures"]})
        if req.budget_inr is not None:
            warnings.append({"code": "BUDGET_NOT_COMPARED", "kind": "info",
                             "text": "Your budget was noted, but AgriSmart has no verified cost-of-cultivation data for your area, "
                                     "so crops were not ranked by cost. Use the profit calculator with your own cost estimates."})
        if req.objective in ("lower_investment", "higher_income"):
            warnings.append({"code": "OBJECTIVE_NOT_APPLIED", "kind": "info",
                             "text": "Your objective needs verified cost and price data, which is not available, so it was not used in ranking."})
        similar = len(recs) >= 2 and abs(recs[0]["final_score"] - recs[1]["final_score"]) <= SIMILAR_SCORE_POINTS
        if similar:
            warnings.append({"code": "SIMILAR_SCORES", "kind": "info",
                             "text": f"{recs[0]['name']['en']} and {recs[1]['name']['en']} have very similar scores; "
                                     "choose based on your experience, market access and labour."})

        status = "ok" if recs else "insufficient_suitability"
        rid = uuid.uuid4().hex
        result = {
            "recommendation_id": rid,
            "status": status,
            "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "mode": req.mode,
            "method": "hybrid_ml_rules" if ml_ok else "rules_only",
            "input_summary": req.model_dump(),
            "climate_used": climate,
            "ml": {"status": ml.status if ml else "not_used_basic_mode", "variant": ml.variant if ml else None,
                   "message": ml.message if ml else None,
                   "ood_features": ml.ood_features if ml else [],
                   "features_used": ml.features_used if ml else {}},
            "recommendations": recs,
            "alternatives": alternatives,
            # Crops outside the ML training data, scored by rules only. Their
            # scores are not comparable with ML-informed scores above.
            "rule_only_alternatives": alt_pool[:3],
            "ml_suggested_but_unsuitable": ml_rejected,
            "unsuitable": [{"crop_id": e["crop_id"], "name": e["name"], "reasons": e["mandatory_failures"]} for e in unsuitable],
            "warnings": warnings,
            "certainty": self._overall_certainty(req, ml, climate, recs),
            "next_steps": self._next_steps(req, recs, ml, climate),
            "ranking": {"weights": self.ranker.weights, "validated": self.ranker.config.get("validated", False)},
            "model_version": self.model.metadata["model_version"] if self.model.metadata else None,
            "data_sources": self._sources(climate, ml_ok),
            "disclaimer": ("Decision support only. Scores are compatibility ratings on a 0–100 scale, not probabilities "
                           "or guarantees. Confirm with your local agriculture officer / Krishi Vigyan Kendra before sowing."),
        }
        if status == "insufficient_suitability":
            result["message"] = ("No crop passed all the essential checks for your farm conditions. "
                                 "See the reasons under 'Not suitable' and the next steps.")
        self.cache.put(rid, result)
        return result

    # ---------------------------------------------------------------- pieces
    def _assemble(self, ev: dict, ml, req) -> dict:
        crop = ev["crop"]
        f = ev["factors"]
        covered = crop["ml_label"] is not None
        prob = ml.probabilities.get(crop["ml_label"]) if (ml and covered) else None
        components = {
            "ml": prob,
            "climate": ev["climate_score"],
            "water": f["water"].score,
            "season": f["season"].score,
            "soil": f["soil"].score,
            "economic": None,
        }
        ranked = self.ranker.score(components, ev["preference_adjustment"])
        ml_expl = self.model.local_explanation(ml, crop["ml_label"]) if prob is not None else []
        reasons_all = [r for fac in f.values() for r in fac.reasons] + ev["preference_reasons"]
        if prob is not None:
            reasons_all = ml_reasons(ml_expl, crop["names"]["en"]) + reasons_all
        cyc = crop["ecocrop"]["cycle_days"]
        return {
            "crop_id": crop["id"],
            "name": crop["names"],
            "category": crop["category"],
            "status": ev["status"],
            "final_score": ranked["final_score"],
            "score": ranked,
            "ml_covered": covered,
            "ml_probability": round(prob, 4) if prob is not None else None,
            "compatibility": {k: {"score": round(fac.score * 100, 1) if fac.score is not None else None,
                                  "status": fac.status, "reasons": fac.reasons, "sources": fac.sources}
                              for k, fac in f.items()},
            "climate_compatibility": round(ev["climate_score"] * 100, 1) if ev["climate_score"] is not None else None,
            "reasons": [r for r in reasons_all if r["kind"] == "positive"],
            "risks": [r for r in reasons_all if r["kind"] in ("warning", "negative")],
            "notes": [r for r in reasons_all if r["kind"] in ("info", "missing")],
            "mandatory_failures": ev["mandatory_failures"],
            "ml_explanation": ml_expl,
            "water_requirement": crop["water"],
            "duration_days": [cyc[0], cyc[1]] if cyc and cyc[0] else None,
            "seasons": crop["seasons"],
            "perennial": crop["perennial"],
            "msp": crop["msp"],
            "economics": {"status": "data_unavailable",
                          "text": "Data unavailable: no verified yield or cost data. Use the profit calculator with your own figures."},
        }

    @staticmethod
    def _ml_warning(ml) -> dict:
        texts = {
            "out_of_distribution": "Some of your values are outside the AI model's training range ("
                                   + ", ".join(f"{o['feature']}={o['value']}" for o in ml.ood_features)
                                   + "), so the AI prediction was not used. Results are based on agricultural rules only.",
            "unavailable": "The AI model is currently unavailable; results are based on agricultural rules only.",
            "missing_inputs": "Temperature and humidity are needed for the AI model but were not available; results are based on agricultural rules only.",
            "unit_mismatch": ml.message,
        }
        return {"code": f"ML_{ml.status.upper()}", "kind": "warning", "text": texts.get(ml.status, ml.message or ml.status)}

    @staticmethod
    def _certainty(req, ml, rec, climate) -> dict:
        notes = []
        level = 2  # medium
        if req.mode == "basic":
            level = 1
            notes.append("Basic mode: no soil test values were used.")
        if ml is not None and ml.status != "ok":
            level = 1
            notes.append("AI model not used for this request.")
        if not rec["ml_covered"]:
            level = 1
            notes.append("Crop not covered by the AI model's training data.")
        if climate is None:
            level = 1
            notes.append("No climate data.")
        missing = [k for k, v in rec["compatibility"].items() if v["status"] == "missing"]
        if missing:
            notes.append("Missing checks: " + ", ".join(missing) + ".")
        if any(r.get("params", {}).get("needs_review") for r in rec["notes"] + rec["reasons"]):
            notes.append("Local season calendar needs confirmation.")
        notes.append("AI training data is not field-validated, so certainty is never rated 'high'.")
        return {"level": {1: "low", 2: "medium"}[level], "notes": notes}

    @staticmethod
    def _overall_certainty(req, ml, climate, recs) -> str:
        if not recs:
            return "low"
        return "medium" if (req.mode == "advanced" and ml is not None and ml.status == "ok" and climate) else "low"

    @staticmethod
    def _next_steps(req, recs, ml, climate) -> list[dict]:
        steps = []
        if req.mode == "basic" or (req.soil and req.soil.ph is None):
            steps.append({"code": "GET_SOIL_TEST", "text": "Get a soil test (Soil Health Card from your nearest soil testing lab) and use Advanced mode for a more specific recommendation."})
        if climate is None:
            steps.append({"code": "ADD_CLIMATE", "text": "Add your location (or enter temperature and rainfall) so climate suitability can be checked."})
        if recs:
            top = recs[0]
            if top["compatibility"]["water"]["status"] == "conditional":
                steps.append({"code": "PLAN_WATER", "text": f"Plan a reliable water source before choosing {top['name']['en']}; water is a limiting factor."})
            steps.append({"code": "CONFIRM_LOCAL", "text": f"Confirm sowing window, variety and seed source for {top['name']['en']} with your Agriculture Extension Officer or Krishi Vigyan Kendra."})
            steps.append({"code": "CHECK_MARKET", "text": "Check current mandi prices and buyers near you before deciding (see the Mandi Prices tab)."})
        else:
            steps.append({"code": "REVIEW_CONSTRAINTS", "text": "Review the 'Not suitable' reasons — often water availability or season is the limiting factor. Try a different season or irrigation option."})
            steps.append({"code": "CONSULT_EXPERT", "text": f"Discuss options with your Agriculture Extension Officer or call the {KISAN_CALL_CENTRE}."})
        return steps

    def _sources(self, climate, ml_ok) -> list[str]:
        src = list(self.rules.meta["sources"])
        if climate and climate.get("provider"):
            src.append(f"{climate['provider']} ({climate.get('period')})")
        elif climate:
            src.append("Climate values entered manually by the farmer")
        if ml_ok:
            md = self.model.metadata
            src.append(f"ML model {md['model_version']} ({md['algorithm']}) trained on Crop Recommendation Dataset ({md['dataset']['version']})")
        return src
