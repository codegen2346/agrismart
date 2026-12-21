"""Request/response schemas for the crop recommendation API."""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

INDIAN_STATES = {
    "andhra pradesh", "arunachal pradesh", "assam", "bihar", "chhattisgarh", "goa", "gujarat", "haryana",
    "himachal pradesh", "jharkhand", "karnataka", "kerala", "madhya pradesh", "maharashtra", "manipur",
    "meghalaya", "mizoram", "nagaland", "odisha", "punjab", "rajasthan", "sikkim", "tamil nadu", "telangana",
    "tripura", "uttar pradesh", "uttarakhand", "west bengal", "andaman and nicobar islands", "chandigarh",
    "dadra and nagar haveli and daman and diu", "delhi", "jammu and kashmir", "ladakh", "lakshadweep",
    "puducherry",
}
# Approximate bounding box of India; used only to reject clearly foreign coordinates.
INDIA_BBOX = {"lat": (6.0, 37.6), "lon": (68.0, 97.5)}

SoilType = Literal["alluvial", "black", "red", "clay_loam", "sandy_loam", "clay", "laterite"]
Season = Literal["kharif", "rabi", "zaid"]
Irrigation = Literal["none", "partial", "full"]
WaterAvailability = Literal["low", "moderate", "high"]
IrrigationSource = Literal["none", "rainfed", "borewell", "open_well", "canal", "tank", "river", "drip", "sprinkler", "other"]
Duration = Literal["short", "medium", "long", "any"]
Objective = Literal["lower_investment", "lower_water", "higher_income", "lower_risk", "short_duration"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Location(Strict):
    state: str = Field(min_length=2, max_length=60)
    district: Optional[str] = Field(default=None, max_length=80)
    village: Optional[str] = Field(default=None, max_length=80)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    elevation_m: Optional[float] = Field(default=None, ge=-100, le=9000)

    @field_validator("state")
    @classmethod
    def state_in_india(cls, v: str) -> str:
        if v.strip().lower() not in INDIAN_STATES:
            raise ValueError("UNSUPPORTED_REGION: crop calendars in AgriSmart cover Indian states and union territories only")
        return v.strip()

    @model_validator(mode="after")
    def coords_in_india(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("latitude and longitude must be given together")
        if self.latitude is not None:
            (la0, la1), (lo0, lo1) = INDIA_BBOX["lat"], INDIA_BBOX["lon"]
            if not (la0 <= self.latitude <= la1 and lo0 <= self.longitude <= lo1):
                raise ValueError("UNSUPPORTED_REGION: coordinates are outside India")
        return self


class SoilTest(Strict):
    nitrogen: Optional[float] = Field(default=None, ge=0, le=1000)
    phosphorus: Optional[float] = Field(default=None, ge=0, le=1000)
    potassium: Optional[float] = Field(default=None, ge=0, le=2000)
    ph: Optional[float] = Field(default=None, ge=0, le=14)
    nutrient_unit: Literal["dataset_scale", "kg_per_ha"] = "dataset_scale"
    moisture_pct: Optional[float] = Field(default=None, ge=0, le=100)
    organic_carbon_pct: Optional[float] = Field(default=None, ge=0, le=15)
    ec_ds_per_m: Optional[float] = Field(default=None, ge=0, le=50)
    source: Literal["manual", "soil_health_card"] = "manual"
    confirmed_by_farmer: bool = True
    test_date: Optional[str] = Field(default=None, max_length=20)

    @model_validator(mode="after")
    def card_values_confirmed(self):
        if self.source == "soil_health_card" and not self.confirmed_by_farmer:
            raise ValueError("Soil Health Card values must be reviewed and confirmed by the farmer before use")
        return self


class Climate(Strict):
    """Historical climate for the farm. Either fetched by the backend from
    Open-Meteo (ERA5) or entered manually by the farmer."""
    season_mean_temp_c: Optional[float] = Field(default=None, ge=-20, le=55)
    annual_mean_temp_c: Optional[float] = Field(default=None, ge=-20, le=55)
    season_mean_humidity_pct: Optional[float] = Field(default=None, ge=0, le=100)
    annual_rainfall_mm: Optional[float] = Field(default=None, ge=0, le=12000)
    season_rainfall_mm: Optional[float] = Field(default=None, ge=0, le=10000)
    season_months: Optional[int] = Field(default=None, ge=1, le=12)
    source: Literal["open-meteo-archive", "manual"] = "manual"
    period: Optional[str] = Field(default=None, max_length=40)

    @model_validator(mode="after")
    def season_within_annual(self):
        if (self.season_rainfall_mm is not None and self.annual_rainfall_mm is not None
                and self.season_rainfall_mm > self.annual_rainfall_mm):
            raise ValueError("season rainfall cannot exceed annual rainfall")
        return self


class RecommendRequest(Strict):
    mode: Literal["basic", "advanced"]
    location: Location
    farm_area: float = Field(gt=0, le=10000)
    area_unit: Literal["acre", "hectare"] = "acre"
    soil_type: SoilType
    season: Season
    previous_crop: Optional[str] = Field(default=None, max_length=40)
    irrigation: Irrigation
    irrigation_source: Optional[IrrigationSource] = None
    water_availability: WaterAvailability
    budget_inr: Optional[float] = Field(default=None, ge=0, le=1e9)
    preferred_duration: Duration = "any"
    objective: Optional[Objective] = None
    soil: Optional[SoilTest] = None
    climate: Optional[Climate] = None
    fetch_climate: bool = True

    @model_validator(mode="after")
    def mode_requirements(self):
        if self.mode == "advanced":
            s = self.soil
            if s is None or None in (s.nitrogen, s.phosphorus, s.potassium, s.ph):
                raise ValueError("Advanced mode requires measured nitrogen, phosphorus, potassium and pH")
        if self.mode == "basic" and self.soil is not None:
            if any(v is not None for v in (self.soil.nitrogen, self.soil.phosphorus, self.soil.potassium)):
                raise ValueError("Basic mode does not use NPK values; use advanced mode for soil-test results")
        return self


class CompareRequest(Strict):
    request: RecommendRequest
    crop_ids: list[str] = Field(min_length=2, max_length=4)


class Scenario(Strict):
    low: float = Field(ge=0)
    expected: float = Field(ge=0)
    high: float = Field(ge=0)

    @model_validator(mode="after")
    def ordered(self):
        if not (self.low <= self.expected <= self.high):
            raise ValueError("scenario values must satisfy low <= expected <= high")
        return self


class EconomicsRequest(Strict):
    crop_id: str = Field(max_length=40)
    farm_area: float = Field(gt=0, le=10000)
    area_unit: Literal["acre", "hectare"] = "acre"
    yield_per_area: Optional[Scenario] = None
    yield_unit: Literal["kg", "quintal", "tonne"] = "quintal"
    yield_area_unit: Literal["acre", "hectare"] = "acre"
    price_per_quintal: Optional[Scenario] = None
    use_msp_as_price: bool = False
    cost_per_area: Optional[float] = Field(default=None, ge=0, le=1e8)
    cost_area_unit: Literal["acre", "hectare"] = "acre"


class HistorySave(Strict):
    recommendation_id: str = Field(min_length=8, max_length=64)
    selected_crop: Optional[str] = Field(default=None, max_length=40)


class HistoryFeedback(Strict):
    selected_crop: Optional[str] = Field(default=None, max_length=40)
    feedback: Optional[str] = Field(default=None, max_length=1000)
    rating: Optional[int] = Field(default=None, ge=1, le=5)
