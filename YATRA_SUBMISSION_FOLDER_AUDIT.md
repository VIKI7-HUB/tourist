# YATRA — Submission Folder Audit & Organization Report

- **Date:** 2027-01-01
- **Project Folder:** `D:\TouristPlaceRanking`
- **Full Pre-Cleanup Backup:** `D:\TouristPlaceRanking_backup_20270101_cleanup\project\` (`397` files)
- **Safe Quarantine Folder:** `D:\TouristPlaceRanking_quarantine_20270101\` *(nothing permanently deleted)*

---

## 1. Original vs. Final Root Folder Structure

### Before Cleanup (Root)
- Directories: `.pytest_cache`, `.venv`, `DOC`, `engine1`, `engine2`, `engine3`, `engine4`, `frontend`, `report_screenshots`, `shDB`, `testing_reports`, `tests`, `weeks`, `yatra-core-engine`, `yatra-web-portal`
- Scattered root files (`20`): `.gitignore`, `README.md`, `database_queries.sql`, plus `17` `.md`/`.docx` documentation & Gate sheets.

### After Cleanup (Root)
- **Core Runtime & Data:** `engine1/`, `engine2/`, `engine3/`, `shDB/`, `database_queries.sql`, `.venv/`, `tests/`, `.gitignore`, `README.md`
- **Organized Documentation:** `documentation/` (`17` docs & Gate 0–4 `.docx` sheets)
- **Retained Safely (Untouched — Legacy / Reference):** `DOC/`, `engine4/`, `frontend/`, `report_screenshots/`, `testing_reports/`, `weeks/`, `yatra-core-engine/`, `yatra-web-portal/`
- **Removed from Root to Quarantine:** `.pytest_cache/` and `20` `__pycache__/` directories (`21` cache directories total)

---

## 2. Classification & Actions Summary

| Category | Count | Action | Reason |
| --- | --- | --- | --- |
| **A. ESSENTIAL** (`engine1/`, `engine2/`, `engine3/`, `shDB/`, `database_queries.sql`, `.venv/`, `.gitignore`, `README.md`, `.env`) | Core runtime | **Retained in place** | Required to run and demo all 3 engines without breaking any paths or imports |
| **B. IMPORTANT** (`17` root `.md`/`.docx` docs & Gate sheets) | `17` files | **Moved → `documentation/`** | Cleans root folder while keeping all SRS, Synopsis, Gate 0–4, and demo guides organized |
| **C. DEVELOPMENT ONLY** (`tests/`, `testing_reports/`, `report_screenshots/`) | `3` dirs | **Retained in place** | Useful for automated tests, verification evidence, and viva review |
| **D. UNNECESSARY** (`.pytest_cache`, `__pycache__`) | `21` dirs | **Quarantined** | Safely regenerated Python bytecode/test caches; moved outside repo to `D:\TouristPlaceRanking_quarantine_20270101\` |
| **E. UNCERTAIN** (`DOC/`, `engine4/`, `frontend/`, `weeks/`, `yatra-core-engine/`, `yatra-web-portal/`) | `6` dirs | **Retained untouched** | Per strict safety rules: never delete uncertain or embedded-git directories |

### Documentation Files Moved to `documentation/` (`17`)
- `CHANGELOG.md`, `DEMO_GUIDE.md`, `ENGINE1_WORK_LOG.md`, `ENGINE2_COMPLETE_DOCUMENTATION.md`, `ENGINE2_VIVA_QUICK_REVISION.md`, `HOW_RANKING_WORKS.md`, `REMOTE_DEMO_SETUP.md`, `YATRA_DEMO_CHECKLIST.md`, `YATRA_FINAL_DEMO_READINESS.md`
- `G0_G1_Theme 2 Search and Ranking System_filled.docx`, `G2_G3_G4_Th2_Search and Ranking System.docx`, `G2_Vivek_Engine3_YATRA.docx`, `G3_Vivek_Engine3_YATRA.docx`, `G4_Vivek_Engine3_YATRA.docx`
- `Team02_Tourist_place_search_and _ranking_SRS.docx`, `Team02_Tourist_Place_Search_and_Ranking_System_Requirement_Analysis.docx`, `Team02_Tourist_Place_Search_and_Ranking_System_Synopsis.docx`

---

## 3. Post-Cleanup Verification Results

| Check | Status | Details |
| --- | --- | --- |
| `engine2`: `npm run check` | **PASS** | Zero syntax errors across `server.js`, `engine2_core.js`, `backend_db_connection.js`, `admin_security.js`, `eval.js`, `test_ranking_v2.js` |
| `engine2`: `node test_engine2.js` | **PASS** | Heap, weights, 1–5 score bounds, cost/filters, tie-breaking, scrypt/HIBP, and HTTP unit/API tests all passed |
| `engine2`: `test_ranking_v2.js` (live MySQL) | **NOT RUN (MySQL Stopped)** | `wampmysqld64` service was `Stopped` during cleanup; start WAMP and run `npm test` before demo |
| Live `/api/health`, `/api/places`, Engine 3 UI | **NOT RUN (MySQL Stopped)** | Start WAMP MySQL + Engine 2 + Engine 3 before tomorrow's demo |
| `README.md` updated | **PASS** | Includes all 12 required sections, Team 02, `tourist_db1`, startup/test commands, and known limitations |
| Secrets / `.env` safety | **PASS** | `engine2/.env` untouched and never exposed |

---

## 4. Final Startup Instructions

1. Start **WAMP Server** (`wampmysqld64` tray icon **green**, port `3306`, DB `tourist_db1`).
2. Start **Engine 2:** `cd D:\TouristPlaceRanking\engine2; node server.js` (`http://localhost:5000`)
3. Start **Engine 3:** `cd D:\TouristPlaceRanking\engine3; D:\TouristPlaceRanking\.venv\Scripts\python.exe portal_server.py` (`http://localhost:8000`)
4. Run full tests: `cd D:\TouristPlaceRanking\engine2; npm run check; npm test`
