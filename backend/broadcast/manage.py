"""Administration CLI for accounts (run from the repository root).

    python -m backend.broadcast.manage migrate
    python -m backend.broadcast.manage seed-demo            # local TEST accounts (refused in production)
    python -m backend.broadcast.manage create-officer --email officer@dept.gov.in --name "..." \\
        --designation "Agricultural Officer" --state "Andhra Pradesh" --districts Srikakulam,Kakinada --verify
    python -m backend.broadcast.manage list-users

Officer accounts can only be created here, by someone with server/database
access. That is the "verified provisioning" step: the web API cannot create
or promote officers. Passwords are read from the terminal (getpass) or from
the AGRISMART_NEW_PASSWORD environment variable, never from arguments.
"""
from __future__ import annotations

import argparse
import getpass
import os
import secrets
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession

from ..config import get_settings
from .db import Database, run_migrations
from .models import FarmerProfile, OfficerProfile, User
from .security import hash_password

# Fictional local test accounts for the hackathon demonstration. Never real people.
DEMO_OFFICERS = [
    {"email": "officer.test@agrismart.local", "name": "Test Officer (Srikakulam & Kakinada)",
     "designation": "Agricultural Extension Officer — TEST ACCOUNT",
     "jurisdiction": {"state": "Andhra Pradesh", "districts": ["Srikakulam", "Kakinada"]}},
    {"email": "officer.warangal.test@agrismart.local", "name": "Test Officer (Warangal)",
     "designation": "Agricultural Extension Officer — TEST ACCOUNT",
     "jurisdiction": {"state": "Telangana", "districts": ["Warangal"]}},
]
DEMO_FARMERS = [
    {"email": "farmer.a.test@agrismart.local", "name": "Test Farmer A", "state": "Andhra Pradesh", "district": "Srikakulam",
     "village": "Amadalavalasa", "region_id": "coastal_south", "active_crops": ["rice"], "season": "kharif", "preferred_language": "te"},
    {"email": "farmer.b.test@agrismart.local", "name": "Test Farmer B", "state": "Andhra Pradesh", "district": "Srikakulam",
     "village": "Palasa", "region_id": "coastal_south", "active_crops": ["cotton"], "season": "kharif", "preferred_language": "en"},
    {"email": "farmer.c.test@agrismart.local", "name": "Test Farmer C", "state": "Andhra Pradesh", "district": "Kakinada",
     "village": "Peddapuram", "region_id": "coastal_south", "active_crops": ["rice"], "season": "kharif", "preferred_language": "en"},
    # Control account: same crop as Farmer A but outside the Srikakulam & Kakinada officer's jurisdiction,
    # so none of that officer's alerts can reach this farmer.
    {"email": "farmer.d.test@agrismart.local", "name": "Test Farmer D", "state": "Andhra Pradesh", "district": "Visakhapatnam",
     "village": "Bheemunipatnam", "region_id": "coastal_south", "active_crops": ["rice"], "season": "kharif", "preferred_language": "en"},
]


def seed_demo(db: DbSession, password: str | None, quiet: bool = False) -> str | None:
    """Create missing demo accounts. Returns the password used when one was generated."""
    if get_settings().is_production:
        raise SystemExit("Refusing to create demo accounts when AGRISMART_ENV=production.")
    generated = None
    if password is None:
        password = os.getenv("DEMO_ACCOUNT_PASSWORD") or None
    if password is None:
        password = generated = secrets.token_urlsafe(12)
    created = []
    for o in DEMO_OFFICERS:
        if db.scalar(select(User).where(User.email == o["email"])):
            continue
        u = User(email=o["email"], name=o["name"], role="officer", password_hash=hash_password(password), is_demo=True)
        u.officer_profile = OfficerProfile(designation=o["designation"], jurisdiction=o["jurisdiction"], verification_status="verified")
        db.add(u)
        created.append(o["email"])
    for f in DEMO_FARMERS:
        if db.scalar(select(User).where(User.email == f["email"])):
            continue
        u = User(email=f["email"], name=f["name"], role="farmer", password_hash=hash_password(password), is_demo=True)
        u.farmer_profile = FarmerProfile(**{k: f[k] for k in ("state", "district", "village", "region_id", "active_crops",
                                                             "season", "preferred_language")}, location_confirmed=True)
        db.add(u)
        created.append(f["email"])
    db.commit()
    if created and not quiet:
        print("Created test accounts:\n  " + "\n  ".join(created))
        if generated:
            print(f"Password for these test accounts (shown once): {generated}")
    return generated if created else None


def _password() -> str:
    pw = os.getenv("AGRISMART_NEW_PASSWORD") or getpass.getpass("New password (min 12 chars): ")
    if len(pw) < 12:
        raise SystemExit("Password must be at least 12 characters.")
    return pw


def main(argv=None):
    ap = argparse.ArgumentParser(prog="python -m backend.broadcast.manage")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("migrate")
    sub.add_parser("seed-demo")
    sub.add_parser("list-users")
    co = sub.add_parser("create-officer")
    co.add_argument("--email", required=True)
    co.add_argument("--name", required=True)
    co.add_argument("--designation", required=True)
    co.add_argument("--state", required=True)
    co.add_argument("--districts", default="", help="Comma-separated; omit for the whole state")
    co.add_argument("--verify", action="store_true", help="Mark verified (allowed to publish)")
    vo = sub.add_parser("verify-officer")
    vo.add_argument("--email", required=True)
    args = ap.parse_args(argv)
    s = get_settings()
    if args.cmd == "migrate":
        run_migrations(s.database_url)
        print("Database migrated to the latest revision.")
        return
    db = Database(s.database_url, auto_migrate=True).session()
    if args.cmd == "seed-demo":
        if seed_demo(db, password=None) is None and not db.scalar(select(User).where(User.is_demo.is_(True))):
            print("No accounts created.")
        else:
            print("Demo accounts are present. Set DEMO_ACCOUNT_PASSWORD before seeding to choose their password.")
        if s.community_demo_enabled:
            from .community import seed_community_demo
            seed_community_demo(db)
            print("Community disease demo: Test Farmer E and the four demonstration observations are present.")
    elif args.cmd == "list-users":
        for u in db.scalars(select(User).order_by(User.role, User.id)):
            extra = u.officer_profile.verification_status if u.officer_profile else ""
            print(f"{u.id:4d}  {u.role:8s}  {'demo' if u.is_demo else '    '}  {u.email}  {extra}")
    elif args.cmd == "create-officer":
        if db.scalar(select(User).where(User.email == args.email.lower())):
            raise SystemExit("A user with this e-mail already exists.")
        districts = [d.strip() for d in args.districts.split(",") if d.strip()] or None
        u = User(email=args.email.lower(), name=args.name, role="officer", password_hash=hash_password(_password()))
        u.officer_profile = OfficerProfile(designation=args.designation, jurisdiction={"state": args.state, "districts": districts},
                                           verification_status="verified" if args.verify else "pending")
        db.add(u)
        db.commit()
        print(f"Officer {u.email} created ({u.officer_profile.verification_status}).")
    elif args.cmd == "verify-officer":
        u = db.scalar(select(User).where(User.email == args.email.lower(), User.role == "officer"))
        if not u:
            raise SystemExit("No such officer.")
        u.officer_profile.verification_status = "verified"
        db.commit()
        print(f"Officer {u.email} verified.")


if __name__ == "__main__":
    sys.exit(main())
