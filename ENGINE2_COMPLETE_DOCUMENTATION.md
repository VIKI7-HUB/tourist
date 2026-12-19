# YATRA – Engine 2 Complete Technical Documentation

**Project:** YATRA – Tourist Place Search and Ranking System (Theme 2)  
**Module:** Engine 2 – Backend Logic, Search, Ranking Heap & REST API Layer  
**Author:** Vivek B M (USN: `01FE24BCA266`), KLE Technological University, Hubballi  

---

## 1. Engine 2 Introduction
Engine 2 is the **backend logic, search, ranking, authentication, and API layer** of the YATRA project. It runs as an HTTP server on port `5000` (configurable via `PORT` in `.env`) and acts as the bridge between:
- **Engine 1 (Database Layer):** MySQL database `tourist_db1` (`tourist_places`, `categories1`, `ranking_config`, `tourist_places_audit_log`).
- **Engine 3 (Frontend Layer):** Browser UI running on port `8000` that calls Engine 2 via `fetch()`.

When MySQL is offline or unreachable, Engine 2 automatically activates its **In-Memory JSON Fallback Catalogue** (`engine2/places_seed.json`, 34 destinations) so search, filtering, and ranking continue working without downtime.

---

## 2. Architecture
### Core Runtime Files (`engine2/`)
| File | Responsibility |
|---|---|
| `server.js` | Native Node.js HTTP server (`node:http`), routing, CORS, request parsing/validation, auth, user favorites, admin CRUD, and MySQL/JSON fallback orchestration. |
| `engine2_core.js` | Pure search, scoring, tie-breaking, and ranking logic (`matchesKeyword`, `validateWeights`, `computeScore`, `comparePlaces`, `CustomMaxHeap`, `rankPlaces`). |
| `backend_db_connection.js` | MySQL connection pool (`mysql2/promise`) and parameterized SQL queries (`getAllActivePlaces`, `getFilteredPlaces`, `getCategories`, `getActiveRankingWeights`, `addPlace`, `updatePlace`, `getAuditLogs`). |
| `places_seed.json` | Persistent JSON catalogue of 34 Karnataka destinations (used as fallback when MySQL is offline and updated on admin writes). |
| `place_images.json` | Verified image URLs and source metadata for the 34 destinations. |
| `users_store.json` | Persistent user accounts (`scrypt` password hashes) and saved favorite `place_id` lists. |
| `test_engine2.js` | Automated unit and HTTP integration test suite (`npm test`). |
| `package.json` & `.env.example` | Package scripts (`start`, `test`, `check`), dependencies (`dotenv`, `mysql2`), and environment variable template. |

> **Note on companion files in `engine2/`:** `engine2_backend.py`, `main.py`, and `engine2_ranking.cpp` exist as companion/reference implementations; the active runtime server on port `5000` is the Node.js server (`server.js` + `engine2_core.js` + `backend_db_connection.js`).

### Request / Response Flow
1. Engine 3 (`http://localhost:8000`) sends an HTTP/JSON request (e.g., `POST /api/rank`) to Engine 2 (`http://localhost:5000`).
2. `server.js` parses the URL, checks `OPTIONS` CORS preflight or validates JSON body (`parseBody`, 64 KB limit) and numeric parameters (`parseRankOptions`).
3. `server.js` fetches active weights (`getWeights()`) and eligible places (`database.getFilteredPlaces()` if MySQL is connected, or `inMemoryPlaces` from `places_seed.json` if MySQL is offline).
4. `rankPlaces()` in `engine2_core.js` filters by `status === 'ACTIVE'`, `maxBudget`, `maxDistance`, `minRating`, and multi-word `matchesKeyword()`, scores each candidate via `computeScore()`, and extracts top-$K$ using `CustomMaxHeap` (or deterministic sort).
5. `server.js` returns JSON (`200 OK`) with `metadata` and `results`.

---

## 3. Technologies and Libraries Actually Used
*(Only technologies directly present in the active Engine 2 source code are listed. Express.js is **not** used.)*

