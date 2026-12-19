# Engine 3 Work Log

## 2026-11-23

- **100vh Fullscreen Background Video Hero & Centered Typography**:
  - Implemented 100vh full-viewport looping background video matching the official `karnatakatourism.org` hero:
    - Background video element playing `Karnataka_Tourism_Banner_desktop.mp4` / `tablet.mp4` with `autoplay`, `muted`, `loop`, and `playsinline`.
    - Subtle dark vignette gradient overlay for high text contrast.
  - Formatted the center hero content to match the user's reference screen photo:
    - Spaced header eyebrow: `K A R N A T A K A` (8px letter-spacing).
    - Large serif display title: `One State, Many Worlds` with flowing italic serif.
    - Green emerald pill CTA button: `Explore itineraries around you ➔` (smooth scrolls down to search).
    - Frosted-glass secondary chips: `What's trending?`, `Explore Karnataka`, `Ranking algorithm`.
    - Subtle bottom bounce indicator arrow prompting user to scroll down.
  - Positioned all other functional pages and sections down below the video hero:
    - Overview strip with Theme 2 description and the 4 metric boxes (34 Destinations, 6 Categories, O(N) Max-Heap, 100% Deterministic).
    - Search & Filter Console with live autocomplete, quick category chips, and numeric budget/rating filters.
    - Ranked destinations cards grid with score progress bars and travel guide details modal.
    - 4-Engine architectural explanation section and footer.
  - Preserved all original project names (`yatra.`) with zero password leaks.
  - Verified syntax with `node --check app.js` and confirmed HTTP 200 on port 8000. All backend test groups passing (6/6).


- **Interactive Karnataka Tourism Map & Hero Overhaul**:
  - Replaced flat CSS hill graphic with an interactive vector map of Karnataka state.
  - Implemented Hubballi Central Base Station (0 km origin) with an active pulsing radar beacon and proximity rings (100 km, 200 km, 300 km) visually representing the Max-Heap proximity scoring formula.
  - Added geographic destination pins with distances: Hampi (165 km), Badami (105 km), Gokarna (150 km), Murudeshwar (185 km), Jog Falls (160 km), Chikmagalur (220 km), Coorg (320 km), Mysuru (340 km), and Bijapur Gol Gumbaz (195 km).
  - Attached interactive click triggers to map destination nodes: clicking any city pin instantly searches and filters destinations.
  - Added floating glassmorphism title badge and color-coded category legend (Origin, Heritage, Coast, Nature).
- **UI Overhaul & Travel Guide Integration**:
  - Removed internal mathematical Max-Heap normalization breakdown tables (`Normalized rating`, `Weighted proximity`, etc.) and raw formulas from the destination preview modal as per UI design review.
  - Added authentic, rich travel guide details to the place modal:
    - **Highlights & Key Experiences**: Curated landmarks, architectural features, and must-do activities for destinations across Karnataka (Hampi, Badami, Coorg, Gokarna, Jog Falls, Murudeshwar, Belur, etc.).
    - **Visiting Timings**: Specific opening hours, evening illumination, and prayer timings.
    - **Ideal Visit Duration**: Recommended time to explore (e.g., 2–3 hours, half-day, full-day).
    - **How to Reach & Transit**: Specific rail junctions, road routes, and distance guides from Hubballi.
    - **Travel Tips & Advice**: Practical local tips regarding dress codes, footwear, photography, and ideal times to visit.
  - Added robust contextual fallback generator for any custom destination added via the Admin panel based on category and region.
  - Redesigned place dialog and guide cards with clean cards, icons, and responsive two-column grid.
  - Updated card action button to "View Details →" for a cleaner, polished user experience.
  - Eliminated password leaks and placeholder hints from the Admin access modal.
  - Verified syntax with `node --check app.js` and confirmed live frontend rendering on port 8000.

## 2026-11-20

