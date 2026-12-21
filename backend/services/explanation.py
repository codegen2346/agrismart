"""Turn model-derived explanation data into farmer-readable reasons.
Every sentence is generated from actual model output or rule results; no
free-text generation is used."""
from __future__ import annotations

FEATURE_NAMES = {
    "N": "nitrogen (N)", "P": "phosphorus (P)", "K": "potassium (K)", "temperature": "season temperature",
    "humidity": "season humidity", "ph": "soil pH", "rainfall": "season rainfall (monthly average)",
}
FEATURE_UNITS = {"temperature": "°C", "humidity": "%", "rainfall": "mm/month", "ph": "", "N": "", "P": "", "K": ""}


def ml_reasons(expl: list[dict], crop_name: str, top_n: int = 3) -> list[dict]:
    out = []
    for e in expl:
        if len(out) >= top_n:
            break
        if abs(e["contribution"]) < 0.02:
            continue
        name = FEATURE_NAMES[e["feature"]]
        val = f"{e['value']:g}{(' ' + FEATURE_UNITS[e['feature']]) if FEATURE_UNITS[e['feature']] else ''}"
        lo, hi = e["crop_training_range"]
        if e["contribution"] > 0 and e["position"] == "within":
            out.append({"code": "ML_FEATURE_SUPPORTS", "kind": "positive",
                        "text": f"Your {name} ({val}) is within the range seen for {crop_name} in the training data ({lo:g}–{hi:g}) and supported the AI prediction.",
                        "params": {"feature": e["feature"], "value": e["value"], "min": lo, "max": hi}})
        elif e["contribution"] > 0:
            out.append({"code": "ML_FEATURE_SUPPORTS_OUTSIDE", "kind": "info",
                        "text": f"Your {name} ({val}) supported the AI prediction although it is {e['position']} the training range for {crop_name} ({lo:g}–{hi:g}).",
                        "params": {"feature": e["feature"], "value": e["value"], "min": lo, "max": hi, "position": e["position"]}})
        else:
            out.append({"code": "ML_FEATURE_AGAINST", "kind": "warning",
                        "text": f"Your {name} ({val}) lowered the AI score for {crop_name} (training range {lo:g}–{hi:g}).",
                        "params": {"feature": e["feature"], "value": e["value"], "min": lo, "max": hi}})
    return out
