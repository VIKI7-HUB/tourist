# Demo Guide — Tourist Place Search and Ranking System

## Start the project

### 1. Prepare Engine 1

In MySQL Workbench, run the root `database_queries.sql` master script. It creates the Theme 2 schema and 34-place catalogue without dropping the database. It contains all CREATE, ALTER, UPDATE, and DELETE operations in one single master file.

### 2. Start Engine 2

In PowerShell:

```powershell
cd D:\TouristPlaceRanking\engine2
Copy-Item .env.example .env
```

Set DB settings in `.env`, then:

```powershell
npm install
npm run check
npm test
npm start
```

Check `http://localhost:5000/api/health`. For the live demo it should say `ONLINE`, `CONNECTED`, and `dataset_size: 34`.

### 3. Start Engine 3

Open a second PowerShell window:

```powershell
cd D:\TouristPlaceRanking\engine3
python -m http.server 8000
```

Open `http://localhost:8000`. Search, set a preferred category or budget, open a result, and show the score components. If the browser shows preview-only results, check that Engine 2 is running and that its health route can reach MySQL.

## What to explain

### Engine 1 — Data and Integrity

“Engine 1 stores places and categories in MySQL. Foreign keys connect a place to a valid category; unique and check constraints prevent duplicates and invalid fees, distances, ratings, popularity, and status. Audit triggers record catalogue changes. The active `ranking_config` row stores the score weights.”

Show the tables `categories1`, `tourist_places`, `ranking_config`, and `tourist_places_audit_log`, then show the constraints/triggers in `database_queries.sql`.

### Engine 2 — Logic and Rule

“Engine 2 reads active places and weights from MySQL. It validates filters and weights, normalizes rating, popularity, category preference, distance, and optional affordability, calculates a composite score, then uses a custom max-heap to return the highest K places.”

Default score:

```text
score = 0.40 × rating/5
      + 0.30 × popularity/100
      + 0.20 × preferred-category match
      + 0.10 × max(0, 1 − distance_km/500)
```

The active weights must be non-negative and sum to 1. Scores therefore stay in `[0,1]`. The heap uses Floyd's O(N) build and O(K log N) extraction, for O(N + K log N) Top-K work. The cost component is available in the extended profile.

Show `engine2/server.js` for routes/database flow and `engine2/engine2_core.js` for `validateWeights`, `computeScore`, and `CustomMaxHeap`.

### Engine 3 — Interface and Access

“Engine 3 is the HTML/CSS/JavaScript website. It fetches categories, places, autocomplete suggestions, and ranked results from Engine 2. It displays destination cards, score details, filters, and place previews.”

Show `engine3/index.html`, `engine3/styles.css`, and `engine3/app.js`. The current admin catalogue edits are disabled because the API does not yet have authenticated admin routes.

### Engine 4 — Testing and Validation

“Engine 4 records positive, negative, and edge scenarios in the Excel workbook. The automated Node tests cover heap behavior, score bounds, weight rules, filters, request validation, and API routes. We also run the workbook cases against the live MySQL database and browser.”

Show `engine4/Engine4_Test_Cases.xlsx`. Update actual result, status, tester, date, and evidence during the live verification.

## Current verification boundary

`npm run check` and `npm test` pass locally. Those API tests use a mock database. The live MySQL schema/API connection and browser-to-database demo still need execution on a machine with the team's MySQL service and `.env` configured. Do not report the workbook's live cases as passed until the team runs them.
