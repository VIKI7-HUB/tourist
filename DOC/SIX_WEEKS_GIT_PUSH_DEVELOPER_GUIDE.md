# 6-Week Progressive Git Push & Developer Milestone Guide

## Team & Engine Ownership
- **Dev 1 (DBMS / Engine 1):** `app/models.py`, `seed.py`, `weeks/*/dev1_dbms/`
- **Dev 2 (DSA / Engine 2):** `app/ranking/engine.py`, `weeks/*/dev2_dsa/`
- **Dev 3 (WT / Engine 3):** `app/api/routes.py`, `app/engine_client.py`, `app/portal/`, `templates/`, `static/`, `weeks/*/dev3_wt/`
- **Dev 4 (SE & SDLC / Engine 4):** `tests/`, `DOC/`, `fixes.md`, `start_all.*`, `stop_all.*`, `test_all.*`, `weeks/*/dev4_se/`

## Weekly Commit Schedule
| Week | Gate | Dev 1 Commit | Dev 2 Commit | Dev 3 Commit | Dev 4 Commit |
|---|---|---|---|---|---|
| **Week 1** | Gate 0–1 | `[Dev-1] P1: 3NF SQLAlchemy models & UTCDateTime` | `[Dev-2] P1: Ranking math & signatures` | `[Dev-3] P1: Flask factories & dark CSS tokens` | `[Dev-4] P1: Pytest harness & SRS Sections 1-2` |
| **Week 2** | Gate 1 | `[Dev-1] P2: User/Admin models & scrypt hash` | `[Dev-2] P2: Min-max normalizer & clamping` | `[Dev-3] P2: Auth routes & EngineClient SDK` | `[Dev-4] P2: Boundary unit tests & auth tests` |
| **Week 3** | Gate 2 | `[Dev-1] P3: Check/Unique constraints & AuditLog` | `[Dev-2] P3: Multi-word tokenize_match` | `[Dev-3] P3: REST /api/v1 & /kiosk terminal` | `[Dev-4] P3: API contract & failover tests` |
| **Week 4** | Gate 3 | `[Dev-1] P4: UserFavorite & SearchInteractionLog` | `[Dev-2] P4: CustomMaxHeap & 3-tier tie-breaker` | `[Dev-3] P4: Portal history & pass QR view` | `[Dev-4] P4: Concurrency & tie-breaking tests` |
| **Week 5** | Gate 3–4 | `[Dev-1] P5: Immutable AuditLog listeners` | `[Dev-2] P5: 1:5 anti-bias interleaver` | `[Dev-3] P5: Unified Admin Dashboard & Security` | `[Dev-4] P5: Security & fixes.md defect log` |
| **Week 6** | Gate 4 | `[Dev-1] P6: 34-place canonical seeders` | `[Dev-2] P6: Edge-case hardening` | `[Dev-3] P6: Storefront sanitization & UI polish` | `[Dev-4] P6: 120+ regression suite & v1.0.0` |

## Standard Terminal Workflow
```bash
git checkout -b feature/weekN-devX
git add weeks/week_N_* yatra-core-engine/ yatra-web-portal/
git commit -m "[Dev-X] PN: <milestone summary>"
git push origin feature/weekN-devX
```
