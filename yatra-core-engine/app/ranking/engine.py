from __future__ import annotations

import math
import time
from datetime import datetime, timezone

MAX_RATING = 5.0
MAX_POPULARITY = 100.0
MAX_REFERENCE_DISTANCE = 500.0
MAX_REFERENCE_FEE = 500.0
WEIGHT_KEYS = ("wRating", "wPopularity", "wPreference", "wDistance", "wCost")


def validate_weights(raw_weights: dict | None = None) -> dict:
    defaults = {
        "wRating": 0.40,
        "wPopularity": 0.30,
        "wPreference": 0.20,
        "wDistance": 0.10,
        "wCost": 0.00,
    }
    source = raw_weights or {}
    weights = {}
    for key in WEIGHT_KEYS:
        val = defaults[key] if key not in source or source[key] is None else float(source[key])
        if not math.isfinite(val) or val < 0:
            raise ValueError(f"RULE VIOLATION: {key} must be a finite, non-negative number.")
        weights[key] = val
    total = sum(weights.values())
    if abs(total - 1.0) > 0.005:
        raise ValueError(f"RULE VIOLATION: Ranking weights must sum to 1.000 (got {total:.3f}).")
    return weights


def normalize_value(
    raw_val: float | None,
    min_val: float,
    max_val: float,
    lower_is_better: bool = False,
) -> float:
    """Min-Max Normalization with Directional Inversion: O(1)."""
    if raw_val is None or not math.isfinite(float(raw_val)):
        return 0.0
    if max_val == min_val:
        return 0.5
    norm = (float(raw_val) - float(min_val)) / (float(max_val) - float(min_val))
    norm = max(0.0, min(1.0, norm))
    if lower_is_better:
        norm = 1.0 - norm
    return round(norm, 6)


def tokenize_match(place: dict, keyword: str) -> bool:
    """Multi-word AND-token search across name, city, state, category, and description."""
    raw = str(keyword or "").strip().lower()
    if not raw:
        return True
    tokens = [t for t in raw.split() if t]
    searchable = " ".join(
        [
            str(place.get("place_name") or ""),
            str(place.get("city") or ""),
            str(place.get("state") or ""),
            str(place.get("category_name") or ""),
            str(place.get("description") or ""),
        ]
    ).lower()
    return all(tok in searchable for tok in tokens)


def compute_composite_score(
    place: dict,
    preferred_category_id: int = 0,
    weights: dict | None = None,
    max_budget: float = -1.0,
) -> dict:
    """
    Weighted Linear Vector Dot-Product (0..1) scaled to 1..5:
      rawComposite = sum(norm_i * weight_i)
      finalScore   = 1 + rawComposite * 4
    """
    w = validate_weights(weights)
    rating = float(place.get("rating") or 0.0)
    popularity = float(place.get("popularity") or 0.0)
    distance = place.get("distance_km")
    distance_val = float(distance) if distance is not None else MAX_REFERENCE_DISTANCE
    fee = float(place.get("entry_fee") or 0.0)

    norm_rating = normalize_value(rating, 0.0, MAX_RATING, lower_is_better=False)
    norm_popularity = normalize_value(popularity, 0.0, MAX_POPULARITY, lower_is_better=False)
    pref_match = 1.0 if (int(preferred_category_id or 0) > 0 and int(preferred_category_id) == int(place.get("category_id") or 0)) else 0.0
    norm_proximity = normalize_value(distance_val, 0.0, MAX_REFERENCE_DISTANCE, lower_is_better=True)

    if max_budget == 0:
        norm_cost = 1.0 if fee == 0 else 0.0
    elif max_budget > 0:
        norm_cost = normalize_value(fee, 0.0, float(max_budget), lower_is_better=True)
    else:
        norm_cost = normalize_value(fee, 0.0, MAX_REFERENCE_FEE, lower_is_better=True)

    raw_composite = (
        w["wRating"] * norm_rating
        + w["wPopularity"] * norm_popularity
        + w["wPreference"] * pref_match
        + w["wDistance"] * norm_proximity
        + w["wCost"] * norm_cost
    )
    clamped_01 = max(0.0, min(1.0, raw_composite))
    final_1_to_5 = round(max(1.0, min(5.0, 1.0 + clamped_01 * 4.0)), 4)

    return {
        "composite_score": final_1_to_5,
        "raw_composite_01": round(clamped_01, 6),
        "breakdown": {
            "norm_rating": norm_rating,
            "norm_popularity": norm_popularity,
            "preference_match": pref_match,
            "norm_proximity": norm_proximity,
            "norm_cost": norm_cost,
        },
    }


def _compare_tuple(item: dict) -> tuple:
    """
    3-Tier Deterministic Tie-Breaking Key (for ascending Python sort):
      Tier 1: Rounded Composite Score Descending (-score)
      Tier 2: Rating & Popularity & Epoch Descending
      Tier 3: Place ID / Name Ascending
    """
    score_rounded = round(float(item.get("composite_score", 1.0)) * 10000)
    rating = float(item.get("rating") or 0.0)
    popularity = int(item.get("popularity") or 0)
    ts = float(item.get("created_at_epoch") or 0.0)
    name = str(item.get("place_name") or "").lower()
    pid = int(item.get("place_id") or 0)
    return (-score_rounded, -rating, -popularity, -ts, name, pid)


