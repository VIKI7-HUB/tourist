# YATRA — Tourist Place Search & Ranking System

**Theme 2: Search and Ranking System** (KLE Technological University, Hubballi — BCA Mini-Project)

YATRA is a 3-engine full-stack web application for discovering, filtering, ranking, and managing **34 Karnataka tourist destinations** across **6 categories** (Beach, Historical, Nature, Temple, Wildlife, Hill Station).

---

## Architecture (SQL-Only)

- **Engine 1 — Database (`tourist_db1`, MySQL 8+/9+):**
  - Relational tables: `categories1`, `tourist_places` (with v2 metadata & verified image URLs), `ranking_config` (8-factor weights with `CHECK` constraints), `users`, `user_favorites`, `admin_security_store`, `ranking_events`, and `tourist_places_audit_log` (with triggers).
- **Engine 2 — Backend & Ranking API (`engine2/server.js`, Node.js HTTP on port `5000`):**
  - Pure SQL-only persistence (`mysql2`), no runtime JSON stores.
  - **Ranking Engine v2** (`engine2/ranking/`): BM25 text relevance, Bayesian rating, log-scaled popularity, budget fit, Haversine + exponential distance decay, category preference boost, season match, opt-in personalisation, `CustomMaxHeap` top-K selection, and deterministic MMR diversity re-ranking.
  - Team admin authentication (`scrypt`, strength validation, HIBP k-anonymity check, rate limiting) & user accounts/favorites.
  - Score scale: **1–5** (`finalScore = 1 + composite * 4`).
- **Engine 3 — Frontend & Admin Portal (`engine3/portal_server.py`, Flask on port `8000`):**
  - Public user site (`/`) with search, autocomplete, strict filters, expandable **"Why this?"** ranking explanations, map view, favorites, and scroll-triggered go-to-top button.
  - Dedicated Admin Login (`/admin`) and redesigned sidebar **Admin Dashboard** (`/admin/dashboard`) for managing destinations, images, travelers, live 8-factor ranking weights, audit logs, and security.

---

## First-Time Setup

### 1. Prerequisites
- **Node.js** 18+
- **Python** 3.10+ (`flask`, `requests`)
- **MySQL** 8.0+ / 9.0+ running locally

### 2. Configure Environment Variables
```powershell
cd engine2
Copy-Item .env.example .env
```
Edit `engine2/.env` with your local MySQL credentials and a strong `ADMIN_PASSWORD`. Never commit `.env`.

### 3. Install Dependencies & Migrate Database
```powershell
cd engine2
npm install
node migrate_sql.js
```
`migrate_sql.js` creates `tourist_db1`, installs triggers and constraints, upgrades `tourist_places` and `ranking_config` to v2, and creates `users`, `user_favorites`, `ranking_events`, and `admin_security_store`.

---

## Running the Project

### Start Engine 2 (Backend — Port 5000)
```powershell
cd engine2
npm start
```
Verify: `http://localhost:5000/api/health` → reports `ONLINE` and `database: CONNECTED`.

### Start Engine 3 (Frontend & Admin Portal — Port 8000)
In a second terminal:
```powershell
cd engine3
python portal_server.py
```
- **User Home Page:** `http://localhost:8000/`
- **Admin Login:** `http://localhost:8000/admin` → redirects to `/admin/dashboard`

---

## Testing & Evaluation

```powershell
cd engine2
npm run check   # Syntax checks
npm test        # Unit, API, security, and Ranking v2 tests
npm run eval    # Precision@K, NDCG@K, and CTR (Legacy vs v2)
```

---

## Documentation
- [HOW_RANKING_WORKS.md](HOW_RANKING_WORKS.md) — Ranking v2 architecture, formulas, and worked Beach example for viva.
- [CHANGELOG.md](CHANGELOG.md) — Summary of v2 ranking and architecture changes.
- [ENGINE2_COMPLETE_DOCUMENTATION.md](ENGINE2_COMPLETE_DOCUMENTATION.md) — Detailed Engine 2 technical reference.