- Confirmed the project theme is Theme 2 — Search and Ranking System from the orientation deck; Engine 2 owns Logic & Rule, and Engine 3 owns Interface & Access.
- Connected Engine 3 to the Node API in the teammate ZIP: `/api/rank`, `/api/categories`, `/api/places`, and `/api/places/autocomplete` on port 5000.
- Adapted Engine 2's `composite_score`, `breakdown`, `category_name`, `metadata`, and `weights_applied` response fields for the existing cards and detail dialog.
- Added server autocomplete suggestions and mapped the sort control to the supported score, rating, popularity, fee, and distance modes.
- Disabled catalogue login/edit actions because the supplied API has no authenticated admin routes; the UI must not write through its unprotected routes.
- Documented current integration limits: the Engine 2 server uses in-memory sample data and doesn't connect to the SQL database; city and strict category filters are applied in the UI because the rank route doesn't accept them.
- Validation issue found in Engine 2's server: invalid numeric budget, distance, and minimum-rating strings can bypass current checks. Reported as an Engine 2 follow-up; no backend file was changed from this frontend task.
- Removed stale instructions for an older mock API; the only supported live integration for this build is the teammate's Engine 2 Node API.
- Passed `node --check app.js` and `git diff --check`. Smoke-checked the supplied Engine 2 Node server's health, categories, places, autocomplete, ranking, budget and rating filters.
- Could not complete a browser visual check in this environment because the browser sandbox rejects the local Windows drive path; the interface still needs a local browser run alongside Engine 2.
- Published Engine 3 to `https://github.com/VIKI7-HUB/engine-3-.git` on `main` in commit `ffbb603`.

## 2026-11-12

- Built the responsive tourist-place search interface, filters, ranked result cards, and place-details preview.
- Added photo thumbnails to place cards and suggestions, with a larger preview and image-source attribution.
- Added the 34-place preview catalogue so the interface can be shown before the Engine 2 API is ready.
- Issue: several destination photos were missing because the Commons search included too many required terms. Updated it to search the landmark name first and retry with the city; changed the cache version so old misses are not reused.
- Backend integration remains pending until the Engine 2 API is available.
- Git update: the original front-end commit `4237fb7` was pushed under the wrong engine folder name; this change moves the front end to `engine3/` to match the orientation deck.

## 2026-11-14

### Work completed

- Removed browser-side score calculation and local sorting from the API-failure path. Preview data is labelled and displays no ranking score; score components appear only when supplied by the API.
- Added a 50-result threshold notice and zero-result suggestions drawn from the current city and category options.
- Added a dependency-free Node mock for the agreed search, options, admin login/session/logout, and catalogue routes. Documented its fixed demo password/token and non-ranking limitations.
- Added explicit sign-out and user messages when admin requests receive HTTP 401 or 403.
- Made preferred-category filtering work in the offline preview catalogue; disabled result sorting in preview mode so the browser does not impersonate Engine 2's ordering.

### Issues found and fixes

- The preview fallback was calculating scores and sorting in the browser. It now only filters sample catalogue rows and does not claim to rank them.
- The no-results UI had no alternatives, and the current options contract provides city/category values without coordinates. The UI now offers available locations and categories without describing them as geographically nearby.
- The previous suggestion renderer attached the same selection handler twice. It now attaches one handler per rendered suggestion.
- The mock's CORS preflight used a JSON response with HTTP 204. It now returns an empty 204 response, and the explainer copy makes clear that ranking signals appear only when Engine 2 supplies them.
- Offline preferred-category selection previously had no effect. It now filters the sample catalogue, while sorting remains an Engine 2 responsibility and is visibly disabled in preview mode.

### Still blocked on Engine 2

- Real score values, score components, API order, and alternate sorts must come from Engine 2. The mock uses fixed sample values only and is not production authentication or ranking.
- The agreed API still needs the Engine 2 implementation before live database integration can be verified.

### Checks

- Passed Node syntax checks for `app.js` and `mock/server.js`, `git diff --check`, and in-process mock-handler checks for options, all filters and sorts, zero results, preflight, invalid credentials, and admin session lifecycle.
- Issue: the Windows sandbox denied loopback socket access, so browser-to-mock integration and the 390px viewport check could not be completed here. The HTTP handler was exercised in-process instead; repeat the browser checks on the development machine.

## Daily update template

## 2026-11-21
- Work completed: Aligned Engine 3's place detail score labels and API contract with Engine 2's active MySQL ranking profile, including the optional cost component.
- Issue/error and how it was fixed: Engine 1's latest schema includes a cost factor, while the frontend label map had no cost label. Added the affordability labels and documented the current default profile.
- Commit/push: Local changes only; not pushed.

## 2026-11-21 (local run)
- Work completed: Added an optional `?api=` URL parameter so the frontend can target a local Engine 2 port when the default port is occupied.
- Issue/error and how it was fixed: Port 5000 was unavailable in this run; the app can now use Engine 2 on port 5051 for local preview.
- Commit/push: Local changes only; not pushed.

Copy this section for each new work day and fill in the details before committing and pushing:

```text
## YYYY-MM-DD
- Work completed:
- Issue/error and how it was fixed:
- Commit/push:
```