| Technology / Library | What It Is | Where Used | Why Used / Role in Engine 2 |
|---|---|---|---|
| **Node.js** | JavaScript server runtime | `server.js`, `engine2_core.js`, `backend_db_connection.js`, `test_engine2.js` | Executes backend JavaScript outside the browser. |
| **Node built-in `node:http`** | Native HTTP server module | `server.js` (`http.createServer`) | Implements all REST API endpoints, headers, and CORS without Express.js. |
| **Node built-in `node:url`, `node:fs`, `node:path`** | URL parsing & filesystem modules | `server.js` | Parses query parameters and reads/writes `places_seed.json` and `users_store.json`. |
| **Node built-in `node:crypto`** | Cryptographic module | `server.js` (`scryptSync`, `randomBytes`, `timingSafeEqual`) | Hashes user passwords with random 16-byte salt, verifies passwords in constant time, and generates bearer tokens. |
| **JavaScript (ES2022 / CommonJS)** | Programming language | All active Engine 2 `.js` files | Implements business logic, data structures (`CustomMaxHeap`), and async DB calls. |
| **MySQL (`tourist_db1`)** | Relational database (Engine 1) | `backend_db_connection.js` | Stores `tourist_places`, `categories1`, `ranking_config`, and `tourist_places_audit_log`. |
| **`mysql2` (`^3.15.3`)** | Promise-based MySQL driver | `backend_db_connection.js` (`mysql2/promise`) | Provides connection pooling (`createPool`) and parameterized SQL execution (`pool.execute`). |
| **`dotenv` (`^18.0.10`)** | Environment config loader | `server.js` (`require('dotenv').config()`) | Loads `PORT`, `DB_*`, and `ADMIN_PASSWORD` from `.env`. |
| **JSON & REST over HTTP** | Data & API protocol | All endpoints | Standardizes communication between Engine 3 (`fetch()`) and Engine 2. |

---

## 4. API Endpoints Implemented in Engine 2

### A. Public & Search/Ranking Endpoints
1. **`GET /`** — HTML landing page listing health, categories, places, and benchmark links (`200 text/html`).
2. **`GET /api/health`** — Returns server status, MySQL connection state (`CONNECTED` / `DISCONNECTED`), `data_source`, `dataset_size`, `active_weights`, algorithm summary, and `non_violable_rules`.
3. **`GET /api/categories`** — Returns `{ categories: [...] }` from MySQL or fallback list.
4. **`GET /api/places`** and **`GET /api/places/search?q=<keyword>`** — Filters `ACTIVE` places by optional `q` using `matchesKeyword()`, returning `{ count, places }`.
5. **`GET /api/places/autocomplete?q=<keyword>`** — Returns up to `8` lightweight suggestions (`place_id`, `place_name`, `city`, `category_name`).
6. **`POST /api/rank`** — Main search + filtering + ranking endpoint.
   - **Body:** `{ keyword, category_id, max_budget, max_distance, min_rating, top_k, sort_by, weights }`
   - **Response (`200`):** `{ metadata: { algorithm, candidate_pool_size, top_k_requested, returned_count, execution_time_ms, weights_applied }, results: [...] }`
7. **`GET /api/benchmark?n=2000&k=10`** — Benchmarks `CustomMaxHeap` (`O(N + K log N)`) vs full array sort (`O(N log N)`) on `n` deterministic synthetic places and verifies `verified_same_top_k`.

### B. Admin Authentication & CRUD Endpoints *(Bearer token required except login/logout)*
8. **`POST /auth/login`** (alias **`POST /api/auth/login`**) — Body `{ password }`; validates against `ADMIN_PASSWORD` using `crypto.timingSafeEqual`; returns `{ role: 'admin', token, message }`. Returns `503` if `ADMIN_PASSWORD` is unconfigured, `401` on invalid password.
9. **`POST /auth/logout`** (alias **`POST /api/auth/logout`**) — Invalidates admin Bearer token.
10. **`GET /auth/session`** (alias **`GET /api/auth/session`**) — Verifies admin Bearer token (`200 { role: 'admin' }` or `401`).
11. **`GET /admin/places`** (alias **`GET /api/admin/places`**) — Lists all places (including `INACTIVE`).
12. **`POST /admin/places`** (alias **`POST /api/admin/places`**) — Validates required fields and numeric ranges (`entry_fee >= 0`, `distance_km >= 0`, `rating` `1..5`, `popularity` `0..100`), inserts into MySQL (if connected) and `places_seed.json` (`201`).
13. **`PATCH /admin/places/:id`** (alias **`PATCH /api/admin/places/:id`**) — Whitelisted field updates with numeric range validation and `status` (`ACTIVE`/`INACTIVE`) validation (`200` or `404`).
14. **`DELETE /admin/places/:id`** (alias **`DELETE /api/admin/places/:id`**) — Soft-deletes by setting `status = 'INACTIVE'`.
15. **`GET /api/audit-logs?limit=100`** — Returns recent rows from `tourist_places_audit_log` (or empty list with note when DB is offline).

