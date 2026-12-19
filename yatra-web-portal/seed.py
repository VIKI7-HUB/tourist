from __future__ import annotations

import json
import os

from app import create_portal_app
from app.models import CachedCategory, CachedPlace, portal_db

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PLACES_SEED_PATH = os.path.join(ROOT_DIR, "engine2", "places_seed.json")
PLACE_IMAGES_PATH = os.path.join(ROOT_DIR, "engine2", "place_images.json")


def seed_portal_cache(app=None):
    target_app = app or create_portal_app()
    with target_app.app_context():
        portal_db.create_all()
        for cid, cname in ((1, "Beach"), (2, "Historical"), (3, "Nature"), (4, "Temple"), (5, "Wildlife"), (6, "Hill Station")):
            if not portal_db.session.get(CachedCategory, cid):
                portal_db.session.add(CachedCategory(category_id=cid, category_name=cname))

        images_by_id = {}
        if os.path.exists(PLACE_IMAGES_PATH):
            with open(PLACE_IMAGES_PATH, "r", encoding="utf-8") as fh:
                for row in json.load(fh):
                    images_by_id[int(row["place_id"])] = row

        if CachedPlace.query.count() == 0 and os.path.exists(PLACES_SEED_PATH):
            with open(PLACES_SEED_PATH, "r", encoding="utf-8") as fh:
                for p in json.load(fh):
                    pid = int(p["place_id"])
                    img = images_by_id.get(pid, {})
                    portal_db.session.add(
                        CachedPlace(
                            place_id=pid,
                            place_name=p["place_name"],
                            city=p["city"],
                            state=p.get("state", "Karnataka"),
                            category_id=int(p.get("category_id", 3)),
                            category_name=p.get("category_name", "Nature"),
                            entry_fee=float(p.get("entry_fee", 0.0)),
                            distance_km=float(p["distance_km"]) if p.get("distance_km") is not None else None,
                            rating=float(p.get("rating", 4.0)),
                            popularity=int(p.get("popularity", 75)),
                            description=p.get("description", ""),
                            best_time_to_visit=p.get("best_time_to_visit", "October to March"),
                            image_url=p.get("image_url") or img.get("image_url"),
                            status=p.get("status", "ACTIVE"),
                        )
                    )
        portal_db.session.commit()


if __name__ == "__main__":
    seed_portal_cache()
    print("Portal SQLite cache seeded successfully.")
