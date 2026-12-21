from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request

from ..schemas.crop import CompareRequest, EconomicsRequest, RecommendRequest
from ..services import economics

router = APIRouter(prefix="/api", tags=["crop"])


def _crop_public(c: dict) -> dict:
    return {k: c[k] for k in ("id", "ml_label", "names", "scientific_name", "category", "seasons", "perennial",
                              "season_sources", "water", "regional_constraints", "msp", "last_reviewed")} | {
        "ml_supported": c["ml_label"] is not None, "ecocrop": c["ecocrop"]}


@router.get("/crops")
def list_crops(request: Request):
    rules = request.app.state.rules
    return {"crops": [_crop_public(c) for c in rules.crops.values()], "sources": rules.meta["sources"]}


@router.get("/crops/{crop_id}")
def get_crop(crop_id: str, request: Request):
    c = request.app.state.rules.crops.get(crop_id)
    if not c:
        raise HTTPException(404, detail={"code": "UNSUPPORTED_CROP", "message": f"Crop '{crop_id}' is not supported"})
    return _crop_public(c)


@router.post("/crop/recommend")
def recommend(req: RecommendRequest, request: Request):
    return request.app.state.recommender.recommend(req)


@router.post("/crop/recommend/basic")
def recommend_basic(req: RecommendRequest, request: Request):
    if req.mode != "basic":
        raise HTTPException(422, detail={"code": "MODE_MISMATCH", "message": "This endpoint only accepts mode='basic'"})
    return request.app.state.recommender.recommend(req)


@router.post("/crop/compare")
def compare(body: CompareRequest, request: Request):
    rules = request.app.state.rules
    unknown = [c for c in body.crop_ids if c not in rules.crops]
    if unknown:
        raise HTTPException(404, detail={"code": "UNSUPPORTED_CROP", "message": f"Unsupported crop(s): {', '.join(unknown)}"})
    if len(set(body.crop_ids)) != len(body.crop_ids):
        raise HTTPException(422, detail={"code": "DUPLICATE_CROPS", "message": "crop_ids must be distinct"})
    return request.app.state.recommender.recommend(body.request, only_crops=body.crop_ids)


@router.post("/economics/estimate")
def estimate(req: EconomicsRequest, request: Request):
    c = request.app.state.rules.crops.get(req.crop_id)
    if not c:
        raise HTTPException(404, detail={"code": "UNSUPPORTED_CROP", "message": f"Crop '{req.crop_id}' is not supported"})
    return economics.estimate(req, c)
