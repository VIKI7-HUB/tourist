from __future__ import annotations

import hashlib
import pytest


def test_core_health_and_institutional_anonymity(core_client):
    r = core_client.get("/api/v1/health")
    assert r.status_code == 200
    data = r.get_json()
    assert data["status"] == "ONLINE"
    assert data["dataset_size"] == 32
    assert "kle" not in str(data).lower()


def test_categories_and_places_endpoints(core_client):
    assert len(core_client.get("/api/v1/categories").get_json()["categories"]) == 6
    places = core_client.get("/api/v1/places?q=temple+hampi").get_json()["places"]
    assert len(places) == 2
    assert len(core_client.get("/api/v1/places/autocomplete?q=jog").get_json()["suggestions"]) >= 1
    assert core_client.get("/api/v1/places/99999").status_code == 404


@pytest.mark.parametrize("kw,min_hits", [("falls", 4), ("temple hampi", 2), ("lake hubballi", 1), ("wildlife dandeli", 1)])
def test_rank_endpoint_multi_word_queries(core_client, kw, min_hits):
    r = core_client.post("/api/v1/rank", json={"keyword": kw, "top_k": 10})
    assert r.status_code == 200
    results = r.get_json()["results"]
    assert len(results) >= min_hits
    assert all(1.0 <= item["composite_score"] <= 5.0 for item in results)


def test_benchmark_endpoint_parity(core_client):
    r = core_client.get("/api/v1/benchmark?n=500&k=10")
    assert r.status_code == 200
    assert r.get_json()["benchmark_parameters"]["verified_same_top_k"] is True


@pytest.mark.parametrize("member", ["Vivek", "Gouri", "Shrilakshmi"])
def test_team_admin_login_and_invalid_password(core_client, member):
    ok = core_client.post("/api/v1/auth/admin/login", json={"username": member, "password": "WeakTestPass1!"})
    assert ok.status_code == 200
    assert ok.get_json()["username"] == member

    bad = core_client.post("/api/v1/auth/admin/login", json={"username": member, "password": "wrong"})
    assert bad.status_code == 401


def test_admin_unauthorized_access_blocked(core_client):
    for ep in ("/api/v1/admin/overview", "/api/v1/admin/places", "/api/v1/admin/audit-logs", "/api/v1/admin/security", "/api/v1/admin/users"):
        assert core_client.get(ep).status_code == 401


def test_admin_password_strength_hibp_and_rotation(core_app, core_client):
    from app.security import check_breached_hibp, validate_admin_password_strength

    assert validate_admin_password_strength("Short1!")["valid"] is False
    assert validate_admin_password_strength("YatraVivek1234!")["valid"] is False
    assert validate_admin_password_strength("K9$mVz!7qLp#2xRt")["valid"] is True

    pw = "P@ssw0rd!2024Strong"
    sha1 = hashlib.sha1(pw.encode()).hexdigest().upper()
    captured = []

    def mock_open(url):
        captured.append(url)
        return f"{sha1[5:]}:15\n"

    res = check_breached_hibp(pw, opener=mock_open)
    assert captured[0].endswith(sha1[:5])
    assert res["breached"] is True
    assert check_breached_hibp(pw, opener=lambda _: (_ for _ in ()).throw(RuntimeError("offline")))["offline"] is True

    tok = core_client.post("/api/v1/auth/admin/login", json={"username": "Vivek", "password": "WeakTestPass1!"}).get_json()["token"]
    cp = core_client.post(
        "/api/v1/admin/change-password",
        headers={"Authorization": f"Bearer {tok}"},
        json={"current_password": "WeakTestPass1!", "new_password": "K9$mVz!7qLp#2xRt", "confirm_password": "K9$mVz!7qLp#2xRt"},
    )
    assert cp.status_code == 200
    new_tok = cp.get_json()["token"]
    assert core_client.get("/api/v1/auth/admin/session", headers={"Authorization": f"Bearer {tok}"}).status_code == 401
    assert core_client.get("/api/v1/auth/admin/session", headers={"Authorization": f"Bearer {new_tok}"}).status_code == 200


def test_admin_crud_weights_and_export(core_client):
    tok = core_client.post("/api/v1/auth/admin/login", json={"username": "Gouri", "password": "K9$mVz!7qLp#2xRt"}).get_json()["token"]
    hdr = {"Authorization": f"Bearer {tok}"}

    created = core_client.post("/api/v1/admin/places", headers=hdr, json={"place_name": "Kappatagudda", "city": "Gadag", "category_id": 6, "rating": 4.5})
    assert created.status_code == 201
    pid = created.get_json()["place"]["place_id"]

    assert core_client.patch(f"/api/v1/admin/places/{pid}", headers=hdr, json={"rating": 4.8}).status_code == 200
    assert core_client.delete(f"/api/v1/admin/places/{pid}?hard=true", headers=hdr).status_code == 200
    assert core_client.get("/api/v1/admin/export?format=csv", headers=hdr).status_code == 200


def test_user_register_login_favorites_and_prefs(core_client):
    reg = core_client.post("/api/v1/users/register", json={"name": "Ananya", "email": "ananya@test.com", "password": "UserPass123", "confirm_password": "UserPass123"})
    assert reg.status_code == 201
    tok = reg.get_json()["token"]
    hdr = {"Authorization": f"Bearer {tok}"}

    fav = core_client.post("/api/v1/users/favorites/toggle", headers=hdr, json={"place_id": 1})
    assert fav.status_code == 200 and fav.get_json()["favorited"] is True
    upd = core_client.patch("/api/v1/users/me", headers=hdr, json={"preferences": {"category_id": 3, "max_budget": 100}})
    assert upd.status_code == 200 and upd.get_json()["user"]["preferences"]["category_id"] == 3
