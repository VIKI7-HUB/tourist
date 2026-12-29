# YATRA — Final Demo Readiness Report

- **Date:** 2026-12-27
- **Database:** MySQL `9.1.0` (`tourist_db1`, `localhost:3306`, service `wampmysqld64`)
- **Backend:** Node.js `node:http` (`http://localhost:5000`, SQL-only mode `CONNECTED`)
- **Frontend:** Python Flask + HTML/CSS/JS + Leaflet (`http://localhost:8000`)

## Verified Coverage (Before → After)
| Metric | Before | After |
| --- | --- | --- |
| Total `tourist_places` rows | `102` (`100` `ACTIVE`, `2` `INACTIVE`) | `102` (`100` `ACTIVE`, `2` `INACTIVE`) |
| `ACTIVE` verified images | `97 / 100` | **`97 / 100`** (`99 / 102` total; `0` duplicates) |
| `ACTIVE` verified coordinates (`lat`/`lng`) | `32 / 100` (`68` `NULL`) | **`99 / 100`** (`+67` verified Wikipedia/OSM coords; only `#46` `NULL`) |
| Active `ranking_config` weight sum | `1.000` (`DEFAULT_V2_8_FACTOR`) | **`1.000`** |

## Regression Test Results
- `npm run check`: **PASS**
- `npm test` (`test_engine2.js` + `test_ranking_v2.js`): **PASS** (`ALL 11 RANKING V2 TESTS PASSED (loaded 102 places from MySQL)`)
- `GET /api/health`: **PASS** (`ONLINE | db: CONNECTED`)
- `GET /api/places`: **PASS** (`100` `ACTIVE`, `97` verified images, `99` valid coordinates)
- Custom-origin Haversine ranking (`POST /api/rank`):
  - **Hubballi:** `Siddaroodha Math (3.3 km)`, `Nrupatunga Betta Viewpoint (3.9 km)`, `Magadi Bird Sanctuary (44.8 km)`
  - **Bengaluru:** `Cubbon Park (0.4 km)`, `Tipu Sultan Summer Palace (2.6 km)`, `Bannerghatta Biological Park (19.1 km)`

## Honest Remaining Items
- **3 `ACTIVE` places marked `MISSING_IMAGE`:** `#74 Balmuri & Edmuri Falls`, `#85 Horanadu Annapoorneshwari Temple`, `#96 Someshwara Wildlife Sanctuary` (no exact subject photo found on Wikimedia Commons without risking unrelated/road/signboard photos).
- **1 `ACTIVE` place with `NULL` coordinates:** `#46 Someshwar Beach & Rudra Shila`.
- **Visible browser verification:** Needs a quick manual click-through in a visible Chrome window before the viva (automated checks in this session used headless Chrome CDP & live API tests).

## Verified Backups
- Pre-demo DB backup: `D:\TouristPlaceRanking_backup_20261227_pre_demo\tourist_db1_backup.sql` (`204,760` bytes)
- Full earlier project + DB backup: `D:\TouristPlaceRanking_backup_20261227\`
