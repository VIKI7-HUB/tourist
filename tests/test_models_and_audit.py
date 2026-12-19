from __future__ import annotations

from datetime import datetime, timedelta, timezone
import pytest
from sqlalchemy.exc import IntegrityError


def test_utc_datetime_helper_handles_naive_and_aware(core_app):
    from app.models import ensure_utc

    naive = datetime(2026, 1, 1, 12, 0, 0)
    aware = ensure_utc(naive)
    assert aware.tzinfo == timezone.utc
    ist = datetime(2026, 1, 1, 17, 30, 0, tzinfo=timezone(timedelta(hours=5, minutes=30)))
    assert ensure_utc(ist).hour == 12
    assert ensure_utc(None) is None


def test_seeded_34_places_and_6_categories(core_app):
    from app.models import Category, TouristPlace

    with core_app.app_context():
        assert Category.query.count() == 6
        assert TouristPlace.query.count() == 34


@pytest.mark.parametrize(
    "bad_kwargs",
    [
        {"rating": 0.5},
        {"rating": 5.5},
        {"entry_fee": -10.0},
        {"distance_km": -1.0},
        {"popularity": -1},
        {"popularity": 101},
        {"status": "DELETED"},
    ],
)
def test_tourist_place_check_constraints(core_app, bad_kwargs):
    from app.models import TouristPlace, db

    with core_app.app_context():
        kwargs = {
            "place_name": f"BadPlace_{len(bad_kwargs)}_{list(bad_kwargs.keys())[0]}",
            "city": "Hubballi",
            "category_id": 3,
            "entry_fee": 0.0,
            "distance_km": 10.0,
            "rating": 4.0,
            "popularity": 50,
            "status": "ACTIVE",
        }
        kwargs.update(bad_kwargs)
        db.session.add(TouristPlace(**kwargs))
        with pytest.raises(IntegrityError):
            db.session.commit()
        db.session.rollback()


def test_unique_place_city_constraint(core_app):
    from app.models import TouristPlace, db

    with core_app.app_context():
        db.session.add(TouristPlace(place_name="Unkal Lake & Park", city="Hubballi", category_id=3))
        with pytest.raises(IntegrityError):
            db.session.commit()
        db.session.rollback()


def test_foreign_key_constraint_enforced(core_app):
    from app.models import TouristPlace, db

    with core_app.app_context():
        db.session.add(TouristPlace(place_name="InvalidCatPlace", city="Hubballi", category_id=999))
        with pytest.raises(IntegrityError):
            db.session.commit()
        db.session.rollback()


def test_audit_log_is_strictly_immutable_on_update_and_delete(core_app):
    from app.models import AuditLog, db

    with core_app.app_context():
        entry = AuditLog(actor="Vivek", action_type="TEST_EVENT", summary="Immutable check")
        db.session.add(entry)
        db.session.commit()

        entry.summary = "Tampered"
        with pytest.raises(PermissionError, match="IMMUTABILITY_VIOLATION"):
            db.session.commit()
        db.session.rollback()

        loaded = db.session.get(AuditLog, entry.audit_id)
        db.session.delete(loaded)
        with pytest.raises(PermissionError, match="IMMUTABILITY_VIOLATION"):
            db.session.commit()
        db.session.rollback()
