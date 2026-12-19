# Independent Developer Execution Guide — YATRA

## 1. Port Bindings
- **Service 2 (`yatra-core-engine`):** `http://localhost:5000` (API prefix `/api/v1`)
- **Service 1 (`yatra-web-portal`):** `http://localhost:8000`

## 2. Environment Setup & One-Command Launch
```powershell
# Start both decoupled Flask microservices
.\start_all.ps1

# Run full 120+ automated pytest suite
.\test_all.ps1

# Stop both microservices cleanly
.\stop_all.ps1
```
*(Linux/macOS equivalents `./start_all.sh`, `./test_all.sh`, `./stop_all.sh` are also provided.)*

## 3. Demo Credentials
- **Team Admins (`/admin/login`):** Select **Vivek**, **Gouri**, or **Shrilakshmi** (initial password from `YATRA_ADMIN_PASSWORD` / `ADMIN_PASSWORD` env var).
- **Demo Traveler (`/login`):** `traveler@yatra.local` / `Traveler123` (or register a new account at `/register`).

## 4. 6-Step Viva Demonstration Script
1. Open `http://localhost:8000` and search `"temple hampi"` — show clean storefront cards without raw engine telemetry.
2. Open `http://localhost:8000/kiosk` — demonstrate the public touch-friendly terminal and print pass at `/place/<id>`.
3. Sign in as a traveler, save a favorite, and show persistence in `/dashboard`.
4. Stop Port `5000` (or test offline) and reload `http://localhost:8000` — prove zero HTTP 500 errors via `Offline Cache Mode Active`.
5. Restart Port `5000`, sign in at `/admin/login` as **Vivek**, **Gouri**, or **Shrilakshmi**, inspect **Ranking Weights**, **Security**, and **Audit Logs**.
6. Run `.\test_all.ps1` to demonstrate all 120+ automated tests passing.

## 5. Troubleshooting
- **Port already in use:** Run `.\stop_all.ps1` before `.\start_all.ps1`.
- **Re-seed databases:** Run `python yatra-core-engine/seed.py` and `python yatra-web-portal/seed.py`.
