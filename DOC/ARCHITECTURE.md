# YATRA — System Architecture Specification

## 1. Two-Tier Decoupled Microservice Topology
```
[Browser / Public Kiosk] ──HTTP──▶ yatra-web-portal (:8000) ──HTTP REST (/api/v1/*)──▶ yatra-core-engine (:5000)
                                          │                                                    │
                                          ▼                                                    ▼
                                  portal_cache.db (SQLite)                            core_engine.db (SQLite 3NF)
```
- **Strict Service Isolation:** `yatra-web-portal` never opens `core_engine.db`. All live reads/writes cross HTTP REST `/api/v1/*`.
- **Circuit Breaker Failover:** `EngineClient` enforces a `2.5s` timeout (`1.0s` health check) and automatically queries `portal_cache.db` if Port `5000` is unreachable.

---

## 2. Data Flow Diagrams
### DFD Level 0
`Traveler / Admin` → `YATRA Portal (:8000)` → `Core Ranking Engine (:5000)` → `3NF SQLite Store` → `Ranked Destinations / Audit Trail`

### DFD Level 1 (Search & Rank Pipeline)
1. Portal receives `GET /?q=...&category_id=...`
2. `EngineClient.search_places()` sends `POST /api/v1/rank`
3. Core Engine filters `ACTIVE` places, evaluates `tokenize_match()`, normalizes attributes, computes $1 + 4 \cdot \sum w_i n_i$, builds `CustomMaxHeap`, extracts top-$K$, logs `SearchInteractionLog`, and returns JSON.
4. Portal `_public_sanitize()` strips internal composite scores/breakdowns and renders clean Jinja2 cards.

---

## 3. Entity Relationship Diagram (Mermaid)
```mermaid
erDiagram
    CATEGORIES ||--o{ TOURIST_PLACES : classifies
    USER_ACCOUNTS ||--o{ USER_FAVORITES : saves
    TOURIST_PLACES ||--o{ USER_FAVORITES : referenced_by
    RANKING_CONFIG {
        int config_id PK
        float w_rating
        float w_popularity
        float w_preference
        float w_distance
        float w_cost
    }
    AUDIT_LOG {
        int audit_id PK
        datetime timestamp
        string actor
        string action_type
        string verdict
    }
```

---

## 4. Mathematical Ranking Formulation
$$\text{norm}(x, \min, \max) = \text{clamp}_{[0,1]}\!\left(\frac{x - \min}{\max - \min}\right)$$
$$\text{rawComposite} = w_R \cdot \text{norm}_R + w_P \cdot \text{norm}_P + w_{\text{Pref}} \cdot \text{match}_{\text{Pref}} + w_D \cdot (1 - \text{norm}_D) + w_C \cdot (1 - \text{norm}_C)$$
$$\text{finalScore}_{[1..5]} = 1.0 + 4.0 \times \text{clamp}_{[0,1]}(\text{rawComposite})$$
- **Default Weights:** $w_R=0.40, w_P=0.30, w_{\text{Pref}}=0.20, w_D=0.10, w_C=0.00$.
- **Complexity:** Floyd's `build_heap` in $O(N)$ + $K$ `extract_max` calls in $O(K \log N)$.
