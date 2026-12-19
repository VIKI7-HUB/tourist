# YATRA — Comprehensive Defect Log (`fixes.md`)

| ID | Priority | Component | Root Cause | Remediation | Verification |
|---|---|---|---|---|---|
| `FIX-01` | **P0 Critical** | Storefront / Portal | Unverified substring photo matching (`mullayanagiri` matched `yana`) & street-level Sadhankeri photo | Verified all 34 destination URLs in `places_seed.json` & `place_images.json`; added clean `"Image unavailable"` fallback | `test_portal_failover.py` & image audit |
| `FIX-02` | **P0 Critical** | Admin Auth | Hardcoded/single admin password without strength or breach screening | Implemented salted `scrypt` hashing, team admin accounts (`Vivek`, `Gouri`, `Shrilakshmi`), strength validator, HIBP k-anonymity check, `429` rate limiting, and session rotation | `test_api_and_security.py` |
| `FIX-03` | **P1 High** | Audit Log Integrity | Standard ORM tables allow `UPDATE`/`DELETE` on audit records | Added SQLAlchemy `before_update` & `before_delete` listeners raising `PermissionError` on `AuditLog` | `test_models_and_audit.py` |
| `FIX-04` | **P1 High** | Portal Resilience | Portal crashed or stalled when Core Engine (`:5000`) was offline | Embedded `EngineClient` with `2.5s` timeout and automatic `portal_cache.db` fallback (zero HTTP 500) | `test_portal_failover.py` |
| `FIX-05` | **P2 Medium** | Score Scale & Tie-Breaking | Score displayed on 0–1 scale and naive float comparisons risked non-determinism | Scaled to `1 + raw * 4` (`1–5`), rounded score comparison, and 3-tier deterministic tie-breaker | `test_ranking_engine.py` |
| `FIX-06` | **P2 Medium** | Datetime Comparison | Naive vs aware SQLite timestamps caused comparison errors | Implemented `UTCDateTime` `TypeDecorator` and `ensure_utc()` across all models | `test_models_and_audit.py` |
| `FIX-07` | **P3 Low** | Storefront Cleanliness | Internal composite scores exposed on public end-user cards | Added `_public_sanitize()` on Port `8000` public views while keeping scores & calibrator in `/admin` | `test_portal_failover.py` |
