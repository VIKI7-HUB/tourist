# YATRA — Tomorrow's College Demo Checklist

## Pre-Demo Setup (5 Minutes Before)
- [ ] WAMP Server icon is **green** (`wampmysqld64` running).
- [ ] Engine 2 running (`node server.js` → `CONNECTED to tourist_db1`).
- [ ] Engine 3 running (`portal_server.py` → `http://localhost:8000/`).
- [ ] Open `http://localhost:8000/` in Chrome and refresh once so assets cache.
- [ ] Open MySQL Workbench connected to `tourist_db1` on a second tab.

## Live Demo Sequence
1. **Home & Transparent Navbar:** Show Karnataka hero page and smooth scroll to search panel.
2. **Search & Filters:** Search `hampi` / `falls`, apply category/budget/rating filters.
3. **Dynamic Starting Location (Haversine):** Switch **Hubballi** → **Bengaluru** (`Cubbon Park 0.4 km` jumps to top!) → **Mysuru**.
4. **Explainability:** Click **`Why this?`** on a ranked card to show the 8-factor contribution table and `1–5` score.
5. **Interactive Map:** Scroll to **Karnataka Live Map** showing pins across Karnataka.
6. **User Flow:** Register/login, toggle a Favorite, view Preferences, and confirm Logout modal.
7. **Admin Portal (`/admin`):** Sign in, show Overview (`100` active, `6` categories), Ranking Weights (`1.00 / 1.00`), Media & Images, Audit Logs, Security, and Logout Confirmation modal.
8. **MySQL Proof (Workbench):** Run `SELECT COUNT(*) FROM tourist_places;`, `SELECT * FROM vw_itinerary_details LIMIT 10;`, and `SELECT * FROM tourist_places_audit_log ORDER BY audit_id DESC LIMIT 5;`.
9. **Backup Docs:** Keep [YATRA_Mini_Project_Report.pdf](file:///D:/TouristPlaceRanking/YATRA_Mini_Project_Report.pdf) and [IMAGE_COVERAGE_AUDIT.md](file:///D:/TouristPlaceRanking/IMAGE_COVERAGE_AUDIT.md) open for quick reference.
