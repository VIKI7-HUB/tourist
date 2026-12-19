# Engine 2 Algorithm Documentation

**Project:** Theme 2 — Tourist Place Search and Ranking System  
**Engine:** Logic & Rule  
**Canonical implementation:** `engine2/server.js` + `engine2/engine2_core.js`

## 1. Inputs and rule checks

Engine 2 reads active places and the active scoring profile from Engine 1's MySQL database. A ranking request can include a keyword, preferred category ID, maximum entry fee, maximum distance, minimum rating, Top-K count, and sort mode. The API validates numeric fields, sort mode, weight bounds, and the sum of weights before it ranks any place. A `-1` budget or distance means “no limit.” The preferred category affects a score; it does not exclude other categories.

## 2. Normalized factors

Every score factor is bounded to `[0,1]`:

- `NormRating = rating / 5`
- `NormPopularity = popularity / 100`
- `PreferenceMatch = 1` when a positive preferred category matches, otherwise `0`
- `NormProximity = max(0, 1 - distance_km / 500)`
- `NormCost = 1 - fee / max_budget` when a nonzero budget is supplied; for a zero budget it is `1` for free places and `0` otherwise; without a budget, `NormCost = 1 - min(fee, 500) / 500`

The cost factor remains calculated for transparency. The default profile gives cost weight zero; the extended profile can assign it a positive weight.

## 3. Composite score and weight invariant

```text
Score = wRating × NormRating
      + wPopularity × NormPopularity
      + wPreference × PreferenceMatch
      + wDistance × NormProximity
      + wCost × NormCost
```

The active default profile seeded by `database_queries.sql` is:

| Factor | Weight |
| --- | ---: |
| Rating | 0.40 |
| Popularity | 0.30 |
| Preferred category | 0.20 |
| Proximity | 0.10 |
| Cost | 0.00 |

The five weights must be non-negative and sum to `1.000` within `0.005`. Because every normalized factor is in `[0,1]` and the weights form a convex combination, the score is also in `[0,1]`. Engine 2 reads the active profile from Engine 1; an optional request-level weight object can override it after the same invariant checks.

## 4. Custom binary max-heap

For score ranking, Engine 2 builds a max-heap from the filtered candidate array using Floyd's bottom-up heap construction. The largest item is at the root. Each extraction replaces the root with the last array element and restores the heap by sifting down. It repeats this only K times to return the Top-K records. Ties are deterministic: rounded score, visitor rating, popularity, then place name.

| Operation | Time | Reason |
| --- | --- | --- |
| Build heap | `O(N)` | Bottom-up Floyd construction |
| Extract maximum | `O(log N)` | Height of a binary heap |
| Return Top-K | `O(N + K log N)` | One build plus K extractions |
| Full array sort | `O(N log N)` | Sorts all candidates, including those outside Top-K |

The heap is useful when only a small K is needed from a larger candidate pool. The benchmark route checks that the heap and full sort produce the same Top-K IDs; measured runtime varies by machine, so complexity is the algorithmic guarantee.

## 5. API and test coverage

Engine 3 calls `GET /api/health`, `GET /api/categories`, `GET /api/places`, `GET /api/places/autocomplete`, and `POST /api/rank`. Engine 4's workbook records positive, negative, and edge cases. `engine2/test_engine2.js` runs automated heap, formula, validation, filter, and HTTP-contract tests with a mock database. Real database integration must also be run with the team's MySQL instance.

## 6. Implementation boundary

The root Node service is the integrated Engine 2 implementation. The retained Python and C++ files are supporting/standalone drafts; their formulas or endpoint shapes are not all identical and are not loaded by Engine 3. Do not describe them as interchangeable with the canonical Node service.
