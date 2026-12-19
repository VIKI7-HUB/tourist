from __future__ import annotations

import os
import pytest


@pytest.mark.parametrize("route", ["/", "/kiosk", "/place/1", "/login", "/register", "/admin/login", "/health"])
def test_portal_routes_never_return_500_when_core_offline(portal_client, route):
    """Directive 2: Port 8000 must seamlessly serve from local portal_cache.db when Port 5000 is down."""
    resp = portal_client.get(route)
    assert resp.status_code == 200


def test_storefront_cleanliness_hides_raw_scores_on_public_pages(portal_client, monkeypatch):
    """Directive 3: Public storefront must not expose raw composite scores or engine internals."""
    from app.portal.routes import client as portal_engine_client

    monkeypatch.setattr(portal_engine_client, "base_url", "http://127.0.0.1:59999")
    html = portal_client.get("/").get_data(as_text=True)
    assert "composite_score" not in html
    assert "raw_composite_01" not in html
    assert "Offline Cache Mode Active" in html
    assert "Unkal Lake" in html


def test_portal_offline_search_and_kiosk_filtering(portal_client):
    resp = portal_client.get("/?q=temple+hampi")
    assert resp.status_code == 200
    assert "Virupaksha" in resp.get_data(as_text=True)

    kiosk = portal_client.get("/kiosk?category_id=1")
    assert kiosk.status_code == 200
    assert "Gokarna" in kiosk.get_data(as_text=True)


def test_portal_pass_qr_svg_renders(portal_client):
    resp = portal_client.get("/place/1")
    body = resp.get_data(as_text=True)
    assert resp.status_code == 200
    assert "<svg" in body
    assert "Unkal Lake" in body


def test_institutional_anonymity_across_new_services_and_docs():
    """Directive 7: Zero mentions of specific colleges or universities."""
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    scan_dirs = [
        os.path.join(root, "yatra-core-engine"),
        os.path.join(root, "yatra-web-portal"),
        os.path.join(root, "DOC"),
        os.path.join(root, "weeks"),
    ]
    forbidden = ("kle technological", "kletech", "bvb")
    for base in scan_dirs:
        for dirpath, _, filenames in os.walk(base):
            if "instance" in dirpath or "__pycache__" in dirpath:
                continue
            for fn in filenames:
                if fn.endswith((".py", ".html", ".css", ".js", ".md")):
                    content = open(os.path.join(dirpath, fn), "r", encoding="utf-8", errors="ignore").read().lower()
                    for word in forbidden:
                        assert word not in content, f"Institution name '{word}' found in {os.path.join(dirpath, fn)}"