### C. User Accounts & Favorites Endpoints
16. **`POST /api/users/register`** — Validates `name`, email format, and `password.length >= 4`; hashes password with `scrypt`; stores in `users_store.json`; returns `{ user, token, message }` (`201` or `409` duplicate email).
17. **`POST /api/users/login`** — Verifies email and `scrypt` password hash; returns `{ user, token, message }` (`200` or `401`).
18. **`POST /api/users/logout`** — Revokes user Bearer token.
19. **`GET /api/users/me`** & **`PATCH /api/users/me`** — Reads or updates authenticated user's `name`, `city`, `phone`.
20. **`POST /api/users/favorites/toggle`** — Body `{ place_id }`; toggles `place_id` in authenticated user's `favorites` array and persists to `users_store.json`.

---

## 5. API Keys and External Integrations
- **Engine 2 uses ZERO external API keys and ZERO third-party REST APIs.**
- All REST APIs on port `5000` are built internally using Node.js (`node:http`) and MySQL (`mysql2`).
- The only external HTTP calls in the entire YATRA project happen on the **frontend (Engine 3)** for public Wikimedia Commons / Wikipedia destination image fallback and Leaflet map tiles, which require no API keys.

---

## 6. Search Algorithm (`matchesKeyword` in `engine2_core.js`)
1. Input `keyword` is trimmed and lowercased. Empty keyword matches all active places.
2. Multi-word queries are split on whitespace (`raw.split(/\s+/).filter(Boolean)`).
3. For each place, a combined searchable string is built from:
   `[place.place_name, place.city, place.category_name, place.description].join(' ').toLocaleLowerCase()`
4. **AND-token matching:** `tokens.every(token => searchable.includes(token))` — **every** entered word must match somewhere across the place's name, city, category, or description.

### Verified Search Test Results (34-Place Catalogue, 1–5 Score Scale)
- `"falls"` → `4` results: `Jog Falls Viewpoint (3.89 / 5)`, `Sathodi Falls (3.75 / 5)`, `Magod Falls (3.62 / 5)`, `Abbey Falls (3.58 / 5)`
- `"temple hampi"` → `2` results: `Vijaya Vittala Temple & Stone Chariot (4.02 / 5)`, `Virupaksha Temple & Hampi Ruins (4.01 / 5)`
- `"lake hubballi"` → `1` result: `Unkal Lake & Park (3.76 / 5)`
- `"wildlife dandeli"` → `1` result: `Dandeli River Rafting & Wildlife (3.94 / 5)`

---

## 7. Ranking Algorithm and Exact Formula (`computeScore` in `engine2_core.js`)

### Default Weights (`validateWeights`)
- `wRating = 0.40`
- `wPopularity = 0.30`
- `wPreference = 0.20`
- `wDistance = 0.10`
- `wCost = 0.00`
- **Invariant:** All weights must be finite, non-negative, and sum to `1.000` within `±0.005`.

### Normalization Constants
- `MAX_RATING = 5`
- `MAX_POPULARITY = 100`
- `MAX_REFERENCE_DISTANCE = 500` km
- `MAX_REFERENCE_FEE = 500` INR

### Exact Scoring Formula
$$\text{normRating} = \text{clamp}_{[0,1]}\!\left(\frac{\text{rating}}{5}\right)$$
$$\text{normPopularity} = \text{clamp}_{[0,1]}\!\left(\frac{\text{popularity}}{100}\right)$$
$$\text{preferenceMatch} = \begin{cases} 1 & \text{if } \text{preferredCategoryId} > 0 \text{ and } \text{preferredCategoryId} = \text{place.category\_id} \\ 0 & \text{otherwise} \end{cases}$$
$$\text{normProximity} = \text{clamp}_{[0,1]}\!\left(1 - \frac{\text{distance\_km}}{500}\right)$$
$$\text{normCost} = \begin{cases} 1 & \text{if } \text{maxBudget} = 0 \text{ and } \text{entry\_fee} = 0 \\ 0 & \text{if } \text{maxBudget} = 0 \text{ and } \text{entry\_fee} > 0 \\ \text{clamp}_{[0,1]}\!\left(1 - \frac{\text{entry\_fee}}{\text{maxBudget}}\right) & \text{if } \text{maxBudget} > 0 \\ \text{clamp}_{[0,1]}\!\left(1 - \frac{\text{entry\_fee}}{500}\right) & \text{if } \text{maxBudget} < 0 \end{cases}$$
$$\text{rawComposite} = \text{clamp}_{[0,1]}\!\Big(w_R \cdot \text{normRating} + w_P \cdot \text{normPopularity} + w_{\text{Pref}} \cdot \text{preferenceMatch} + w_D \cdot \text{normProximity} + w_C \cdot \text{normCost}\Big)$$
$$\text{composite\_score} = \text{clamp}_{[1,5]}\!\big(1 + \text{rawComposite} \times 4\big)$$

