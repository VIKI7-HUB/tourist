from __future__ import annotations

import os
import requests

from app.models import CachedCategory, CachedPlace, portal_db


class EngineClient:
    """
    Resilient HTTP Client SDK with Automatic Zero-Downtime Offline Failover.
    Guarantees Port 8000 never crashes with HTTP 500 if Port 5000 is stopped.
    """

    def __init__(self, base_url: str | None = None, timeout: float = 2.5):
        self.base_url = (base_url or os.environ.get("CORE_ENGINE_URL", "http://localhost:5000")).rstrip("/")
        self.timeout = timeout

    def health_check(self) -> dict:
        try:
            r = requests.get(f"{self.base_url}/api/v1/health", timeout=1.0)
            if r.status_code == 200:
                data = r.json()
                data["engine_status"] = "online"
                return data
        except Exception:
            pass
        return {"status": "OFFLINE", "engine_status": "offline", "database": "LOCAL_CACHE"}

    def _request(self, method: str, endpoint: str, payload: dict | None = None, token: str | None = None) -> tuple[int, dict]:
        url = f"{self.base_url}/api/v1/{endpoint.lstrip('/')}"
        headers = {"Accept": "application/json"}
        if payload is not None:
            headers["Content-Type"] = "application/json"
        if token:
            headers["Authorization"] = f"Bearer {token}"
        resp = requests.request(method, url, json=payload, headers=headers, timeout=self.timeout)
        try:
            data = resp.json()
        except Exception:
            data = {"message": resp.text}
        return resp.status_code, data

    def get_categories(self) -> tuple[list[dict], str]:
        try:
            code, data = self._request("GET", "categories")
            if code == 200 and isinstance(data.get("categories"), list):
                self._sync_categories(data["categories"])
                return data["categories"], "online"
        except Exception:
            pass
        return [c.to_dict() for c in CachedCategory.query.order_by(CachedCategory.category_id.asc()).all()], "offline"

    def search_places(
        self,
        keyword: str = "",
        category_id: int = 0,
        city: str = "",
        max_budget: float = -1.0,
        min_rating: float = 0.0,
        sort_by: str = "score",
    ) -> tuple[list[dict], str]:
        try:
            payload = {
                "keyword": keyword,
                "category_id": category_id,
                "city": city,
                "max_budget": max_budget,
                "min_rating": min_rating,
                "sort_by": sort_by,
                "top_k": 50,
            }
            code, data = self._request("POST", "rank", payload=payload)
            if code == 200 and isinstance(data.get("results"), list):
                if not keyword and category_id == 0 and not city and max_budget < 0 and min_rating == 0:
                    self._sync_places(data["results"])
                return data["results"], "online"
        except Exception:
            pass

        # Resilient offline fallback via local portal_cache.db
        all_cached = [p.to_dict() for p in CachedPlace.query.filter_by(status="ACTIVE").all()]
        tokens = [t for t in keyword.strip().lower().split() if t]
        filtered = []
        for p in all_cached:
            if category_id and int(p["category_id"]) != int(category_id):
                continue
            if city and p["city"].lower() != city.strip().lower():
                continue
            if max_budget >= 0 and p["entry_fee"] > max_budget:
                continue
            if p["rating"] < min_rating:
                continue
            if tokens:
                hay = f"{p['place_name']} {p['city']} {p['category_name']} {p['description']}".lower()
                if not all(t in hay for t in tokens):
                    continue
            filtered.append(p)
        filtered.sort(key=lambda x: (-x["rating"], -x["popularity"], x["place_name"].lower()))
        return filtered, "offline"

    def get_place(self, place_id: int) -> tuple[dict | None, str]:
        try:
            code, data = self._request("GET", f"places/{place_id}")
            if code == 200 and data.get("place"):
                return data["place"], "online"
        except Exception:
            pass
        cached = CachedPlace.query.filter_by(place_id=place_id, status="ACTIVE").first()
        return (cached.to_dict() if cached else None), "offline"

    def proxy(self, method: str, endpoint: str, payload: dict | None = None, token: str | None = None) -> tuple[int, dict]:
        try:
            return self._request(method, endpoint, payload=payload, token=token)
        except Exception:
            return 503, {"error": "Core Engine microservice is currently offline."}

    def _sync_categories(self, categories: list[dict]) -> None:
        try:
            for c in categories:
                existing = portal_db.session.get(CachedCategory, int(c["category_id"]))
                if existing:
                    existing.category_name = c["category_name"]
                else:
                    portal_db.session.add(CachedCategory(category_id=int(c["category_id"]), category_name=c["category_name"]))
            portal_db.session.commit()
        except Exception:
            portal_db.session.rollback()

    def _sync_places(self, places: list[dict]) -> None:
        try:
            for p in places:
                pid = int(p["place_id"])
                existing = portal_db.session.get(CachedPlace, pid)
                if existing:
                    existing.place_name = p["place_name"]
                    existing.city = p["city"]
                    existing.state = p.get("state", "Karnataka")
                    existing.category_id = int(p.get("category_id", 3))
                    existing.category_name = p.get("category_name", "Nature")
                    existing.entry_fee = float(p.get("entry_fee", 0.0))
                    existing.distance_km = p.get("distance_km")
                    existing.rating = float(p.get("rating", 4.0))
                    existing.popularity = int(p.get("popularity", 75))
                    existing.description = p.get("description", "")
                    existing.best_time_to_visit = p.get("best_time_to_visit", "October to March")
                    existing.image_url = p.get("image_url")
                    existing.status = p.get("status", "ACTIVE")
                else:
                    portal_db.session.add(
                        CachedPlace(
                            place_id=pid,
                            place_name=p["place_name"],
                            city=p["city"],
                            state=p.get("state", "Karnataka"),
                            category_id=int(p.get("category_id", 3)),
                            category_name=p.get("category_name", "Nature"),
                            entry_fee=float(p.get("entry_fee", 0.0)),
                            distance_km=p.get("distance_km"),
                            rating=float(p.get("rating", 4.0)),
                            popularity=int(p.get("popularity", 75)),
                            description=p.get("description", ""),
                            best_time_to_visit=p.get("best_time_to_visit", "October to March"),
                            image_url=p.get("image_url"),
                            status=p.get("status", "ACTIVE"),
                        )
                    )
            portal_db.session.commit()
        except Exception:
            portal_db.session.rollback()
