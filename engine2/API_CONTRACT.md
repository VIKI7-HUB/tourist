# Engine 2 ↔ Engine 3 API contract

The running integration service is the root Node.js `server.js`. It listens on port `5000`; Engine 3 should use `http://localhost:5000`.

## Routes

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/health` | Engine status, MySQL connection status, catalogue count |
| GET | `/api/categories` | `{ "categories": [{"category_id": 1, "category_name": "Beach"}] }` |
| GET | `/api/places?active=true` | `{ "count": 34, "places": [...] }` |
| GET | `/api/places/autocomplete?q=ham` | `{ "suggestions": [...] }` |
| POST | `/api/rank` | `{ "metadata": {...}, "results": [...] }` |
| GET | `/api/audit-logs?limit=100` | `{ "count": n, "audit_logs": [...] }` |

## Ranking request

```json
{
  "keyword": "falls",
  "category_id": 3,
  "max_budget": 100,
  "max_distance": -1,
  "min_rating": 4,
  "top_k": 500,
  "sort_by": "score"
}
```

Engine 2 uses the active Engine 1 `ranking_config` row when `weights` is omitted. Optional request overrides use `wRating`, `wPopularity`, `wPreference`, `wDistance`, and `wCost`; all must be finite, non-negative, and sum to 1 within 0.005. The default database profile is rating `0.40`, popularity `0.30`, preference `0.20`, distance `0.10`, cost `0.00`. `-1` means no budget/distance limit. `category_id` affects score and does not filter other categories. `top_k` is 1–500. Sort values: `score`, `rating`, `distance`, `fee`, `popularity`.

Each ranked place includes the Engine 1 catalogue fields plus `composite_score` and a score `breakdown` with rating, popularity, preference, proximity, and affordability components. The response score is clamped to `[0,1]`. With `sort_by: "score"`, the custom max-heap performs Floyd O(N) construction and O(K log N) extraction.

**Data source:** MySQL tables `tourist_places`, `categories1`, and `tourist_places_audit_log` from Engine 1. Credentials are local `.env` values. No sample-data fallback is used.

The active four-factor profile matches Engine 3's current ranking contract. The optional five-factor profile includes cost and is displayed in each score breakdown when activated in Engine 1.
