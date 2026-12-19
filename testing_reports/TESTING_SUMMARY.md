# QA & Software Verification Summary — Yatra (Theme 2)

**Audit Date:** 2026-11-27  
**Scope:** Engine 1 (MySQL / Seed Schema), Engine 2 (Node.js Logic, Ranking & API Server), Engine 3 (Frontend Client UI & Leaflet Map)  
**Deliverables:**
- [test_cases_master.xlsx](file:///D:/TouristPlaceRanking/testing_reports/test_cases_master.xlsx)
- [execution_logs.log](file:///D:/TouristPlaceRanking/testing_reports/execution_logs.log)
- [TESTING_SUMMARY.md](file:///D:/TouristPlaceRanking/testing_reports/TESTING_SUMMARY.md)

---

## 1. Test Scope & Methodology
1. **Static & Security Code Audit:** Inspected all backend routes, `CustomMaxHeap`, weight/score math, MySQL parameterized queries, and frontend DOM/state/XSS handling.
2. **Automated Unit & API Execution:**
   - Verified JS syntax (`node --check`) across `engine2/server.js`, `engine2/engine2_core.js`, and `engine3/app.js`.
   - Executed `npm test` (`engine2/test_engine2.js`) — all 6 test suites passed.
   - Executed live HTTP tests against `http://localhost:5000` (ranking, autocomplete, user registration/login/favorites, admin CRUD, 401/400/409/413 error handling) and `http://localhost:8000` (frontend smoke check), plus live Wikipedia PageImages API checks.
3. **Interactive Browser & Offline-DB Coverage:** Marked as `SKIP` in the master matrix where a headless browser DOM driver or live MySQL instance was not attached, with exact verification notes recorded.

---

## 2. Coverage Metrics & Pass Rate
| Metric | Count |
| :--- | :---: |
| **Total Test Cases Documented** | **54** (18 Positive, 18 Negative, 18 Edge & Boundary) |
| **Executed Automated Cases** | **25** (24 PASS, 1 FAIL) |
| **Skipped (Browser DOM / MySQL Offline)** | **29** |
| **Executed Pass Rate** | **96.0%** (24 / 25) |

- **Engine 2 Automated Coverage:** 23/23 executed backend unit & HTTP API assertions **PASSED**; 1 DB-only edge case (`BE-EDG-08`) skipped because MySQL was offline.
- **Engine 3 Automated Coverage:** `node --check`, HTTP `200` smoke check, and 5-place live Wikipedia PageImages test (`FE-POS-05`) **PASSED**; 1 boundary defect (`FE-EDG-07`) confirmed as **FAIL**.

---

## 3. Critical Vulnerabilities & Bugs Identified

### Security Findings (Engine 2)
1. **[CRITICAL] Hardcoded Admin Tokens & Backdoor Passwords (`engine2/server.js:37, 332-333`):**
   - `activeAdminTokens` is pre-seeded with `['demo-admin-token', 'yatra-admin-master']`. Anyone sending `Authorization: Bearer demo-admin-token` bypasses login.
   - `POST /auth/login` accepts `'admin'` and `'admin123'` even if `ADMIN_PASSWORD` is changed in `.env`.
   - Admin tokens use `Math.random().toString(36)` instead of `crypto.randomBytes`.
2. **[HIGH] Unauthenticated Audit Log Endpoint (`engine2/server.js:292-299`):**
   - `GET /api/audit-logs` lacks `checkAdminAuth(req)`, exposing audit history publicly.
3. **[HIGH] Mass Assignment & Missing 404 on Admin `PATCH`/`DELETE` (`engine2/server.js:507-546`):**
   - `PATCH /admin/places/:id` uses `Object.assign(found, body)` without field allowlisting, and missing IDs still return `200 OK`.

### Functional & Edge-Case Bugs
4. **[MEDIUM — FAIL: `FE-EDG-07`] `0` Coerced to `50` / `80` (`engine3/app.js:999-1000, 1230-1231`, `engine2/server.js:485-488`):**
   - `Number(val) || 50` and `Number(val) || 80` overwrite an explicit `0` for `distance_km` or `popularity` with defaults.
5. **[MEDIUM] `NaN` Score Propagation & Non-Strict Sort Tie-Breaker (`engine2/engine2_core.js:23-41, 148`):**
   - Missing numeric fields produce `NaN` scores; alternate sort tie-breaker returns `1` for equal items.
6. **[MEDIUM] 3 Travel Guide Keys Mismatch Seed Names (`engine3/app.js:664, 678, 699`):**
   - `"raja's seat"`, `"halebeedu"`, and `"st. mary's"` do not match `"Raja Seat Viewpoint"`, `"Halebidu Hoysaleshwara Temple"`, and `"Malpe Beach & St Mary Island"`.
7. **[LOW/MEDIUM] UI Polish Gaps:**
   - Profile 2s auto-close timer (`app.js:1802`) is not cleared on manual close/reopen.
   - If Leaflet CDN fails to load (`L` undefined), `#liveMapCount` stays `"Loading live places…"`.

---

## 4. Recommendations for Remediation
1. **Remove hardcoded tokens/passwords** (`demo-admin-token`, `yatra-admin-master`, `'admin'`/`'admin123'` fallback) in `engine2/server.js`, use `crypto.randomBytes(24).toString('hex')` for admin tokens, and add `checkAdminAuth(req)` to `GET /api/audit-logs`.
2. **Allowlist `PATCH /admin/places/:id` fields** and return `404` when `placeId` is not found.
3. **Replace `|| 50` / `|| 80` with `Number.isFinite(val) ? val : 50`** in both `app.js` and `server.js` so `0 km` / `0` popularity values are preserved.
4. **Update `PLACE_TRAVEL_GUIDES` keys** (`"raja seat"`, `"halebidu"`, `"st mary"`) so all 34 seed destinations show their custom travel guides.
