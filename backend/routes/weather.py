from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, Request

from ..schemas.crop import INDIA_BBOX
from ..services.weather import WeatherError

router = APIRouter(prefix="/api/weather", tags=["weather"])


def _check(lat: float, lon: float):
    (la0, la1), (lo0, lo1) = INDIA_BBOX["lat"], INDIA_BBOX["lon"]
    if not (la0 <= lat <= la1 and lo0 <= lon <= lo1):
        raise HTTPException(422, detail={"code": "UNSUPPORTED_REGION", "message": "Coordinates are outside India"})


def _call(fn, *args):
    try:
        return fn(*args)
    except WeatherError as exc:
        raise HTTPException(exc.status, detail={"code": "WEATHER_UNAVAILABLE", "message": str(exc)})


@router.get("/geocode")
def geocode(request: Request, q: str = Query(min_length=2, max_length=80)):
    return _call(request.app.state.weather.geocode, q)


@router.get("/climate")
def climate(request: Request, lat: float = Query(ge=-90, le=90), lon: float = Query(ge=-180, le=180),
            season: str = Query(pattern="^(kharif|rabi|zaid)$")):
    _check(lat, lon)
    return _call(request.app.state.weather.climate, lat, lon, season)


@router.get("/forecast")
@router.get("")
def forecast(request: Request, lat: float = Query(ge=-90, le=90), lon: float = Query(ge=-180, le=180)):
    _check(lat, lon)
    return _call(request.app.state.weather.forecast, lat, lon)
