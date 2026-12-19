from __future__ import annotations

import os
import sys
import pytest

CORE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "yatra-core-engine"))
if CORE_DIR not in sys.path:
    sys.path.insert(0, CORE_DIR)

from app.ranking.engine import compute_composite_score, normalize_value, tokenize_match


@pytest.mark.parametrize("place_id", range(1, 35))
def test_all_34_places_score_within_1_to_5(core_app, place_id):
    from app.models import TouristPlace, db

    with core_app.app_context():
        p = db.session.get(TouristPlace, place_id)
        assert p is not None
        res = compute_composite_score(p.to_dict(), preferred_category_id=p.category_id)
        assert 1.0 <= res["composite_score"] <= 5.0


@pytest.mark.parametrize("rating", [1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.2, 4.5, 4.8, 5.0])
def test_rating_normalization_monotonic(rating):
    n = normalize_value(rating, 0.0, 5.0)
    assert 0.0 <= n <= 1.0
    assert n == pytest.approx(rating / 5.0, abs=1e-6)


@pytest.mark.parametrize("dist", [0, 10, 25, 50, 100, 150, 200, 300, 400, 500, 750])
def test_distance_inversion_clamping(dist):
    n = normalize_value(dist, 0.0, 500.0, lower_is_better=True)
    assert 0.0 <= n <= 1.0
    if dist >= 500:
        assert n == 0.0


@pytest.mark.parametrize(
    "kw",
    [
        "unkal", "hubballi", "gokarna", "murudeshwar", "yana", "sathodi",
        "magod", "sirsi", "dandeli", "ulavi", "banavasi", "udupi",
        "hampi", "badami", "pattadakal", "aihole", "vijayapura", "chitradurga",
        "jog", "agumbe", "mullayanagiri", "kudremukh", "belur", "halebidu",
        "mysuru", "chamundi", "abbey", "madikeri", "bandipur", "temple",
    ],
)
def test_catalog_keyword_coverage(core_app, kw):
    from app.models import TouristPlace

    with core_app.app_context():
        places = [p.to_dict() for p in TouristPlace.query.all()]
        assert any(tokenize_match(p, kw) for p in places)
