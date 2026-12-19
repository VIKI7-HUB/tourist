# Theme 2 — Tourist Place Search and Ranking System

This folder implements **Engine 2: Logic & Rule**. The Node.js API is the integration path used by Engine 3. It loads the active tourist catalogue and categories from Engine 1's MySQL database, applies request filters, calculates scores, and uses a hand-built binary max-heap for score-based Top-K retrieval.

## Files in this folder

- `server.js`, `backend_db_connection.js`, `engine2_core.js` — active Node API, MySQL adapter, and scoring/heap implementation.
- `package.json`, `package-lock.json`, `.env.example` — Node setup and local database configuration template.
- `test_engine2.js`, `API_CONTRACT.md`, `WORK_LOG.md` — automated checks, integration agreement, and development log.
- `engine_2_logic_and_rules/`, `engine2_backend.py`, `main.py` — teammate's Python prototype and its tests/docs.
- `engine2_ranking.cpp`, `ranking_engine.cpp`, `sample_places.csv` — standalone C++ demonstrations and sample data.
- `GATE_*_ENGINE2.md`, `documentation/`, `diagrams/` — Engine 2 evidence, algorithm notes, and workflow diagrams.

The Node service above is the only implementation wired to Engine 3. The Python and C++ implementations are retained as supporting/previous drafts; their scoring rules are not identical to the current Node API and should not be described as interchangeable implementations.

## Requirements

- Node.js 18 or newer
- MySQL running with the current Engine 1 Theme 2 schema and seeded catalogue

Use the current Engine 1 setup instructions and its master SQL file to create the database. Do not run an older copy of `database_queries.sql` from this Engine 2 repository over a working database: that file is a legacy copy and starts by dropping `tourist_db1`.

## Configure and run

```powershell
Copy-Item .env.example .env
```

Set the MySQL values in `.env` (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`). Keep `.env` local; it is ignored by Git. Then run:

```powershell
npm install
npm run check
npm test
npm start
```

The API listens on `http://localhost:5000`. If MySQL is not ready or the Engine 1 schema is missing, the process still starts so its status can be inspected, but database-backed endpoints return HTTP 503. It does not silently switch to sample data.

## Engine 3 API

- `GET /api/health` — service and database status
- `GET /api/categories` — active categories
- `GET /api/places?active=true` — active catalogue used by the frontend
- `GET /api/places?active=true&q=hampi` — simple name/city/category search
- `GET /api/places/autocomplete?q=ham` — up to eight suggestions
- `POST /api/rank` — filtering, scoring, and ranked results
- `GET /api/audit-logs?limit=100` — Engine 1 audit history
- `GET /api/benchmark?n=2000&k=10` — repeatable heap/full-sort comparison

Example rank request:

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

`category_id` is a ranking preference, not an exclusion filter. `-1` means no budget or distance limit. Scores are in `[0,1]`. Score ranking uses the custom heap and stable tie-breaking by rating, popularity, and place name. Supported sort values are `score`, `rating`, `distance`, `fee`, and `popularity`.

## Scoring and known contract boundary

The active Engine 1 `DEFAULT_4_FACTOR` profile matches the four-factor score used by Engine 3:

```text
score = 0.40 × normalized_rating
      + 0.30 × normalized_popularity
      + 0.20 × preferred_category_match
      + 0.10 × normalized_proximity
```

Engine 2 loads the active profile from Engine 1's `ranking_config` table. Normalization uses rating / 5, popularity / 100, and `max(0, 1 - distance_km / 500)`. The default profile assigns zero weight to cost. The optional five-factor profile also includes affordability: within a budget it is `1 - fee / budget`; without a budget, it is `1 - min(fee, 500) / 500`. Request weights can override the database profile when all five weights are finite/non-negative and sum to 1 within 0.005.

The Engine 1 master SQL seeds the default profile to match Engine 3 and keeps the extended cost-aware profile available. Health reports and rank metadata show the profile used for each request.

## Boundaries

- Catalogue changes belong to Engine 1. This API is read-only; old unauthenticated in-memory create/update routes were removed.
- The Python drafts describe other models and a different `/api/search` contract. They are not the Node API Engine 3 calls; the Node service is the canonical integration implementation.
- The C++ program is a standalone algorithm demonstration, not loaded by the running Node server.
- Runtime benchmark results vary with hardware and load. Complexity analysis, not one timing result, is the guarantee.

## Troubleshooting

- **HTTP 503 / MySQL unavailable:** Start MySQL, use Engine 1's current SQL schema, and verify `.env` values.
- **Unknown table/column:** Check that Engine 1's current Theme 2 SQL—not an older snapshot—was installed.
- **CORS/network error in Engine 3:** Start this API on port 5000 and confirm Engine 3's API base URL is `http://localhost:5000`.
