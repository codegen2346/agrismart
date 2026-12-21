"""Personalised ranking engine (Layer 3)."""
from __future__ import annotations

import json
from pathlib import Path


class Ranker:
    def __init__(self, path: Path):
        cfg = json.loads(Path(path).read_text())
        self.config = cfg
        self.weights: dict[str, float] = cfg["weights"]
        if any(w < 0 for w in self.weights.values()) or sum(self.weights.values()) <= 0:
            raise ValueError("ranking weights must be non-negative with a positive sum")

    def score(self, components: dict[str, float | None], preference_adjustment: float = 0.0) -> dict:
        """components: factor -> 0..1 score or None (unavailable).
        Returns the weighted mean over available factors, renormalised."""
        used = {k: v for k, v in components.items() if v is not None and self.weights.get(k, 0) > 0}
        missing = [k for k in self.weights if k not in used]
        total_w = sum(self.weights[k] for k in used)
        if total_w == 0:
            return {"final_score": None, "breakdown": {}, "factors_used": [], "factors_missing": missing}
        base = sum(self.weights[k] * used[k] for k in used) / total_w
        final = min(1.0, max(0.0, base + preference_adjustment))
        breakdown = {k: {"score": round(used[k] * 100, 1),
                         "weight_effective": round(self.weights[k] / total_w, 3)} for k in used}
        return {
            "final_score": round(final * 100, 1),
            "base_score": round(base * 100, 1),
            "preference_adjustment": round(preference_adjustment * 100, 1),
            "breakdown": breakdown,
            "factors_used": sorted(used),
            "factors_missing": missing,
        }
