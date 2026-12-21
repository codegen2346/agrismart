"""Build backend/data/crop_rules.json from FAO EcoCrop + curated Indian agronomy.

    python ml/build_crop_rules.py

Climate/soil numbers (temperature, annual rainfall, pH, texture, crop cycle)
are copied programmatically from the FAO EcoCrop database (copy distributed by
the OpenCLIM/ecocrop project) so no value is hand-transcribed. Season, water
need and regional constraints are curated below; each carries a `source` and a
`review_status` ("sourced" or "needs_expert_review").
"""
from __future__ import annotations

import csv
import io
import json
import urllib.request
from datetime import date
from pathlib import Path

ECOCROP_URL = "https://raw.githubusercontent.com/OpenCLIM/ecocrop/main/EcoCrop_DB.csv"
OUT = Path(__file__).resolve().parents[1] / "backend" / "data" / "crop_rules.json"
REVIEWED = date.today().isoformat()

SRC_ECOCROP = "FAO EcoCrop database (via OpenCLIM/ecocrop EcoCrop_DB.csv)"
SRC_NCERT = "NCERT Class X Contemporary India II, Ch. 4 'Agriculture' (rabi/kharif/zaid crop classification)"
SRC_FAO_WATER = ("FAO Irrigation Water Management Training Manual No. 3: Irrigation Water Needs "
                 "(Brouwer & Heibloem, 1986), Table: approximate seasonal crop water needs")
SRC_MSP = "Directorate of Economics & Statistics, DA&FW — MSP Statement (as on 12.12.2025)"
SRC_COFFEE = "Coffee Board of India — arabica 1000–1500 m, robusta 500–1000 m elevation"
SRC_NHB_APPLE = "National Horticulture Board crop profile (apple) — temperate hill crop requiring winter chilling"
SRC_REVIEW = "General agronomic practice in India — requires expert review"

