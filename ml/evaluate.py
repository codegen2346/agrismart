"""Evaluation utilities and post-training robustness checks.

Imported by train.py. Can also be run on an exported model:
    python ml/evaluate.py
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    log_loss,
    precision_score,
    recall_score,
    top_k_accuracy_score,
)

ML_DIR = Path(__file__).resolve().parent
REPORTS_DIR = ML_DIR / "reports"
MODELS_DIR = ML_DIR / "models"


def expected_calibration_error(y_true_idx, proba, n_bins: int = 10) -> float:
    """Top-label ECE: |accuracy - confidence| averaged over confidence bins."""
    conf = proba.max(axis=1)
    pred = proba.argmax(axis=1)
    correct = (pred == y_true_idx).astype(float)
    bins = np.linspace(0, 1, n_bins + 1)
    ece = 0.0
    for lo, hi in zip(bins[:-1], bins[1:]):
        mask = (conf > lo) & (conf <= hi)
        if mask.any():
            ece += mask.mean() * abs(correct[mask].mean() - conf[mask].mean())
    return float(ece)


def multiclass_brier(y_true_idx, proba) -> float:
    onehot = np.zeros_like(proba)
    onehot[np.arange(len(y_true_idx)), y_true_idx] = 1
    return float(np.mean(np.sum((proba - onehot) ** 2, axis=1)))


def classification_metrics(y_true_idx, proba, labels_idx) -> dict:
    pred = proba.argmax(axis=1)
    return {
        "accuracy": float(accuracy_score(y_true_idx, pred)),
        "precision_macro": float(precision_score(y_true_idx, pred, average="macro", zero_division=0)),
        "recall_macro": float(recall_score(y_true_idx, pred, average="macro", zero_division=0)),
        "f1_macro": float(f1_score(y_true_idx, pred, average="macro")),
        "f1_weighted": float(f1_score(y_true_idx, pred, average="weighted")),
        "top3_accuracy": float(top_k_accuracy_score(y_true_idx, proba, k=3, labels=labels_idx)),
        "log_loss": float(log_loss(y_true_idx, np.clip(proba, 1e-12, 1), labels=labels_idx)),
        "brier_multiclass": multiclass_brier(y_true_idx, proba),
        "ece_top_label": expected_calibration_error(y_true_idx, proba),
    }


def per_class_report(y_true_idx, proba, class_names) -> dict:
    pred = proba.argmax(axis=1)
    p = precision_score(y_true_idx, pred, average=None, labels=range(len(class_names)), zero_division=0)
    r = recall_score(y_true_idx, pred, average=None, labels=range(len(class_names)), zero_division=0)
    f = f1_score(y_true_idx, pred, average=None, labels=range(len(class_names)), zero_division=0)
    support = np.bincount(y_true_idx, minlength=len(class_names))
    return {
        c: {"precision": float(p[i]), "recall": float(r[i]), "f1": float(f[i]), "support": int(support[i])}
        for i, c in enumerate(class_names)
    }


def plot_confusion(y_true_idx, proba, class_names, path: Path, title: str) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    cm = confusion_matrix(y_true_idx, proba.argmax(axis=1), labels=range(len(class_names)))
    fig, ax = plt.subplots(figsize=(11, 9))
    im = ax.imshow(cm, cmap="Greens")
    ax.set_xticks(range(len(class_names)), class_names, rotation=70, ha="right", fontsize=8)
    ax.set_yticks(range(len(class_names)), class_names, fontsize=8)
    for i in range(len(class_names)):
        for j in range(len(class_names)):
            if cm[i, j]:
                ax.text(j, i, cm[i, j], ha="center", va="center", fontsize=7,
                        color="white" if cm[i, j] > cm.max() / 2 else "black")
    ax.set_xlabel("Predicted")
    ax.set_ylabel("Actual")
    ax.set_title(title)
    fig.colorbar(im, ax=ax, fraction=0.046)
    fig.tight_layout()
    fig.savefig(path, dpi=110)
    plt.close(fig)


def plot_importance(importances: dict, path: Path, title: str) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    items = sorted(importances.items(), key=lambda kv: kv[1]["mean"])
    fig, ax = plt.subplots(figsize=(7, 4))
    ax.barh([k for k, _ in items], [v["mean"] for _, v in items],
            xerr=[v["std"] for _, v in items], color="#10b981")
    ax.set_xlabel("Mean drop in macro F1 when the feature is permuted (test set)")
    ax.set_title(title)
    fig.tight_layout()
    fig.savefig(path, dpi=110)
    plt.close(fig)


def noise_robustness(model, X: pd.DataFrame, y_idx, labels_idx, rel_noise: float, seed: int = 42) -> dict:
    """Add Gaussian noise scaled by each feature's std to mimic measurement error."""
    rng = np.random.default_rng(seed)
    Xn = X.copy()
    for c in X.columns:
        Xn[c] = X[c] + rng.normal(0, rel_noise * X[c].std(), len(X))
    proba = model.predict_proba(Xn)
    return {
        "relative_noise_std": rel_noise,
        "accuracy": float(accuracy_score(y_idx, proba.argmax(axis=1))),
        "top3_accuracy": float(top_k_accuracy_score(y_idx, proba, k=3, labels=labels_idx)),
    }


def ood_probe(model, feature_ranges: dict, features: list[str], class_names: list[str]) -> list[dict]:
    """Show what the model outputs for inputs far outside the training data.
    A classifier always returns a crop, often with high confidence, which is
    why the API applies an explicit out-of-distribution guard."""
    base = {f: (feature_ranges[f]["min"] + feature_ranges[f]["max"]) / 2 for f in features}
    probes = [
        ("N=400 (typical soil-test available N in kg/ha)", {"N": 400}),
        ("temperature=48 C", {"temperature": 48}),
        ("rainfall=1100 mm (annual total instead of dataset scale)", {"rainfall": 1100}),
        ("pH=3.0", {"ph": 3.0}),
        ("all features at training midpoint", {}),
    ]
    out = []
    for name, override in probes:
        row = dict(base, **override)
        proba = model.predict_proba(pd.DataFrame([row])[features])[0]
        top = int(proba.argmax())
        out.append({"probe": name, "predicted": class_names[top], "max_probability": round(float(proba[top]), 4)})
    return out


def main() -> None:
    import joblib

    from preprocessing import FEATURES, clean, load_dataset

    meta = json.loads((MODELS_DIR / "model_metadata.json").read_text())
    model = joblib.load(MODELS_DIR / "crop_model.joblib")
    df, _ = clean(load_dataset())
    print(json.dumps(ood_probe(model, meta["training_feature_ranges"], FEATURES, meta["labels"]), indent=2))


if __name__ == "__main__":
    main()
