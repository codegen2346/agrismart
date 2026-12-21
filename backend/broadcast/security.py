"""Password hashing, server-side sessions and role-based access dependencies.

* Passwords: scrypt (stdlib ``hashlib.scrypt``) with a per-user random salt.
* Sessions: random 256-bit token in an HttpOnly cookie; only its SHA-256 hash
  is stored. ``Authorization: Bearer <token>`` is also accepted for API clients.
* CSRF: cookie-authenticated state-changing requests must carry the
  ``X-AgriSmart-Client`` header. Browsers cannot add a custom header
  cross-origin without a CORS preflight, which only allowed origins pass.
* Roles come from the database. Nothing the browser sends can change a role.
"""
from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import timedelta

from fastapi import Depends, HTTPException, Request
from sqlalchemy import delete, select
from sqlalchemy.orm import Session as DbSession

from .models import Session, User, as_utc, utcnow

COOKIE_NAME = "agrismart_session"
CSRF_HEADER = "x-agrismart-client"
_SCRYPT = {"n": 2 ** 14, "r": 8, "p": 1}


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, dklen=32, **_SCRYPT)
    return f"scrypt${_SCRYPT['n']}${_SCRYPT['r']}${_SCRYPT['p']}${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, dk = stored.split("$")
        calc = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), dklen=32, n=int(n), r=int(r), p=int(p))
        return hmac.compare_digest(calc.hex(), dk)
    except (ValueError, TypeError):
        return False


_DUMMY_HASH = hash_password(secrets.token_urlsafe(16))  # equalises timing for unknown e-mails


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(db: DbSession, user: User, ttl_hours: float) -> str:
    token = secrets.token_urlsafe(32)
    db.add(Session(token_hash=token_hash(token), user_id=user.id, expires_at=utcnow() + timedelta(hours=ttl_hours)))
    db.execute(delete(Session).where(Session.user_id == user.id, Session.expires_at < utcnow()))
    db.commit()
    return token


def authenticate(db: DbSession, email: str, password: str) -> User | None:
    user = db.scalar(select(User).where(User.email == email.strip().lower()))
    if user is None:
        verify_password(password, _DUMMY_HASH)
        return None
    if not user.is_active or not verify_password(password, user.password_hash):
        return None
    return user


def error(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


def get_db(request: Request):
    db = request.app.state.db.session()
    try:
        yield db
    finally:
        db.close()


def _token_from(request: Request) -> tuple[str | None, bool]:
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip(), False
    return request.cookies.get(COOKIE_NAME), True


def current_session(request: Request, db: DbSession = Depends(get_db)) -> tuple[User, str]:
    token, via_cookie = _token_from(request)
    if not token:
        raise error(401, "AUTH_REQUIRED", "Please sign in.")
    if via_cookie and request.method not in ("GET", "HEAD", "OPTIONS") and not request.headers.get(CSRF_HEADER):
        raise error(403, "CSRF_HEADER_MISSING", "Request blocked: missing client header.")
    th = token_hash(token)
    sess = db.get(Session, th)
    if sess is None or as_utc(sess.expires_at) <= utcnow():
        raise error(401, "SESSION_EXPIRED", "Your session has ended. Please sign in again.")
    user = db.get(User, sess.user_id)
    if user is None or not user.is_active:
        raise error(401, "AUTH_REQUIRED", "Please sign in.")
    return user, th


def current_user(sess: tuple[User, str] = Depends(current_session)) -> User:
    return sess[0]


def require_farmer(user: User = Depends(current_user)) -> User:
    if user.role != "farmer":
        raise error(403, "FORBIDDEN_ROLE", "This action is only available to farmer accounts.")
    return user


def require_officer(user: User = Depends(current_user)) -> User:
    if user.role != "officer" or user.officer_profile is None:
        raise error(403, "FORBIDDEN_ROLE", "This action is only available to agricultural officers.")
    return user


def require_verified_officer(user: User = Depends(require_officer)) -> User:
    if user.officer_profile.verification_status != "verified":
        raise error(403, "OFFICER_NOT_VERIFIED", "Your officer account has not been verified yet.")
    return user