# id: (ecocrop scientific name, dataset label or None, category,
#      seasons, season_source/status, water_need_mm or None, en, te)
CROPS = {
    "rice":        ("Oryza sativa", "rice", "cereal", ["kharif", "rabi"], {"kharif": SRC_NCERT, "rabi": SRC_REVIEW}, (450, 700), "Rice (Paddy)", "వరి"),
    "maize":       ("Zea mays", "maize", "cereal", ["kharif", "rabi"], {"kharif": SRC_NCERT, "rabi": SRC_REVIEW}, (500, 800), "Maize", "మొక్కజొన్న"),
    "chickpea":    ("Cicer arietinum", "chickpea", "pulse", ["rabi"], {"rabi": SRC_NCERT}, None, "Chickpea (Bengal gram)", "శనగలు"),
    "kidneybeans": ("Phaseolus vulgaris", "kidneybeans", "pulse", ["rabi"], {"rabi": SRC_REVIEW}, (300, 500), "Kidney beans (Rajma)", "రాజ్మా"),
    "pigeonpeas":  ("Cajanus cajan", "pigeonpeas", "pulse", ["kharif"], {"kharif": SRC_NCERT}, None, "Red gram (Pigeon pea)", "కందులు"),
    "mothbeans":   ("Vigna aconitifolia", "mothbeans", "pulse", ["kharif"], {"kharif": SRC_REVIEW}, None, "Moth bean", "మోత్ బీన్స్"),
    "mungbean":    ("Vigna radiata", "mungbean", "pulse", ["kharif", "rabi", "zaid"], {"kharif": SRC_NCERT, "rabi": SRC_REVIEW, "zaid": SRC_REVIEW}, None, "Green gram (Moong)", "పెసలు"),
    "blackgram":   ("Vigna mungo", "blackgram", "pulse", ["kharif", "rabi"], {"kharif": SRC_NCERT, "rabi": SRC_REVIEW}, None, "Black gram (Urad)", "మినుములు"),
    "lentil":      ("Lens culinaris", "lentil", "pulse", ["rabi"], {"rabi": SRC_REVIEW}, None, "Lentil (Masur)", "మసూర్ పప్పు"),
    "pomegranate": ("Punica granatum", "pomegranate", "fruit", None, {}, None, "Pomegranate", "దానిమ్మ"),
    "banana":      ("Musa acuminata", "banana", "fruit", None, {}, (1200, 2200), "Banana", "అరటి"),
    "mango":       ("Mangifera indica", "mango", "fruit", None, {}, None, "Mango", "మామిడి"),
    "grapes":      ("Vitis vinifera", "grapes", "fruit", None, {}, None, "Grapes", "ద్రాక్ష"),
    "watermelon":  ("Citrullus lanatus", "watermelon", "fruit", ["zaid"], {"zaid": SRC_NCERT}, (400, 600), "Watermelon", "పుచ్చకాయ"),
    "muskmelon":   ("Cucumis melo", "muskmelon", "fruit", ["zaid"], {"zaid": SRC_NCERT}, (400, 600), "Muskmelon", "కర్బూజ"),
    "apple":       ("Malus domestica", "apple", "fruit", None, {}, None, "Apple", "ఆపిల్"),
    "orange":      ("Citrus sinensis", "orange", "fruit", None, {}, (900, 1200), "Orange / Sweet orange", "బత్తాయి / నారింజ"),
    "papaya":      ("Carica papaya", "papaya", "fruit", None, {}, None, "Papaya", "బొప్పాయి"),
    "coconut":     ("Cocos nucifera", "coconut", "plantation", None, {}, None, "Coconut", "కొబ్బరి"),
    "cotton":      ("Gossypium hirsutum", "cotton", "fibre", ["kharif"], {"kharif": SRC_NCERT}, (700, 1300), "Cotton", "పత్తి"),
    "jute":        ("Corchorus capsularis", "jute", "fibre", ["kharif"], {"kharif": SRC_NCERT}, None, "Jute", "జనపనార"),
    "coffee":      ("Coffea arabica", "coffee", "plantation", None, {}, None, "Coffee", "కాఫీ"),
    # Not in the ML dataset: rule-based assessment only.
    "groundnut":   ("Arachis hypogaea", None, "oilseed", ["kharif", "rabi"], {"kharif": SRC_NCERT, "rabi": SRC_REVIEW}, (500, 700), "Groundnut", "వేరుశనగ"),
    "sugarcane":   ("Saccharum officinarum", None, "cash", None, {}, (1500, 2500), "Sugarcane", "చెరకు"),
    "chilli":      ("Capsicum annuum", None, "spice", ["kharif", "rabi"], {"kharif": SRC_REVIEW, "rabi": SRC_REVIEW}, (600, 900), "Chilli", "మిరప"),
    "turmeric":    ("Curcuma longa", None, "spice", ["kharif"], {"kharif": SRC_REVIEW}, None, "Turmeric", "పసుపు"),
    "tomato":      ("Lycopersicon esculentum", None, "vegetable", ["kharif", "rabi", "zaid"], {"kharif": SRC_REVIEW, "rabi": SRC_REVIEW, "zaid": SRC_NCERT}, (400, 800), "Tomato", "టమాటా"),
    "sorghum":     ("Sorghum bicolor", None, "millet", ["kharif", "rabi"], {"kharif": SRC_NCERT, "rabi": SRC_REVIEW}, (450, 650), "Sorghum (Jowar)", "జొన్నలు"),
    "pearl_millet": ("Pennisetum glaucum", None, "millet", ["kharif"], {"kharif": SRC_NCERT}, (450, 650), "Pearl millet (Bajra)", "సజ్జలు"),
    "foxtail_millet": ("Setaria italica", None, "millet", ["kharif"], {"kharif": SRC_REVIEW}, (450, 650), "Foxtail millet (Korra)", "కొర్రలు"),
}

# MSP (Rs/quintal) from the DES statement as on 12.12.2025.
MSP = {
    "rice": (2369, "KMS 2025-26", "Paddy (Common)"),
    "maize": (2400, "KMS 2025-26", "Maize"),
    "pigeonpeas": (8000, "KMS 2025-26", "Arhar"),
    "mungbean": (8768, "KMS 2025-26", "Moong"),
    "blackgram": (7800, "KMS 2025-26", "Urad"),
    "cotton": (7710, "KMS 2025-26", "Cotton (Medium Staple) — kapas"),
    "groundnut": (7263, "KMS 2025-26", "Groundnut"),
    "sorghum": (3699, "KMS 2025-26", "Jowar (Hybrid)"),
    "pearl_millet": (2775, "KMS 2025-26", "Bajra"),
    "chickpea": (5875, "RMS 2026-27", "Gram"),
    "lentil": (7000, "RMS 2026-27", "Masur"),
    "jute": (5650, "2025-26", "Jute"),
}