def is_higher_rank(a: dict, b: dict) -> bool:
    return _compare_tuple(a) < _compare_tuple(b)


class CustomMaxHeap:
    """Hand-built Binary Max-Heap: O(N) Floyd build + O(K log N) top-K extraction."""

    def __init__(self):
        self.heap: list[dict] = []

    def build_heap(self, items: list[dict]) -> None:
        self.heap = list(items)
        for i in range(len(self.heap) // 2 - 1, -1, -1):
            self._heapify_down(i)

    def _heapify_down(self, idx: int) -> None:
        n = len(self.heap)
        while True:
            best = idx
            left = 2 * idx + 1
            right = 2 * idx + 2
            if left < n and is_higher_rank(self.heap[left], self.heap[best]):
                best = left
            if right < n and is_higher_rank(self.heap[right], self.heap[best]):
                best = right
            if best == idx:
                break
            self.heap[idx], self.heap[best] = self.heap[best], self.heap[idx]
            idx = best

    def extract_max(self) -> dict | None:
        if not self.heap:
            return None
        top = self.heap[0]
        last = self.heap.pop()
        if self.heap:
            self.heap[0] = last
            self._heapify_down(0)
        return top

    def get_top_k(self, k: int) -> list[dict]:
        count = min(max(0, int(k)), len(self.heap))
        return [self.extract_max() for _ in range(count)]


def insert_sponsored_placements(
    organic_items: list[dict],
    sponsored_items: list[dict],
    slots_per_group: int = 5,
) -> list[dict]:
    """
    1:5 Capped Anti-Bias Interleaving:
    Injects sponsored items strictly at positions 1, 6, 11, 16... ((pos - 1) % 5 == 0)
    up to a 20% cap while filtering expired placements.
    """
    if not sponsored_items:
        return [dict(item, is_sponsored=False, rank=idx + 1) for idx, item in enumerate(organic_items)]

    now = datetime.now(timezone.utc)
    valid_sponsors = []
    for s in sponsored_items:
        end_dt = s.get("sponsored_until")
        if end_dt is None or (isinstance(end_dt, datetime) and end_dt >= now):
            valid_sponsors.append(s)

    max_allowed = max(1, len(organic_items) // slots_per_group) if organic_items else len(valid_sponsors)
    sponsors_to_inject = valid_sponsors[:max_allowed]

    combined = []
    org_idx = 0
    spon_idx = 0
    pos = 1

    while org_idx < len(organic_items) or spon_idx < len(sponsors_to_inject):
        if (pos - 1) % slots_per_group == 0 and spon_idx < len(sponsors_to_inject):
            combined.append(dict(sponsors_to_inject[spon_idx], is_sponsored=True, rank=pos))
            spon_idx += 1
        elif org_idx < len(organic_items):
            combined.append(dict(organic_items[org_idx], is_sponsored=False, rank=pos))
            org_idx += 1
        else:
            break
        pos += 1
    return combined


def rank_search_results(
    places: list[dict],
    keyword: str = "",
    category_id: int = 0,
    preferred_category_id: int = 0,
    city: str = "",
    max_budget: float = -1.0,
    max_distance: float = -1.0,
    min_rating: float = 0.0,
    top_k: int = 34,
    sort_by: str = "score",
    weights: dict | None = None,
) -> dict:
    w = validate_weights(weights)
    allowed_sorts = {"score", "rating", "distance", "fee", "popularity"}
    if sort_by not in allowed_sorts:
        raise ValueError("RULE VIOLATION: sort_by must be score, rating, distance, fee, or popularity.")

    candidates = []
    city_norm = str(city or "").strip().lower()
    for p in places:
        if str(p.get("status") or "ACTIVE").upper() != "ACTIVE":
            continue
        if city_norm and str(p.get("city") or "").strip().lower() != city_norm:
            continue
        if int(category_id or 0) > 0 and int(p.get("category_id") or 0) != int(category_id):
            continue
        if max_budget >= 0 and float(p.get("entry_fee") or 0.0) > max_budget:
            continue
        if max_distance >= 0 and (p.get("distance_km") is None or float(p.get("distance_km")) > max_distance):
            continue
        if float(p.get("rating") or 0.0) < min_rating:
            continue
        if not tokenize_match(p, keyword):
            continue

        scored = compute_composite_score(p, preferred_category_id or category_id, w, max_budget)
        candidates.append({**p, **scored})

    start = time.perf_counter()
    if sort_by == "score":
        heap = CustomMaxHeap()
        heap.build_heap(candidates)
        results = heap.get_top_k(top_k)
    else:
        key_fns = {
            "rating": lambda x: (-float(x.get("rating") or 0.0), _compare_tuple(x)),
            "distance": lambda x: (float(x.get("distance_km") if x.get("distance_km") is not None else 1e9), _compare_tuple(x)),
            "fee": lambda x: (float(x.get("entry_fee") or 0.0), _compare_tuple(x)),
            "popularity": lambda x: (-int(x.get("popularity") or 0), _compare_tuple(x)),
        }
        results = sorted(candidates, key=key_fns[sort_by])[:top_k]

    elapsed_ms = (time.perf_counter() - start) * 1000.0
    return {
        "weights": w,
        "candidates": candidates,
        "results": results,
        "elapsed_ms": round(elapsed_ms, 3),
        "top_k": top_k,
        "sort_by": sort_by,
    }
