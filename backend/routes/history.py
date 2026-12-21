from __future__ import annotations

from fastapi import APIRouter, Header, HTTPException, Request

from ..schemas.crop import HistoryFeedback, HistorySave
from ..services.history import new_token

router = APIRouter(prefix="/api", tags=["history"])


def _token(x_owner_token: str | None) -> str:
    if not x_owner_token or len(x_owner_token) < 32 or len(x_owner_token) > 128:
        raise HTTPException(401, detail={"code": "OWNER_TOKEN_REQUIRED", "message": "A valid X-Owner-Token header is required"})
    return x_owner_token


@router.post("/history/token")
def issue_token():
    return {"token": new_token(),
            "note": "Keep this token private. It is the only key to your saved recommendations on this device."}


@router.get("/recommendations/history")
def list_history(request: Request, x_owner_token: str | None = Header(default=None)):
    return {"items": request.app.state.history.list(_token(x_owner_token))}


@router.post("/recommendations/history", status_code=201)
def save_history(body: HistorySave, request: Request, x_owner_token: str | None = Header(default=None)):
    tok = _token(x_owner_token)
    rec = request.app.state.recommender.cache.get(body.recommendation_id)
    if rec is None:
        raise HTTPException(404, detail={"code": "RECOMMENDATION_NOT_FOUND",
                                         "message": "Recommendation expired or unknown; please recalculate and save again"})
    return {"id": request.app.state.history.save(tok, rec, body.selected_crop)}


@router.patch("/recommendations/history/{hid}")
def update_history(hid: str, body: HistoryFeedback, request: Request, x_owner_token: str | None = Header(default=None)):
    if not request.app.state.history.update(_token(x_owner_token), hid, **body.model_dump()):
        raise HTTPException(404, detail={"code": "NOT_FOUND", "message": "History item not found"})
    return {"ok": True}


@router.delete("/recommendations/history/{hid}")
def delete_history(hid: str, request: Request, x_owner_token: str | None = Header(default=None)):
    if not request.app.state.history.delete(_token(x_owner_token), hid):
        raise HTTPException(404, detail={"code": "NOT_FOUND", "message": "History item not found"})
    return {"ok": True}