### Numerical Example (`Unkal Lake & Park`, `place_id: 1`, with `category_id: 3` Nature, `max_budget: 100`)
- Raw values: `rating = 4.3`, `popularity = 82`, `category_id = 3`, `distance_km = 6`, `entry_fee = 10`
- `normRating = 4.3 / 5 = 0.86` → `0.40 × 0.86 = 0.3440`
- `normPopularity = 82 / 100 = 0.82` → `0.30 × 0.82 = 0.2460`
- `preferenceMatch = 1` (Nature matches Nature) → `0.20 × 1 = 0.2000`
- `normProximity = 1 - (6 / 500) = 0.988` → `0.10 × 0.988 = 0.0988`
- `normCost = 1 - (10 / 100) = 0.90` → `0.00 × 0.90 = 0.0000`
- `rawComposite` (0–1) = `0.3440 + 0.2460 + 0.2000 + 0.0988 + 0.0000 = 0.8888`
- **Final `composite_score` (1–5 scale) = `1 + (0.8888 × 4) = 4.5552` (displayed as `4.56 / 5`)**

### Filtering & Deterministic Tie-Breaking (`comparePlaces`)
- **Pre-ranking filters:** `status === 'ACTIVE'`, `entry_fee <= maxBudget` (when `>= 0`), `distance_km <= maxDistance` (when `>= 0`), `rating >= minRating`, `matchesKeyword(place, keyword)`.
- **Tie-breaking order:**
  1. `Math.round(composite_score * 10000)` descending
  2. `rating` descending
  3. `popularity` descending
  4. `place_name` ascending (`localeCompare`, case-insensitive)

---

## 8. Data Structures and Algorithms (`CustomMaxHeap`)
- **Data Structure:** Hand-built binary max-heap (`CustomMaxHeap` in `engine2_core.js`).
- **Heap Construction:** Bottom-up Floyd's `buildHeap(items)` in **$O(N)$** time.
- **Top-$K$ Extraction:** `getTopK(k)` runs `extractMax()` $K$ times in **$O(K \log N)$** time.
- **Why Heap vs Full Sort:** Full sorting sorts all $N$ items in $O(N \log N)$ even when only top $K$ results are needed; `CustomMaxHeap` achieves **$O(N + K \log N)$** with $O(N)$ space.
- **Parity Benchmark (`GET /api/benchmark?n=2000&k=10`):**
  - `verified_same_top_k: true`
  - `CustomMaxHeap`: `0.824 ms` (`O(N + K log N)`)
  - Standard Full Sort: `1.568 ms` (`O(N log N)`)

---

## 9. MySQL Integration (`backend_db_connection.js`)
- Uses `mysql2/promise` connection pool (`connectionLimit: 10`, `enableKeepAlive: true`) targeting `tourist_db1`.
- All queries use `?` placeholders via `pool.execute(...)` to prevent SQL injection.
- `getFilteredPlaces()` filters `ACTIVE` rows by `city`, `category_id`, `entry_fee <= maxBudget`, `distance_km <= maxDistance`, `rating >= minRating` directly in SQL before `rankPlaces()` scores them.
- **Current Environment Status:** MySQL is offline/stopped in the local test environment (`database: "DISCONNECTED"`), so **live MySQL integration could not be executed in this session** and is verified via code inspection + mock DB tests (`mockDb` in `test_engine2.js`).

---

## 10. JSON Fallback
- When `database.testConnection()` or a DB query throws/rejects, `server.js` seamlessly falls back to `inMemoryPlaces` loaded from `places_seed.json` (`34` places) and default weights (`{ wRating: 0.40, wPopularity: 0.30, wPreference: 0.20, wDistance: 0.10, wCost: 0.00 }`).
- Both MySQL and fallback modes pass through the exact same `rankPlaces()` function, guaranteeing identical scoring and response structure.

