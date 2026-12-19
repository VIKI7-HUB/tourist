# CHANGELOG — YATRA Ranking Engine v2

## [2.0.0] — 2026-12-19

### Added
- **Modular Ranking Package (`engine2/ranking/`):**
  - `weights.js`: 8-factor weights config (`wRelevance`, `wRating`, `wPopularity`, `wPreference`, `wDistance`, `wCost`, `wPersonalisation`, `wSeason`), strict sum=1.00 validation, legacy 5-factor compatibility, and proportional redistribution for inactive factors.
  - `factors.js`: Pure, unit-testable scoring functions for Bayesian rating, log-scaled popularity, BM25 text relevance (with field boosts: name ×3, city ×2, category/tags ×2, description ×1), budget fit, Haversine + smooth exponential distance decay (`exp(-d/tau)`), category match, season match, opt-in personalisation, and `buildWhyRecommended()`.
  - `mmr.js`: Deterministic Maximal Marginal Relevance (MMR) diversity re-ranking (`λ = 0.8`) with stable tie-breaking (`score → bayesian_rating → popularity → place_name → place_id`).
  - `cache.js`: In-memory cache for weights and active-set normalisation maxima, invalidated automatically on place or weight changes.
  - `events.js`: Interaction event logger (`impression`, `click`, `favorite`) writing to `engine2/events_store.json` and optionally MySQL `ranking_events`.
- **Enriched Data & Migration:**
  - Added `review_count`, `lat`, `lng`, `tags`, `best_season`, and `visit_duration_hours` to all 34 destinations in `engine2/places_seed.json` and `engine1/places_dataset.json`.
  - Added idempotent MySQL migration script `engine1/migrate_ranking_v2.sql`.
- **API & Admin:**
  - Added `POST /api/events` for interaction logging.
  - Added `POST /api/admin/weights/reset` to restore default v2 weights.
  - Updated `POST /api/rank` to accept optional `origin`, `season_month`, `personalise`, `apply_mmr`, `mmr_lambda`, `distance_tau_km`, and `bayes_m`.
  - Updated Admin Dashboard (`/admin/dashboard`) to edit all 8 weights live with a real-time sum check and **Reset to Default** button, plus new metadata inputs in the Add Destination form.
- **Explainability UI:**
  - Added an expandable **"Why this?"** section on every result card in `engine3/app.js` showing `whyRecommended` and the per-factor breakdown.
- **Evaluation & Tests:**
  - Added `engine2/eval.js` (`npm run eval`) computing `Precision@K`, `NDCG@K`, and `CTR`, comparing Legacy vs v2 weights.
  - Added `engine2/test_ranking_v2.js` with 11 unit/integration tests including the worked Beach example.
  - Added `HOW_RANKING_WORKS.md` for viva preparation.

### Preserved
- Final score scale remains **1–5** (`1 + composite * 4`).
- REST API remains backwards-compatible (existing fields retained; new fields added).
- `CustomMaxHeap` retained for scalability (with note explaining sorting is also fine at 34 items).
- New users start completely empty with zero default favorites, preferences, or personalisation.
