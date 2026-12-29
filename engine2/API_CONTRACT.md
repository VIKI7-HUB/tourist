# Engine 2 ↔ Engine 3 API contract

The running integration service is the root Node.js `server.js`. It listens on port `5000`; Engine 3 should use `http://localhost:5000`.

## Routes

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/health` | Engine status, MySQL connection status, catalogue count |
| GET | `/api/categories` | `{ "categories": [{"category_id": 1, "category_name": "Beach"}] }` |
| GET | `/api/places?active=true` | `{ "count": 34, "places": [...] }` |
| GET | `/api/places/autocomplete?q=ham` | `{ "suggestions": [...] }` |
| POST | `/api/rank` | `{ "metadata": {...}, "results": [...] }` |
| GET | `/api/audit-logs?limit=100` | `{ "count": n, "audit_logs": [...] }` |

## Ranking request

```json
{
  "keyword": "falls",
  "category_id": 3,
  "max_budget": 100,
  "max_distance": -1,
  "min_rating": 4,
  "top_k": 500,
  "sort_by": "score"
}
```


