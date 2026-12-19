from __future__ import annotations

from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

portal_db = SQLAlchemy()


class CachedCategory(portal_db.Model):
    __tablename__ = "cached_categories"

    category_id = portal_db.Column(portal_db.Integer, primary_key=True)
    category_name = portal_db.Column(portal_db.String(64), nullable=False)

    def to_dict(self) -> dict:
        return {"category_id": self.category_id, "category_name": self.category_name}


class CachedPlace(portal_db.Model):
    __tablename__ = "cached_places"

    place_id = portal_db.Column(portal_db.Integer, primary_key=True)
    place_name = portal_db.Column(portal_db.String(150), nullable=False, index=True)
    city = portal_db.Column(portal_db.String(100), nullable=False, index=True)
    state = portal_db.Column(portal_db.String(64), nullable=False, default="Karnataka")
    category_id = portal_db.Column(portal_db.Integer, nullable=False, default=3)
    category_name = portal_db.Column(portal_db.String(64), nullable=False, default="Nature")
    entry_fee = portal_db.Column(portal_db.Float, nullable=False, default=0.0)
    distance_km = portal_db.Column(portal_db.Float, nullable=True)
    rating = portal_db.Column(portal_db.Float, nullable=False, default=4.0)
    popularity = portal_db.Column(portal_db.Integer, nullable=False, default=75)
    description = portal_db.Column(portal_db.Text, nullable=True)
    best_time_to_visit = portal_db.Column(portal_db.String(100), nullable=False, default="October to March")
    image_url = portal_db.Column(portal_db.Text, nullable=True)
    status = portal_db.Column(portal_db.String(16), nullable=False, default="ACTIVE")
    synced_at = portal_db.Column(portal_db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    def to_dict(self) -> dict:
        return {
            "place_id": self.place_id,
            "place_name": self.place_name,
            "city": self.city,
            "state": self.state,
            "category_id": self.category_id,
            "category_name": self.category_name,
            "entry_fee": float(self.entry_fee),
            "distance_km": float(self.distance_km) if self.distance_km is not None else None,
            "rating": float(self.rating),
            "popularity": int(self.popularity),
            "description": self.description or "",
            "best_time_to_visit": self.best_time_to_visit,
            "image_url": self.image_url,
            "status": self.status,
        }