---

## 11. Authentication and Security
- **Admin Auth:** Password read strictly from `process.env.ADMIN_PASSWORD` (no hardcoded fallback); verified in constant time via `crypto.timingSafeEqual`; issues random 16-byte hex Bearer token (`yatra_adm_...`).
- **User Auth:** Passwords hashed with `crypto.scryptSync(password, salt, 64)` using a unique 16-byte random salt per user and verified with `crypto.timingSafeEqual`.
- **Input Validation & Limits:** 64 KB max body size (`413`), strict JSON object check (`400`), numeric range checks on `POST /api/rank`, `POST /admin/places`, and `PATCH /admin/places/:id`, email format check on `/api/users/register`, and SQL parameterized queries.

---

## 12. Error Handling
- `400 Bad Request`: Invalid JSON, `RULE VIOLATION` parameter/weight/range errors, missing required fields.
- `401 Unauthorized`: Missing or invalid admin/user Bearer token, wrong credentials.
- `404 Not Found`: Unknown route or unknown `place_id` on `PATCH`/`DELETE`.
- `409 Conflict`: Duplicate user email on registration.
- `413 Payload Too Large`: Request body > 64 KB.
- `503 Service Unavailable`: Admin login attempted when `ADMIN_PASSWORD` is unset.

---

## 13. Testing Results
- `npm run check` (`node --check server.js && node --check engine2_core.js && node --check backend_db_connection.js`): **PASS**
- `npm test` (`node test_engine2.js`): **PASS (all 7 test groups)**:
  1. Heap build, extraction, and empty behavior
  2. Weight invariants and malformed-weight rejection
  3. Score normalization, preferred category, and no-preference behavior
  4. Cost-factor scoring with and without a budget limit
  5. Filters, ranking order, result bounds, and request validation
  6. Multi-word keyword matching and deterministic tie-breaking
  7. HTTP health, categories, search, autocomplete, benchmark, ranking, auth, validation, and 404 routes
- Live API checks against `http://localhost:5000`:
  - `GET /api/health`, `POST /api/rank` (`falls`, `temple hampi`, `lake hubballi`, `wildlife dandeli`), `GET /api/benchmark?n=2000&k=10`: **PASS**
- **Requires Live MySQL:** Live SQL execution against `tourist_db1` (`getFilteredPlaces`, `addPlace`, `updatePlace`, `getAuditLogs`) was **not run** because MySQL service is offline.

---

## 14. Limitations
1. Active admin/user Bearer tokens are stored in memory (`activeAdminTokens`, `activeUserTokens`), so restarting `server.js` clears active login sessions.
2. When MySQL is offline, `GET /api/audit-logs` returns an empty list with a standalone-mode note.
3. `PATCH /admin/places/:id` updates individual fields; if `category_id` is updated without `category_name`, `category_name` is only auto-resolved on `POST /admin/places`.

---

## 15. Viva Questions and Answers
1. **Why did you use a `CustomMaxHeap` instead of `Array.prototype.sort()`?**  
   To retrieve only the top-$K$ destinations in $O(N + K \log N)$ time using Floyd's $O(N)$ heap construction instead of sorting the entire $N$-element array in $O(N \log N)$.
2. **How does multi-word search work?**  
   `matchesKeyword()` splits the query on whitespace and checks with `.every()` that all words appear across `place_name`, `city`, `category_name`, or `description`.
3. **What happens if two places have the exact same score?**  
   `comparePlaces()` rounds `composite_score * 10000` first, then breaks ties deterministically by higher `rating`, higher `popularity`, and alphabetical `place_name`.
4. **Did you use Express.js or any external API key in Engine 2?**  
   No. Engine 2 uses Node.js's built-in `node:http` module and requires zero external API keys.
5. **What happens if MySQL crashes during the demo?**  
   Engine 2 catches the database error and seamlessly serves the same `rankPlaces()` algorithm over `places_seed.json` (34 places).

---

## 16. Simple Explanation of Engine 2 for a BCA Student
Think of Engine 2 as the **brain** of YATRA. Engine 3 (the website) asks Engine 2: *"Find places matching `temple hampi` under budget ₹500."* Engine 2 loads the places from MySQL (or from `places_seed.json` if MySQL is off), checks that every word matches, removes places that are too expensive or too far, gives each matching place a score between `1` and `5` based on rating, popularity, category match, and distance, and uses a **Max-Heap** to quickly pick the best top-$K$ places and send them back as JSON.
