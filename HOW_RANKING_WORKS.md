# How YATRA Ranking Works (Viva Guide — v2)

## 1. End-to-End Request Flow

```text
User Query & Filters (Engine 3 :8000)
        │
        ▼
POST /api/rank (Engine 2 :5000)
        │
        ├── 1. Hard Filters (ACTIVE only, max_budget, max_distance, min_rating, keyword)
        ├── 2. BM25 Text Relevance (field boosts: name ×3, city ×2, category/tags ×2, desc ×1)
        ├── 3. 8-Factor Scoring (each factor normalised to [0, 1], NaN-safe)
        ├── 4. Weight Redistribution (inactive factors redistributed proportionally so sum = 1.00)
        ├── 5. Composite Conversion: finalScore = 1 + (composite * 4), clamped to [1, 5]
        ├── 6. CustomMaxHeap Top-K Selection (deterministic tie-break)
        ├── 7. MMR Diversity Re-ranking (λ = 0.80, category + tag overlap)
        ▼
JSON Response with composite_score, breakdown, whyRecommended
        │
        ▼
Cards render score (/5) + expandable "Why this?" explanation
```

## 2. The 8 Default Weights (Sum = 1.00)

| Factor | Weight | Formula / Normalisation |
| :--- | :---: | :--- |
| Text Relevance (BM25) | `0.20` | BM25 with boosts (name ×3, city ×2, category/tags ×2, desc ×1) ÷ max in result set |
| Bayesian Rating | `0.25` | `((v/(v+m))·R + (m/(v+m))·C) / 5` (`m = 50`, `C` = mean rating) |
| Log Popularity | `0.15` | `log(1 + pop) / log(1 + maxPop)` |
| Category Match | `0.15` | `1` if matches preferred category, else `0` |
| Distance Decay | `0.10` | `exp(-d / τ)` (`τ = 150 km`, Hubballi default or custom Haversine origin) |
| Budget Fit | `0.05` | `1` if `fee ≤ budget`, else `exp(-(fee - budget) / budget)` (or `1 - fee/maxFee`) |
| Personalisation | `0.05` | Favorites category/tag share + capped click signal (**opt-in only**, `0` for new users) |
| Season Match | `0.05` | `1.0` in best season, `0.7` year-round, `0.1` off-season |

When a factor is inactive (no search query, no opt-in personalisation, or no season chosen), its weight is **redistributed proportionally** across the active factors so the effective weights still sum to `1.000`.

## 3. Worked Numerical Example (Beach Place)

**Input:** Beach destination, `rating = 4.5`, `review_count = 1500`, `popularity = 8000 / 10000`, `category match = 1`, `distance = 160 km`, `entry_fee = 0`, no search query, no personalisation, no season.

### Legacy 5-Factor Formula (`0.40, 0.30, 0.20, 0.10, 0.00`)
- Rating: `0.40 × (4.5 / 5) = 0.3600`
- Popularity: `0.30 × (8000 / 10000) = 0.2400`
- Category Match: `0.20 × 1.0 = 0.2000`
- Distance: `0.10 × (1 - 160 / 500) = 0.0680`
- Cost: `0.00 × 1.0 = 0.0000`
- **Composite:** `0.8680`
- **Final Score (1–5):** `1 + (0.8680 × 4) = 4.4720 / 5`

### New v2 8-Factor Formula (measured via `npm test`)
- Inactive weights (`wRelevance = 0.20`, `wPersonalisation = 0.05`, `wSeason = 0.05` → sum `0.30`) are redistributed proportionally across the remaining 5 active factors (total `0.70`), keeping the effective sum at `1.000`.
- Bayesian Rating (`v=1500, m=50, C=4.55`) ≈ `4.5016 / 5` (`0.9003`)
- Log Popularity: `log(8001) / log(10001) = 0.9758`
- Distance Decay: `exp(-160 / 150) = 0.3442`
- **Composite:** `0.8655`
- **Final Score (1–5):** `1 + (0.8655 × 4) = 4.4621 / 5`
- **Explainability:** `"High Bayesian rating (4.50), matches your Beach preference, popular destination"`

## 4. Tie-Breaking & Diversity (MMR)
- **Deterministic tie-break order:** `score (rounded 4dp)` → `bayesian_rating` → `popularity` → `place_name` → `place_id`.
- **MMR formula:** `MMR = λ · score - (1 - λ) · maxSimilarityToSelected` (`λ = 0.80`). Similarity combines category match (`0.5`) and tag Jaccard overlap (`0.5`).
- **Heap note:** At 34 destinations, standard sorting is equally fast. `CustomMaxHeap` is retained to maintain `O(N + K log N)` scalability for larger datasets.

## 5. Evaluation (`npm run eval`)
Computes `Precision@K`, `NDCG@K`, and `CTR` (from `ranking_events` / `events_store.json`) and compares Legacy vs v2 weights:
```text
Legacy (5-factor)                | P@5: 0.680 | NDCG@5: 0.966
v2 (8-factor + BM25 + MMR)       | P@5: 0.680 | NDCG@5: 0.966
```
