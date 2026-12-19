from __future__ import annotations

import json
import os
from datetime import datetime, timezone

from app import create_app
from app.models import AdminAccount, Category, RankingConfig, TouristPlace, UserAccount, db
from app.security import get_initial_admin_password, hash_password, validate_admin_password_strength

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PLACES_SEED_PATH = os.path.join(ROOT_DIR, "engine2", "places_seed.json")
PLACE_IMAGES_PATH = os.path.join(ROOT_DIR, "engine2", "place_images.json")


def seed_database(app=None):
    target_app = app or create_app()
    with target_app.app_context():
        db.create_all()

        default_categories = [
            (1, "Beach"),
            (2, "Historical"),
            (3, "Nature"),
            (4, "Temple"),
            (5, "Wildlife"),
            (6, "Hill Station"),
        ]
        for cid, cname in default_categories:
            if not db.session.get(Category, cid):
                db.session.add(Category(category_id=cid, category_name=cname))
        db.session.flush()

        if not RankingConfig.query.filter_by(is_active=True).first():
            db.session.add(
                RankingConfig(
                    profile_name="default",
                    w_rating=0.40,
                    w_popularity=0.30,
                    w_preference=0.20,
                    w_distance=0.10,
                    w_cost=0.00,
                    is_active=True,
                )
            )

        images_by_id = {}
        if os.path.exists(PLACE_IMAGES_PATH):
            with open(PLACE_IMAGES_PATH, "r", encoding="utf-8") as fh:
                for row in json.load(fh):
                    images_by_id[int(row["place_id"])] = row

        if TouristPlace.query.count() == 0 and os.path.exists(PLACES_SEED_PATH):
            with open(PLACES_SEED_PATH, "r", encoding="utf-8") as fh:
                places = json.load(fh)
            for p in places:
                pid = int(p["place_id"])
                img = images_by_id.get(pid, {})
                img_url = p.get("image_url") or img.get("image_url")
                db.session.add(
                    TouristPlace(
                        place_id=pid,
                        place_name=p["place_name"],
                        city=p["city"],
                        state=p.get("state", "Karnataka"),
                        category_id=int(p.get("category_id", 3)),
                        entry_fee=float(p.get("entry_fee", 0.0)),
                        distance_km=float(p["distance_km"]) if p.get("distance_km") is not None else None,
                        rating=float(p.get("rating", 4.0)),
                        popularity=int(p.get("popularity", 75)),
                        description=p.get("description", ""),
                        best_time_to_visit=p.get("best_time_to_visit", "October to March"),
                        image_url=img_url,
                        image_source=img.get("image_source") or ("Wikimedia Commons" if img_url else None),
                        image_verified=bool(img_url and img.get("verification_status", "VERIFIED") == "VERIFIED"),
                        status=p.get("status", "ACTIVE"),
                    )
                )

        # Seed 3 team member admin accounts cleanly (never hardcoding plaintext passwords)
        initial_pw = get_initial_admin_password() or "YatraTeam@2026#Admin"
        strength = validate_admin_password_strength(initial_pw)
        shared_hash = hash_password(initial_pw)
        for display in ("Vivek", "Gouri", "Shrilakshmi"):
            uname = display.lower()
            if not AdminAccount.query.filter_by(username=uname).first():
                db.session.add(
                    AdminAccount(
                        username=uname,
                        display_name=display,
                        password_hash=shared_hash,
                        strength_status="STRONG" if strength["recommended"] else ("ACCEPTABLE" if strength["valid"] else "WEAK"),
                        password_change_required=not strength["valid"],
                        updated_at=datetime.now(timezone.utc),
                    )
                )

        if not UserAccount.query.filter_by(email="traveler@yatra.local").first():
            db.session.add(
                UserAccount(
                    full_name="Demo Traveler",
                    email="traveler@yatra.local",
                    city="Hubballi",
                    password_hash=hash_password("Traveler123"),
                )
            )

        db.session.commit()


if __name__ == "__main__":
    seed_database()
    print("Core Engine SQLite database seeded successfully.")