REGIONAL = {
    "coffee": [{"type": "min_elevation_m", "value": 500, "mandatory": True, "source": SRC_COFFEE,
                "review_status": "sourced",
                "explanation": "Coffee in India is grown in hill tracts; below about 500 m elevation it is not cultivated commercially."}],
    "apple": [{"type": "min_elevation_m", "value": 1000, "mandatory": True, "source": SRC_NHB_APPLE,
               "review_status": "needs_expert_review",
               "explanation": "Apple needs winter chilling found in temperate hill regions; plains and coastal areas do not provide it. Low-chill cultivars remain experimental."}],
}


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def textures(v):
    if not v or v == "NA":
        return None
    return [t.strip() for t in v.split(",") if t.strip()]


def water_category(need, ropmn):
    if need:
        mid = sum(need) / 2
        return ("low" if mid < 500 else "moderate" if mid <= 900 else "high"), "fao_water_needs"
    if ropmn:
        return ("low" if ropmn < 600 else "moderate" if ropmn <= 1000 else "high"), "ecocrop_optimal_rainfall_proxy"
    return None, None


def main() -> None:
    raw = urllib.request.urlopen(ECOCROP_URL, timeout=60).read().decode("latin-1")
    rows = {r["ScientificName"]: r for r in csv.DictReader(io.StringIO(raw))}
    crops = []
    for cid, (sci, label, cat, seasons, season_src, need, en, te) in CROPS.items():
        r = rows[sci]
        wcat, wbasis = water_category(need, num(r["ROPMN"]))
        if cid == "rice":
            wcat, wbasis = "high", "fao_water_needs_plus_puddling"
        crop = {
            "id": cid,
            "ml_label": label,
            "names": {"en": en, "te": te},
            "scientific_name": sci,
            "category": cat,
            "ecocrop": {
                "code": int(r["EcoPortCode"]),
                "temp_opt": [num(r["TOPMN"]), num(r["TOPMX"])],
                "temp_abs": [num(r["TMIN"]), num(r["TMAX"])],
                "rain_annual_opt": [num(r["ROPMN"]), num(r["ROPMX"])],
                "rain_annual_abs": [num(r["RMIN"]), num(r["RMAX"])],
                "ph_opt": [num(r["PHOPMN"]), num(r["PHOPMX"])],
                "ph_abs": [num(r["PHMIN"]), num(r["PHMAX"])],
                "texture_opt": textures(r["TEXT"]),
                "texture_abs": textures(r["TEXTR"]),
                "drainage": r["DRA"] or None,
                "cycle_days": [num(r["GMIN"]), num(r["GMAX"])],
                "source": SRC_ECOCROP,
                "units": {"temp": "°C (mean during growing period)", "rain": "mm per year", "ph": "pH"},
            },
            "seasons": seasons,
            "perennial": seasons is None,
            "season_sources": season_src,
            "water": {
                "need_mm_season": list(need) if need else None,
                "category": wcat,
                "basis": wbasis,
                "source": SRC_FAO_WATER if wbasis and wbasis.startswith("fao") else SRC_ECOCROP,
            },
            "regional_constraints": REGIONAL.get(cid, []),
            "msp": ({"price_rs_per_quintal": MSP[cid][0], "season": MSP[cid][1], "commodity": MSP[cid][2],
                     "source": SRC_MSP, "note": "Minimum Support Price is a government floor price, not a market or harvest-time price forecast."}
                    if cid in MSP else None),
            "last_reviewed": REVIEWED,
        }
        crops.append(crop)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "schema_version": 1,
        "generated_by": "ml/build_crop_rules.py",
        "generated_on": REVIEWED,
        "region": "India (season calendars); climate ranges are global FAO EcoCrop values",
        "sources": [SRC_ECOCROP, SRC_NCERT, SRC_FAO_WATER, SRC_MSP, SRC_COFFEE, SRC_NHB_APPLE],
        "crops": crops,
    }, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {len(crops)} crops to {OUT}")


if __name__ == "__main__":
    main()
