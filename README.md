# Theme 2 — Tourist Place Search and Ranking System

This repository contains the full 4-engine implementation for the Tourist Place Search and Ranking System:
- **Engine 1: Data & Integrity** (`database_queries.sql`, MySQL relational tables, constraints, triggers, and active ranking weights).
- **Engine 2: Interface & Access / UI** (`engine3/index.html`, `styles.css`, and `app.js` providing search, autocomplete, and place preview).
- **Engine 3: Logic & Rule / Backend** (`engine2/server.js`, max-heap ranking algorithm, REST API, and data validation).
- **Engine 4: Testing & Validation** (`engine4/Engine4_Test_Cases.xlsx` workbook covering Positive, Negative, and Edge test scenarios).

*(Note: Within the code directories, the backend service currently resides in `engine2/` and the UI interface in `engine3/`. See the audit report for details on aligning folder names to the academic curriculum).*

## First-time database setup

Open MySQL Workbench and run the root `database_queries.sql` master script. It creates/uses `tourist_db1`, inserts the 34-place catalogue, creates audit tables/triggers, configures active ranking profiles, and executes demonstration DDL/DML queries. The script is non-destructive, safe to rerun, and maintains all queries in one single file as required.

## Start Logic & Backend Service

In PowerShell:

```powershell
cd D:\TouristPlaceRanking\engine2
Copy-Item .env.example .env
```

Set the local MySQL username/password in `.env`, then run:

```powershell
npm install
npm run check
npm test
npm start
```

The service serves `http://localhost:5000`. Check `http://localhost:5000/api/health`; it should report `ONLINE`, `database: CONNECTED`, and a catalogue size of 34.

## Start Interface / Frontend

Keep the backend running. In a second PowerShell window:

```powershell
cd D:\TouristPlaceRanking\engine3
python -m http.server 8000
```

Open `http://localhost:8000` in a browser. The interface connects to the backend at `http://localhost:5000`. Ranking data and weights come from MySQL; if the API is unavailable, the UI gracefully displays its preview catalogue without ranking scores.

## Engine Responsibilities (Curriculum Specification)

- **Engine 1 (Data and Integrity):** Single master script `database_queries.sql` with CREATE, ALTER, UPDATE, DELETE, triggers, views, and integrity constraints.
- **Engine 2 (Interface & Access):** Web UI with responsive design, search, filter chips, modal views, and autocomplete.
- **Engine 3 (Logic & Rule):** Backend server, custom binary max-heap for Top-K extraction, multi-factor composite scoring, and validation.
- **Engine 4 (Testing and Validation):** Complete test case workbook (`engine4/Engine4_Test_Cases.xlsx`) with Positive, Negative, and Edge cases, plus automated test runner.

## Known project boundary

Engine 3's admin edit screen is intentionally unavailable because the current API has no authenticated admin routes. Catalogue edits should be made through the Engine 1 database workflow. Review the Engine 4 workbook and fill Actual Result, Status, and Tester Notes during the live demo; those execution results cannot be prefilled without running against the team's MySQL instance.
