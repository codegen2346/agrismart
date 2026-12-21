"""Economic analysis. Computes only from farmer-entered values plus, when the
farmer opts in, the official Minimum Support Price. AgriSmart has no verified
yield or cost-of-cultivation dataset, so nothing is estimated automatically."""
from __future__ import annotations

ACRES_PER_HECTARE = 2.47105
QUINTAL_PER = {"kg": 0.01, "quintal": 1.0, "tonne": 10.0}


def to_acres(value: float, unit: str) -> float:
    return value if unit == "acre" else value * ACRES_PER_HECTARE


def per_area_to_per_acre(value: float, unit: str) -> float:
    """Convert a quantity expressed per `unit` of land to per acre."""
    return value if unit == "acre" else value / ACRES_PER_HECTARE


def to_quintals(value: float, unit: str) -> float:
    return value * QUINTAL_PER[unit]


def scenario_metrics(area_acres: float, yield_q_per_acre: float, price_per_q: float, cost_per_acre: float) -> dict:
    total_yield = yield_q_per_acre * area_acres
    cost = cost_per_acre * area_acres
    gross = total_yield * price_per_q
    net = gross - cost
    return {
        "total_yield_quintal": round(total_yield, 2),
        "price_per_quintal": round(price_per_q, 2),
        "total_cost": round(cost, 2),
        "gross_revenue": round(gross, 2),
        "net_profit": round(net, 2),
        "roi_pct": round(net / cost * 100, 1) if cost > 0 else None,
        "break_even_price_per_quintal": round(cost / total_yield, 2) if total_yield > 0 else None,
    }


def estimate(req, crop: dict) -> dict:
    area = to_acres(req.farm_area, req.area_unit)
    assumptions, unavailable = [], []
    msp = crop.get("msp")
    price = req.price_per_quintal
    price_src = "farmer_entered" if price else None
    if price is None and req.use_msp_as_price and msp:
        p = msp["price_rs_per_quintal"]
        price = type("S", (), {"low": p, "expected": p, "high": p})()
        price_src = "msp"
        assumptions.append(f"Price = MSP ₹{p}/quintal ({msp['season']}, {msp['source']}). MSP is a floor price for "
                           "procurement, not a forecast of your harvest-time mandi price.")
    if price is None:
        unavailable.append("price")
    if req.yield_per_area is None:
        unavailable.append("yield")
    if req.cost_per_area is None:
        unavailable.append("cost")
    result = {
        "crop_id": crop["id"],
        "area_acres": round(area, 3),
        "msp_reference": msp,
        "price_source": price_src,
        "assumptions": assumptions,
        "data_unavailable": unavailable,
        "scenarios": None,
        "disclaimer": "Estimates only. Yields and prices vary with weather, pests, management and markets; profit is not guaranteed.",
    }
    if unavailable:
        result["message"] = ("Data unavailable: AgriSmart has no verified yield or cost-of-cultivation data for your "
                             "area. Enter your own expected " + ", ".join(unavailable) + " to calculate.")
        return result
    y = req.yield_per_area
    cost_pa = per_area_to_per_acre(req.cost_per_area, req.cost_area_unit)
    conv = lambda v: per_area_to_per_acre(to_quintals(v, req.yield_unit), req.yield_area_unit)  # noqa: E731
    result["scenarios"] = {
        "low": scenario_metrics(area, conv(y.low), price.low, cost_pa),
        "expected": scenario_metrics(area, conv(y.expected), price.expected, cost_pa),
        "high": scenario_metrics(area, conv(y.high), price.high, cost_pa),
    }
    assumptions.append("Low scenario pairs low yield with low price; high pairs high yield with high price. Cost is held constant.")
    return result
