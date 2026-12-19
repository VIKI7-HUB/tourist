# 5-Subject Curriculum Mapping & Viva Defense Guide

**Institution:** Academic Institution — Department of Computer Applications  
**Project:** YATRA — Tourist Place Search and Ranking System (Theme 2)

## 1. 5-Subject to 4-Engine Mapping
| Subject | Engine | Developer | Concrete Evidence in Codebase |
|---|---|---|---|
| **DBMS** | Engine 1: Data & Integrity | Dev 1 | `yatra-core-engine/app/models.py` (3NF tables, `PRAGMA foreign_keys=ON`, `CheckConstraint`, `UniqueConstraint`, `UTCDateTime`, immutable `AuditLog`) |
| **DSA / DSP** | Engine 2: Logic & Rule | Dev 2 | `yatra-core-engine/app/ranking/engine.py` (`normalize_value`, `compute_composite_score`, `CustomMaxHeap` $O(N + K\log N)$, 3-tier tie-breaker, 1:5 interleaver) |
| **Web Technologies (WT)** | Engine 3: Interface & Access | Dev 3 | `yatra-core-engine/app/api/routes.py` (REST v1), `yatra-web-portal/app/engine_client.py` (circuit breaker), Jinja2 templates, dark-theme `style.css` |
| **Software Engineering (SE)** | Engine 4: Testing & Validation | Dev 4 | `tests/` (120+ pytest cases), `DOC/SRS_*.md`, `DOC/fixes.md`, `start_all.*`, `stop_all.*`, `test_all.*` |
| **OOP (Cross-Cutting)** | All Engines | All | `EngineClient` SDK class, `CustomMaxHeap` class, SQLAlchemy ORM model classes (`TouristPlace`, `AuditLog`, `UserAccount`) |

---

## 2. Gate 0–4 Readiness & Viva Defense Scripts (4 Questioning Levels)
1. **Basic ("What did you build and why?"):**  
   *"YATRA is a decoupled two-service Karnataka tourist search and ranking system. Service 1 (Port 8000) serves travelers and kiosks cleanly, while Service 2 (Port 5000) computes deterministic 1–5 rankings over a 3NF SQLite database."*
2. **Apply ("Show the concept in your codebase:"):**  
   *"In `yatra-core-engine/app/ranking/engine.py`, `compute_composite_score()` normalizes rating, popularity, category preference, distance, and fee, then `CustomMaxHeap` extracts top-$K$ results in $O(N + K \log N)$ time."*
3. **Analyze ("Identify a boundary or edge-case weakness:"):**  
   *"If `max_val == min_val` in min-max normalization, division by zero would occur; `normalize_value()` guards this by returning `0.5`, and `AuditLog` event listeners block `UPDATE`/`DELETE` with `PermissionError`."*
4. **Decision ("Defend your architectural choice:"):**  
   *"We separated Port 5000 and Port 8000 over REST with a local `portal_cache.db` and `EngineClient` 2.5s circuit breaker instead of a monolith so that even if the Core Engine crashes, end users never see an HTTP 500 error."*
