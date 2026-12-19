# Theme 2 — Gate 1 Evidence (Engine 2)

| Requirement / evidence | Implementation and verification status | Location |
| --- | --- | --- |
| Ranking formula and weight invariant | Five bounded factors; each weight must be finite and non-negative; total weight must be 1.000 ± 0.005. Active default: rating 0.40, popularity 0.30, preference 0.20, proximity 0.10, cost 0.00. | `engine2_core.js`; active profile in root `database_queries.sql` |
| Heap / Top-K rule | Hand-built max-heap uses bottom-up Floyd construction, followed by K maximum extractions. Complexity: O(N + K log N); deterministic score/rating/popularity/name tie-breaking. | `engine2_core.js`; `documentation/ENGINE_02_ALGORITHM_DOCUMENTATION.md` |
| Input validation | Rejects malformed numeric values, invalid sort values, min rating outside 0–5, top_k outside 1–500, negative weights, and weight totals outside tolerance. | `server.js`; automated tests in `test_engine2.js` |
| Database interface | Engine 2 queries active `tourist_places`, `categories1`, `ranking_config`, and `tourist_places_audit_log`. No sample-data fallback is used by the API. | `backend_db_connection.js` |
| Engine 3 interface | Category lookup, active-place lookup, autocomplete, ranking and health routes match the UI contract. | `API_CONTRACT.md`; `engine3/API_CONTRACT.md` |
| Positive, negative, and edge test cases | Thirty cases are listed in the workbook. `npm test` covers heap behavior, scoring, validation, filters and HTTP routes using a mock database. Workbook execution status remains `Not Run` until the team tests against its MySQL instance. | `../engine4/outputs/01a1cfa0-15df-72a1-a568-b2833577804b/Engine4_Test_Cases.xlsx`; `test_engine2.js` |
| Non-functional performance claim | Algorithmic complexity is documented. No machine-specific latency result is claimed; the `/api/benchmark` route reports measurements for the current machine. | `server.js` (`/api/benchmark`) |
| Known boundary | Admin endpoints are not implemented or authenticated; Engine 3 reports catalogue editing unavailable. Python and C++ files are standalone drafts and are not the integration API. | `server.js`; `engine3/app.js`; `README.md` |

**Current verification:** Node syntax checks and automated Engine 2 tests passed with a mock database. Real database connection, SQL execution, and the browser-to-MySQL demo remain pending on the team's MySQL machine.
