"""ML model loading and inference.

Model files are loaded only from the configured local MODEL_DIR and only if
their SHA-256 matches model_metadata.json (written by ml/train.py), because
joblib/pickle files can execute code when loaded.
"""
from __future__ import annotations

import hashlib
import json
import logging
from dataclasses import dataclass, field
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

log = logging.getLogger("agrismart.prediction")

# Inputs further than this fraction of the training span outside the training
# range are treated as out-of-distribution and the ML layer is not used.
OOD_MARGIN = 0.05


class ModelUnavailable(RuntimeError):
    pass


@dataclass
class MLResult:
    status: str                      # ok | out_of_distribution | unavailable | unit_mismatch | missing_inputs
    variant: str | None = None       # primary | fallback_no_rainfall
    probabilities: dict[str, float] = field(default_factory=dict)
    features_used: dict[str, float] = field(default_factory=dict)
    ood_features: list[dict] = field(default_factory=list)
    message: str | None = None


class ModelService:
    def __init__(self, model_dir: Path):
        self.model_dir = Path(model_dir)
        self.metadata: dict | None = None
        self.models: dict[str, object] = {}
        self.error: str | None = None

    # ---------------------------------------------------------------- loading
    def load(self) -> None:
        try:
            meta_path = self.model_dir / "model_metadata.json"
            if not meta_path.exists():
                raise ModelUnavailable(f"model metadata not found in {self.model_dir}")
            meta = json.loads(meta_path.read_text())
            models = {}
            for variant, art in meta["artifacts"].items():
                path = (self.model_dir / art["file"]).resolve()
                if path.parent != self.model_dir.resolve():
                    raise ModelUnavailable("artifact path escapes model directory")
                if not path.exists():
                    raise ModelUnavailable(f"model artifact missing: {art['file']}")
                digest = hashlib.sha256(path.read_bytes()).hexdigest()
                if digest != art["sha256"]:
                    raise ModelUnavailable(f"checksum mismatch for {art['file']} (corrupted or modified artifact)")
                model = joblib.load(path)
                self._single_thread(model)
                models[variant] = model
            self.metadata, self.models, self.error = meta, models, None
            log.info("Loaded model %s (%s)", meta["model_version"], meta["algorithm"])
        except Exception as exc:  # noqa: BLE001 — any failure leaves ML disabled, app keeps running
            self.metadata, self.models = None, {}
            self.error = str(exc)
            log.error("ML model unavailable: %s", exc)

    @staticmethod
    def _single_thread(model) -> None:
        clf = getattr(model, "named_steps", {}).get("clf") if hasattr(model, "named_steps") else None
        if clf is not None and hasattr(clf, "n_jobs"):
            clf.n_jobs = 1

    @property
    def available(self) -> bool:
        return bool(self.models)

    @property
    def labels(self) -> list[str]:
        return self.metadata["labels"] if self.metadata else []

    def info(self) -> dict:
        if not self.metadata:
            return {"loaded": False, "error": self.error}
        m = self.metadata
        return {
            "loaded": True,
            "model_version": m["model_version"],
            "algorithm": m["algorithm"],
            "trained_at": m["trained_at"],
            "dataset": m["dataset"]["version"],
            "feature_order": m["feature_order"],
            "labels": m["labels"],
            "units": m["units"],
            "training_feature_ranges": m["training_feature_ranges"],
            "metrics_test": m["metrics_test"],
            "metrics_test_fallback": m["metrics_test_fallback"],
            "calibrated": m["calibrated"],
            "known_limitations": m["known_limitations"],
        }

    # -------------------------------------------------------------- inference
    def _ood(self, features: dict[str, float]) -> list[dict]:
        out = []
        for f, v in features.items():
            r = self.metadata["training_feature_ranges"][f]
            span = r["max"] - r["min"]
            lo, hi = r["min"] - OOD_MARGIN * span, r["max"] + OOD_MARGIN * span
            if v < lo or v > hi:
                out.append({"feature": f, "value": round(v, 2), "training_min": r["min"], "training_max": r["max"]})
        return out

    def predict(self, features: dict[str, float | None]) -> MLResult:
        if not self.available:
            return MLResult(status="unavailable", message=self.error or "model not loaded")
        required = [f for f in self.metadata["fallback_feature_order"]]
        missing = [f for f in required if features.get(f) is None]
        if missing:
            return MLResult(status="missing_inputs", message=f"missing inputs for ML: {', '.join(missing)}")
        if features.get("rainfall") is not None:
            variant, order = "primary", self.metadata["feature_order"]
        else:
            variant, order = "fallback_no_rainfall", self.metadata["fallback_feature_order"]
        used = {f: float(features[f]) for f in order}
        ood = self._ood(used)
        if ood:
            return MLResult(status="out_of_distribution", variant=variant, features_used=used, ood_features=ood,
                            message="one or more inputs are outside the range of the training data")
        model = self.models[variant]
        proba = model.predict_proba(pd.DataFrame([used])[order])[0]
        probs = {self.labels[i]: float(p) for i, p in enumerate(proba)}
        return MLResult(status="ok", variant=variant, probabilities=probs, features_used=used)

    def local_explanation(self, result: MLResult, label: str) -> list[dict]:
        """Model-derived explanation for one crop: for each feature, replace the
        farmer's value with the midpoint of its training range and measure how much the
        predicted probability for this crop changes (occlusion sensitivity),
        and compare the value with the crop's range in the training data."""
        if result.status != "ok" or label not in self.labels:
            return []
        order = list(result.features_used.keys())
        model = self.models[result.variant]
        idx = self.labels.index(label)
        base_p = result.probabilities[label]
        ranges = self.metadata["training_feature_ranges"]
        cls_ranges = self.metadata["per_class_feature_ranges"][label]
        rows = []
        for f in order:
            row = dict(result.features_used)
            row[f] = (ranges[f]["min"] + ranges[f]["max"]) / 2
            rows.append(row)
        probs = model.predict_proba(pd.DataFrame(rows)[order])[:, idx]
        out = []
        for f, p in zip(order, probs):
            v = result.features_used[f]
            cr = cls_ranges[f]
            position = "within" if cr["min"] <= v <= cr["max"] else ("below" if v < cr["min"] else "above")
            out.append({
                "feature": f,
                "value": round(v, 2),
                "crop_training_range": [round(cr["min"], 2), round(cr["max"], 2)],
                "position": position,
                "contribution": round(float(base_p - p), 4),
            })
        out.sort(key=lambda d: -abs(d["contribution"]))
        return out
