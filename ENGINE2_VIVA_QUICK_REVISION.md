# YATRA – Engine 2 Viva Quick Revision

1. **What is Engine 2?**  
   Engine 2 is the Node.js backend layer of YATRA (port `5000`). It handles REST APIs, multi-word search, filtering, weighted ranking with a custom Max-Heap, authentication, and MySQL/JSON data access.

2. **Which language did we use?**  
   JavaScript (Node.js runtime).

3. **Which framework did we use?**  
   No web framework (Express.js is **not** used). We built the REST server directly using Node.js's built-in `node:http` module.

4. **Which APIs did we create?**  
   Internal REST APIs: `GET /api/health`, `GET /api/categories`, `GET /api/places`, `GET /api/places/search`, `GET /api/places/autocomplete`, `POST /api/rank`, `GET /api/benchmark`, Admin auth/CRUD (`/auth/login`, `/auth/logout`, `/auth/session`, `/admin/places`, `/api/audit-logs`), and User auth/favorites (`/api/users/register`, `/api/users/login`, `/api/users/me`, `/api/users/favorites/toggle`).

5. **Which external API keys did we use?**  
   **None.** Engine 2 uses zero external API keys and zero third-party APIs; all search and ranking endpoints are built internally.

6. **How does search work?**  
   `matchesKeyword()` trims and lowercases the query, splits it into words, and checks that **every** word appears in the place's `place_name`, `city`, `category_name`, or `description` (case-insensitive AND-token matching).

7. **How does ranking work?**  
   Each eligible `ACTIVE` place first gets a 0–1 weighted score:  
   `0.40 × (rating/5) + 0.30 × (popularity/100) + 0.20 × categoryMatch + 0.10 × (1 - distance_km/500) + 0.00 × costScore`,  
   which is then converted to a **1–5 scale** via `1 + (compositeScore × 4)` (e.g., `0.88` becomes `4.52 / 5`).  
   Ties break deterministically by rounded score, then rating, popularity, and alphabetical name.

8. **Which data structure did we use?**  
   A hand-built binary Max-Heap (`CustomMaxHeap` in `engine2_core.js`).

9. **Why did we use a heap?**  
   Building the heap with Floyd's algorithm takes $O(N)$ and extracting only the top $K$ places takes $O(K \log N)$, which is faster than sorting all $N$ places in $O(N \log N)$ when $K \ll N$.

10. **How does Engine 2 connect to MySQL?**  
    Through `backend_db_connection.js` using the `mysql2/promise` connection pool targeting database `tourist_db1`, with parameterized `?` queries (`pool.execute`) to prevent SQL injection.

11. **What happens if MySQL is offline?**  
    Engine 2 catches the DB connection error and seamlessly switches to its in-memory JSON fallback (`places_seed.json`, 34 places), running the exact same `rankPlaces()` logic.

12. **How did we secure the backend?**  
    - `ADMIN_PASSWORD` loaded from `.env` (no hardcoded password) and compared with `crypto.timingSafeEqual`.  
    - User passwords hashed with `crypto.scryptSync` + random 16-byte salt.  
    - Bearer token checks on admin and user routes, parameterized SQL queries, 64 KB body limit, and strict input range validation.

13. **How does Engine 2 communicate with Engine 3?**  
    Engine 3 (`http://localhost:8000`) sends HTTP requests (`fetch()`) with JSON payloads to Engine 2 (`http://localhost:5000`) using CORS headers, and Engine 2 responds with JSON (`results` + `metadata`).
