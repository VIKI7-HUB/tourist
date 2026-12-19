from __future__ import annotations

import os
import sys
from datetime import datetime, timedelta, timezone
import pytest

CORE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "yatra-core-engine"))
if CORE_DIR not in sys.path:
    sys.path.insert(0, CORE_DIR)

from app.ranking.engine import (
    CustomMaxHeap,
    _compare_tuple,
    compute_composite_score,
    insert_sponsored_placements,
    normalize_value,
    rank_search_results,
    tokenize_match,
    validate_weights,
)


@pytest.mark.parametrize(
    "raw,mn,mx,inv,expected",
    [
        (5.0, 0.0, 5.0, False, 1.0),
        (0.0, 0.0, 5.0, False, 0.0),
        (2.5, 0.0, 5.0, False, 0.5),
        (10.0, 0.0, 5.0, False, 1.0),
        (-2.0, 0.0, 5.0, False, 0.0),
        (0.0, 0.0, 500.0, True, 1.0),
        (500.0, 0.0, 500.0, True, 0.0),
        (250.0, 0.0, 500.0, True, 0.5),
        (5.0, 5.0, 5.0, False, 0.5),
        (None, 0.0, 5.0, False, 0.0),
    ],
)
def test_normalize_value_bounds_and_zero_div(raw, mn, mx, inv, expected):
    assert normalize_value(raw, mn, mx, lower_is_better=inv) == pytest.approx(expected, abs=1e-6)


@pytest.mark.parametrize(
    "bad_weights",
    [
        {"wRating": -0.1, "wPopularity": 0.5, "wPreference": 0.3, "wDistance": 0.3, "wCost": 0.0},
        {"wRating": 0.5, "wPopularity": 0.5, "wPreference": 0.5, "wDistance": 0.0, "wCost": 0.0},
        {"wRating": 0.1, "wPopularity": 0.1, "wPreference": 0.1, "wDistance": 0.1, "wCost": 0.1},
    ],
)
def test_validate_weights_rejects_invalid(bad_weights):
    with pytest.raises(ValueError, match="RULE VIOLATION"):
        validate_weights(bad_weights)


def test_composite_score_1_to_5_bounds():
    min_place = {"rating": 0, "popularity": 0, "distance_km": 500, "entry_fee": 500, "category_id": 1}
    max_place = {"rating": 5, "popularity": 100, "distance_km": 0, "entry_fee": 0, "category_id": 1}
    assert compute_composite_score(min_place, preferred_category_id=0)["composite_score"] == 1.0
    assert compute_composite_score(max_place, preferred_category_id=1)["composite_score"] == 5.0
    assert compute_composite_score(max_place, preferred_category_id=0)["composite_score"] == 4.2


@pytest.mark.parametrize(
    "query,expected",
    [
        ("", True),
        ("falls", True),
        ("jog falls", True),
        ("falls shivamogga", True),
        ("temple hampi", False),
        ("nonexistentxyz", False),
    ],
)
def test_tokenize_match_multi_word(query, expected):
    place = {
        "place_name": "Jog Falls Viewpoint",
        "city": "Shivamogga",
        "state": "Karnataka",
        "category_name": "Nature",
        "description": "Dramatic plunge waterfall in Western Ghats.",
    }
    assert tokenize_match(place, query) is expected


@pytest.mark.parametrize("k", [1, 3, 5, 10])
def test_custom_max_heap_matches_full_sort(k):
    items = [
        {"place_id": i, "place_name": f"Place_{i}", "composite_score": 1.0 + (i % 7) * 0.5, "rating": 4.0 + (i % 3) * 0.3, "popularity": 70 + i, "created_at_epoch": float(i)}
        for i in range(1, 26)
    ]
    heap = CustomMaxHeap()
    heap.build_heap(items)
    heap_ids = [x["place_id"] for x in heap.get_top_k(k)]
    full_sorted = sorted(items, key=_compare_tuple)[:k]
    assert heap_ids == [x["place_id"] for x in full_sorted]


def test_deterministic_three_tier_tie_breaker():
    places = [
        {"place_id": 10, "place_name": "Zeta Falls", "city": "A", "category_id": 3, "rating": 4.5, "popularity": 80, "distance_km": 50, "entry_fee": 0, "status": "ACTIVE", "created_at_epoch": 100.0},
        {"place_id": 11, "place_name": "Alpha Falls", "city": "A", "category_id": 3, "rating": 4.5, "popularity": 80, "distance_km": 50, "entry_fee": 0, "status": "ACTIVE", "created_at_epoch": 100.0},
        {"place_id": 12, "place_name": "Beta Falls", "city": "A", "category_id": 3, "rating": 4.5, "popularity": 80, "distance_km": 50, "entry_fee": 0, "status": "ACTIVE", "created_at_epoch": 200.0},
    ]
    res = rank_search_results(places)["results"]
    assert [r["place_name"] for r in res] == ["Beta Falls", "Alpha Falls", "Zeta Falls"]


@pytest.mark.parametrize("sort_by", ["score", "rating", "distance", "fee", "popularity"])
def test_rank_search_results_sort_modes(sort_by):
    places = [
        {"place_id": 1, "place_name": "A", "city": "X", "category_id": 1, "rating": 4.9, "popularity": 60, "distance_km": 300, "entry_fee": 100, "status": "ACTIVE"},
        {"place_id": 2, "place_name": "B", "city": "X", "category_id": 1, "rating": 4.1, "popularity": 95, "distance_km": 10, "entry_fee": 0, "status": "ACTIVE"},
        {"place_id": 3, "place_name": "C", "city": "X", "category_id": 1, "rating": 4.8, "popularity": 90, "distance_km": 100, "entry_fee": 50, "status": "INACTIVE"},
    ]
    out = rank_search_results(places, sort_by=sort_by)["results"]
    assert len(out) == 2
    assert all(p["status"] == "ACTIVE" for p in out)


def test_1_to_5_sponsored_interleaver_and_expiry():
    organic = [{"place_id": i, "place_name": f"Org_{i}"} for i in range(1, 12)]
    now = datetime.now(timezone.utc)
    sponsors = [
        {"place_id": 101, "place_name": "Expired", "sponsored_until": now - timedelta(days=1)},
        {"place_id": 102, "place_name": "Spon_1", "sponsored_until": now + timedelta(days=5)},
        {"place_id": 103, "place_name": "Spon_2", "sponsored_until": now + timedelta(days=5)},
        {"place_id": 104, "place_name": "Spon_3", "sponsored_until": now + timedelta(days=5)},
    ]
    merged = insert_sponsored_placements(organic, sponsors, slots_per_group=5)
    sponsored_positions = [m["rank"] for m in merged if m["is_sponsored"]]
    assert sponsored_positions == [1, 6]
    assert all(m["place_name"] != "Expired" for m in merged)
