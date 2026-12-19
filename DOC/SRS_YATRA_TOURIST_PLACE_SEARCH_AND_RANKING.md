# IEEE 830 Software Requirements Specification — YATRA Tourist Place Search and Ranking System

**Document ID:** `SRS-YATRA-T2-001`  
**Theme:** Theme 2 — Search and Ranking System  
**Institution:** Academic Institution — Department of Computer Applications  

---

## 1. Introduction
### 1.1 Purpose
YATRA is a decoupled two-service Tourist Place Search and Ranking System built with Flask, SQLAlchemy, and SQLite. It ranks Karnataka tourist destinations using a deterministic mathematical scoring engine rather than opaque SQL `LIKE` ordering.

### 1.2 Scope
- **Service 1 (`yatra-web-portal`, Port `8000`):** Public storefront, `/kiosk` terminal, traveler authentication/favorites, visitor passes, and `/admin` console with local SQLite offline failover.
- **Service 2 (`yatra-core-engine`, Port `5000`):** Authoritative 3NF SQLite database, min-max normalization, weighted vector scoring (`1–5` scale), binary max-heap top-$K$ selection, 1:5 anti-bias interleaving, and immutable audit log.

---

## 2. Functional Requirements (`FR-01` to `FR-18`)
| ID | Requirement | Target Service | Acceptance Criteria |
|---|---|---|---|
| `FR-01` | Multi-word AND-token search across name, city, state, category, description | Core Engine | `tokenize_match()` returns true iff every token matches |
| `FR-02` | Min-max normalization with directional inversion for distance & fee | Core Engine | `normalize_value()` clamps output to `[0.0, 1.0]` |
| `FR-03` | Weighted linear dot-product score scaled `1.0–5.0` | Core Engine | `compute_composite_score()` returns `1 + raw * 4` |
| `FR-04` | Weight invariant validation (`>= 0`, sum `= 1.000 ± 0.005`) | Core Engine | Invalid weights rejected with HTTP `400` |
| `FR-05` | Hand-built `CustomMaxHeap` top-$K$ extraction | Core Engine | Matches full sort top-$K$ 100% in `/api/v1/benchmark` |
| `FR-06` | 3-tier deterministic tie-breaking | Core Engine | Ties break by score desc → rating/popularity/epoch desc → name/id asc |
| `FR-07` | 1:5 capped anti-bias sponsored interleaving | Core Engine | Sponsored items appear only at positions `1, 6, 11...` (max 20%) |
| `FR-08` | Category, city, max budget, max distance, min rating filters | Core Engine | Only `ACTIVE` destinations matching all filters enter candidate pool |
| `FR-09` | Resilient `EngineClient` with 2.5s timeout & SQLite offline failover | Web Portal | Port `8000` returns HTTP `200` (zero `500` errors) when Port `5000` is stopped |
| `FR-10` | Clean public storefront without raw composite scores or engine telemetry | Web Portal | `_public_sanitize()` strips `composite_score` & `breakdown` on `/` |
| `FR-11` | Public `/kiosk` quick finder terminal & `/place/<id>` SVG pass | Web Portal | Generates printable destination pass with deterministic SVG code |
| `FR-12` | Traveler registration (`scrypt` salted hash) & login | Both | Rejects weak passwords & duplicate emails (`409`) |
| `FR-13` | Authenticated traveler favorites & saved preferences | Both | Persisted in `user_favorites` & `user_accounts` |
| `FR-14` | Team admin login (`Vivek`, `Gouri`, `Shrilakshmi`) | Both | Password verified via `scrypt` + `hmac.compare_digest` |
| `FR-15` | Brute-force rate limiting (`5` failures → 5-min `429` lockout) | Core Engine | Returns `429` after 5 consecutive failures |
| `FR-16` | Admin password strength + HIBP k-anonymity check + session rotation | Core Engine | Only 5-char SHA-1 prefix sent; old tokens invalidated on change |
| `FR-17` | Immutable append-only `AuditLog` | Core Engine | `before_update` & `before_delete` raise `PermissionError` |
| `FR-18` | Admin CSV & JSON dataset export | Both | Exports full destination catalogue without secrets |

---

## 3. Non-Functional Requirements
- **NFR-01 Availability:** Zero HTTP 500 errors on Port `8000` during Port `5000` outage.
- **NFR-02 Security:** No plaintext passwords; `PRAGMA foreign_keys = ON`; timezone-aware `UTCDateTime`.
- **NFR-03 Performance:** Heap build $O(N)$ + top-$K$ extraction $O(K \log N)$.

---

## 4. Requirements Traceability Matrix (RTM)
| FR ID | Schema Table | Module / Function | Test Coverage |
|---|---|---|---|
| `FR-01`..`FR-08` | `tourist_places`, `ranking_config` | `yatra-core-engine/app/ranking/engine.py` | `test_ranking_engine.py` |
| `FR-09`..`FR-11` | `cached_places`, `cached_categories` | `yatra-web-portal/app/engine_client.py`, `routes.py` | `test_portal_failover.py` |
| `FR-12`..`FR-16` | `user_accounts`, `admin_accounts` | `yatra-core-engine/app/security.py`, `routes.py` | `test_api_and_security.py` |
| `FR-17`..`FR-18` | `audit_log` | `yatra-core-engine/app/models.py` | `test_models_and_audit.py` |
