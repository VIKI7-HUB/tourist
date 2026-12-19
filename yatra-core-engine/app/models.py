from __future__ import annotations

from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import event, CheckConstraint, UniqueConstraint
from sqlalchemy.types import TypeDecorator, DateTime

db = SQLAlchemy()


def ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class UTCDateTime(TypeDecorator):
    """Timezone-aware UTC DateTime TypeDecorator for SQLite & relational DBs."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        return ensure_utc(value)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        return ensure_utc(value)


class Category(db.Model):
    __tablename__ = "categories"

    category_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    category_name = db.Column(db.String(64), unique=True, nullable=False, index=True)
    places = db.relationship("TouristPlace", backref="category", lazy="dynamic")

    def to_dict(self) -> dict:
        return {"category_id": self.category_id, "category_name": self.category_name}


class TouristPlace(db.Model):
    __tablename__ = "tourist_places"

    place_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    place_name = db.Column(db.String(150), nullable=False, index=True)
    city = db.Column(db.String(100), nullable=False, index=True)
    state = db.Column(db.String(64), nullable=False, default="Karnataka")
    category_id = db.Column(
        db.Integer,
        db.ForeignKey("categories.category_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    entry_fee = db.Column(db.Float, nullable=False, default=0.0)
    distance_km = db.Column(db.Float, nullable=True)
    rating = db.Column(db.Float, nullable=False, default=4.0)
    popularity = db.Column(db.Integer, nullable=False, default=75)
    description = db.Column(db.Text, nullable=True)
    best_time_to_visit = db.Column(db.String(100), nullable=False, default="October to March")
    image_url = db.Column(db.Text, nullable=True)
    image_source = db.Column(db.String(120), nullable=True)
    image_verified = db.Column(db.Boolean, nullable=False, default=False)
    is_sponsored = db.Column(db.Boolean, nullable=False, default=False)
    sponsored_until = db.Column(UTCDateTime, nullable=True)
    status = db.Column(db.String(16), nullable=False, default="ACTIVE", index=True)
    created_at = db.Column(UTCDateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        UTCDateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    __table_args__ = (
        UniqueConstraint("place_name", "city", name="uq_place_city"),
        CheckConstraint("entry_fee >= 0", name="chk_entry_fee_nonneg"),
        CheckConstraint("distance_km IS NULL OR distance_km >= 0", name="chk_distance_nonneg"),
        CheckConstraint("rating >= 1.0 AND rating <= 5.0", name="chk_rating_bounds"),
        CheckConstraint("popularity >= 0 AND popularity <= 100", name="chk_popularity_bounds"),
        CheckConstraint("status IN ('ACTIVE', 'INACTIVE')", name="chk_place_status"),
    )

    def to_dict(self) -> dict:
        created = ensure_utc(self.created_at)
        return {
            "place_id": self.place_id,
            "place_name": self.place_name,
            "city": self.city,
            "state": self.state,
            "category_id": self.category_id,
            "category_name": self.category.category_name if self.category else "Destination",
            "entry_fee": float(self.entry_fee),
            "distance_km": float(self.distance_km) if self.distance_km is not None else None,
            "rating": float(self.rating),
            "popularity": int(self.popularity),
            "description": self.description or "",
            "best_time_to_visit": self.best_time_to_visit,
            "image_url": self.image_url,
            "image_source": self.image_source,
            "image_verified": bool(self.image_verified),
            "is_sponsored": bool(self.is_sponsored),
            "status": self.status,
            "created_at": created.isoformat() if created else None,
            "created_at_epoch": created.timestamp() if created else 0.0,
        }


class RankingConfig(db.Model):
    __tablename__ = "ranking_config"

    config_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    profile_name = db.Column(db.String(64), unique=True, nullable=False, default="default")
    w_rating = db.Column(db.Float, nullable=False, default=0.40)
    w_popularity = db.Column(db.Float, nullable=False, default=0.30)
    w_preference = db.Column(db.Float, nullable=False, default=0.20)
    w_distance = db.Column(db.Float, nullable=False, default=0.10)
    w_cost = db.Column(db.Float, nullable=False, default=0.00)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    updated_at = db.Column(UTCDateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    def to_weights_dict(self) -> dict:
        return {
            "wRating": float(self.w_rating),
            "wPopularity": float(self.w_popularity),
            "wPreference": float(self.w_preference),
            "wDistance": float(self.w_distance),
            "wCost": float(self.w_cost),
        }


class UserAccount(db.Model):
    __tablename__ = "user_accounts"

    user_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False, index=True)
    city = db.Column(db.String(100), nullable=False, default="")
    phone = db.Column(db.String(32), nullable=False, default="")
    password_hash = db.Column(db.String(256), nullable=False)
    status = db.Column(db.String(16), nullable=False, default="ACTIVE")
    pref_category_id = db.Column(db.Integer, nullable=False, default=0)
    pref_max_budget = db.Column(db.Float, nullable=False, default=-1.0)
    pref_min_rating = db.Column(db.Float, nullable=False, default=0.0)
    pref_max_distance = db.Column(db.Float, nullable=False, default=-1.0)
    recent_searches_json = db.Column(db.Text, nullable=False, default="[]")
    created_at = db.Column(UTCDateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    last_login_at = db.Column(UTCDateTime, nullable=True)

    favorites = db.relationship("UserFavorite", backref="user", cascade="all, delete-orphan", lazy="dynamic")

    def to_public_dict(self) -> dict:
        import json

        try:
            recent = json.loads(self.recent_searches_json or "[]")
        except Exception:
            recent = []
        return {
            "user_id": self.user_id,
            "name": self.full_name,
            "email": self.email,
            "city": self.city,
            "phone": self.phone,
            "status": self.status,
            "created_at": ensure_utc(self.created_at).isoformat() if self.created_at else None,
            "last_login_at": ensure_utc(self.last_login_at).isoformat() if self.last_login_at else None,
            "favorites": [f.place_id for f in self.favorites.all()],
            "preferences": {
                "category_id": self.pref_category_id,
                "max_budget": self.pref_max_budget,
                "min_rating": self.pref_min_rating,
                "max_distance": self.pref_max_distance,
            },
            "recent_searches": recent,
        }


class UserFavorite(db.Model):
    __tablename__ = "user_favorites"

    favorite_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("user_accounts.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    place_id = db.Column(
        db.Integer,
        db.ForeignKey("tourist_places.place_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    created_at = db.Column(UTCDateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (UniqueConstraint("user_id", "place_id", name="uq_user_place_fav"),)


class AdminAccount(db.Model):
    __tablename__ = "admin_accounts"

    admin_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    username = db.Column(db.String(64), unique=True, nullable=False, index=True)
    display_name = db.Column(db.String(64), nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    strength_status = db.Column(db.String(32), nullable=False, default="ACCEPTABLE")
    breach_status = db.Column(db.String(32), nullable=False, default="UNKNOWN")
    password_change_required = db.Column(db.Boolean, nullable=False, default=False)
    last_login_at = db.Column(UTCDateTime, nullable=True)
    failed_attempts_total = db.Column(db.Integer, nullable=False, default=0)
    updated_at = db.Column(UTCDateTime, nullable=False, default=lambda: datetime.now(timezone.utc))


class SearchInteractionLog(db.Model):
    __tablename__ = "search_interaction_logs"

    log_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    timestamp = db.Column(UTCDateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    query_text = db.Column(db.String(160), nullable=False, default="")
    category_id = db.Column(db.Integer, nullable=False, default=0)
    result_count = db.Column(db.Integer, nullable=False, default=0)
    execution_ms = db.Column(db.Float, nullable=False, default=0.0)


class AuditLog(db.Model):
    """Immutable append-only audit log (Directive 6)."""

    __tablename__ = "audit_log"

    audit_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    timestamp = db.Column(UTCDateTime, nullable=False, default=lambda: datetime.now(timezone.utc), index=True)
    actor = db.Column(db.String(64), nullable=False, default="system")
    action_type = db.Column(db.String(48), nullable=False, index=True)
    target_table = db.Column(db.String(48), nullable=False, default="tourist_places")
    target_id = db.Column(db.String(64), nullable=True)
    summary = db.Column(db.Text, nullable=False, default="")
    verdict = db.Column(db.String(24), nullable=False, default="SUCCESS")

    def to_dict(self) -> dict:
        return {
            "audit_id": self.audit_id,
            "timestamp": ensure_utc(self.timestamp).isoformat() if self.timestamp else None,
            "actor": self.actor,
            "action_type": self.action_type,
            "target_table": self.target_table,
            "target_id": self.target_id,
            "summary": self.summary,
            "verdict": self.verdict,
        }


@event.listens_for(AuditLog, "before_update")
def _audit_no_update(mapper, connection, target):
    raise PermissionError("IMMUTABILITY_VIOLATION: AuditLog entries cannot be modified.")


@event.listens_for(AuditLog, "before_delete")
def _audit_no_delete(mapper, connection, target):
    raise PermissionError("IMMUTABILITY_VIOLATION: AuditLog entries cannot be deleted.")
