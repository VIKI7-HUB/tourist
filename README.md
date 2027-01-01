# YATRA — Tourist Place Search & Ranking System

**BCA Mini Project · Theme 2: Search and Ranking System · Team 02, Division E**  
**KLE Technological University, Hubballi**

---

## 1. Objective & Project Description

**YATRA** is a full-stack web application that helps travelers discover, filter, compare, and rank tourist destinations across **Karnataka**. It stores destination data, user accounts, favorites, itineraries, ranking weights, and audit logs in MySQL, scores results using an explainable **8-factor weighted ranking engine (v2)** on a **1–5 scale**, and provides both a public traveler interface and a secured Admin Control Center.

## 2. Three-Engine Architecture

```text
Browser (User / Admin)
        │  HTTP / HTML / JS
        ▼
Engine 3 — Interface & Access (Python Flask Portal + HTML/CSS/JS + Leaflet Map, :8000)
        │  REST / JSON (Fetch API)
        ▼
Engine 2 — Logic, Search, Ranking & Auth (Node.js built-in node:http API, :5000)
        │  mysql2/promise (Parameterized SQL Pool)
        ▼
Engine 1 — Data & Integrity (MySQL 9.1.0, database: tourist_db1, :3306)
```

## 3. Technologies Used

- **Engine 1 (Database):** MySQL Server 9.1.0 (`wampmysqld64`), SQL views, CHECK constraints, foreign keys, and audit triggers (`INSERT`, `UPDATE`, `DELETE`).
- **Engine 2 (Backend):** Node.js (`node:http`, `node:crypto` `scrypt`), `mysql2/promise`, `dotenv`, custom binary max-heap (`CustomMaxHeap`), BM25 text relevance, Haversine distance, MMR diversity re-ranking.
- **Engine 3 (Frontend):** Python Flask (`portal_server.py`), HTML5, CSS3, Vanilla ES6 JavaScript, Leaflet.js interactive map.

## 4. Main Features

- **Multi-Word Search & Autocomplete:** Keyword matching across destination name, city, category, tags, and description.
- **Dynamic Starting Location:** Haversine straight-line distance calculation from Hubballi (default), Bengaluru, Mysuru, or other origins.
- **Explainable 8-Factor Ranking (1–5 Scale):** BM25 relevance, Bayesian rating, log popularity, category match, smooth distance decay, budget fit, opt-in personalisation, and season match, plus an expandable **`Why this?`** breakdown.
- **User Accounts:** Registration, login, logout confirmation, persistent favorites, and saved search preferences (new accounts start empty).
- **Interactive Karnataka Map:** Leaflet map with live destination markers and detail popups.
- **Dedicated Admin Portal (`/admin` & `/admin/dashboard`):** Overview KPIs, destination CRUD (with latitude/longitude validation), Media & Images verification, user management, live 8-factor ranking weight calibrator (sum = `1.00`), audit logs, security status & password change, and CSV/JSON export.

## 5. Database Name & Current Dataset

- **Database:** `tourist_db1` (MySQL `localhost:3306`)
- **Dataset:** `102` total rows (`100` `ACTIVE`, `2` `INACTIVE`), `6` categories, `4` curated itineraries, `17` itinerary stops, `10` tables, `4` views, `3` audit triggers.
- **Official SQL source:** `shDB/official_engine1_database_queries.sql`

## 6. Installation Prerequisites

- Windows 10/11 with **WAMP Server** (`wampmysqld64` MySQL 8.0+ / 9.1.0)
- **Node.js 18+**
- **Python 3.10+** (project virtual environment at `.venv/`)

## 7. Startup Instructions (All 3 Engines)

1. **Engine 1 — MySQL (`3306`):** Start **WAMP Server** and confirm the tray icon is **green** (`wampmysqld64` running, database `tourist_db1`).
2. **Engine 2 — Backend (`5000`):**
   ```powershell
   cd D:\TouristPlaceRanking\engine2
   node server.js
   ```
   Confirm log: `SQL-only mode ACTIVE — connected to MySQL "tourist_db1".`
3. **Engine 3 — Frontend (`8000`):**
   ```powershell
   cd D:\TouristPlaceRanking\engine3
   D:\TouristPlaceRanking\.venv\Scripts\python.exe portal_server.py
   ```

## 8. Application & Backend URLs

- **Public Website:** http://localhost:8000/
- **Admin Login:** http://localhost:8000/admin
- **Admin Dashboard:** http://localhost:8000/admin/dashboard
- **Backend Health API:** http://localhost:5000/api/health
- **Places API (`100` active):** http://localhost:5000/api/places
- **Benchmark API:** http://localhost:5000/api/benchmark

## 9. Testing Commands

```powershell
cd D:\TouristPlaceRanking\engine2
npm run check   # Syntax check across Engine 2 modules
npm test        # Unit, API & Ranking v2 tests (requires MySQL running for test_ranking_v2.js)
```

## 10. Folder Structure

- `engine1/` — Base SQL scripts & database notes
- `engine2/` — Node.js backend, ranking v2 modules, `package.json`, `package-lock.json`, tests
- `engine3/` — Flask portal, HTML/CSS/JS frontend, report PDF/DOCX, demo screenshots (`shots/`)
- `shDB/` — Teammate's official 100-place Engine 1 SQL script
- `documentation/` — Gate 0–4 sheets, SRS, synopsis, architecture & demo guides
- `tests/` — Python pytest suite
- `database_queries.sql` — Root SQL reference script

## 11. Team Information (Team 02, Division E)

- **Shrilakshmi G S** (`01FE24BCA314`) — Engine 1 (Data & Integrity)
- **Gouri Kori** (`01FE24BCA312`) — Engine 2 (Logic & Rule)
- **Vivek B M** (`01FE24BCA266`) — Engine 3 (Interface & Access)
- **Faculty Mentors:** Prof. Pavankumar Vadavi & Prof. Sayeeda Anjum

## 12. Known Limitations

- **3 `ACTIVE` places remain marked `MISSING_IMAGE`:** `#74 Balmuri & Edmuri Falls`, `#85 Horanadu Annapoorneshwari Temple`, and `#96 Someshwara Wildlife Sanctuary` (left unmarked rather than substituting unrelated photos).
- **1 `ACTIVE` place has `NULL` coordinates:** `#46 Someshwar Beach & Rudra Shila`.
- **Distances are straight-line (Haversine)**, not road-network driving distances.
- **No dedicated UI route yet** for the `4` curated itineraries stored in `tourist_db1` (`vw_itinerary_details`).
- Ranking is **formula-based with configurable weights** (not a trained ML model).
