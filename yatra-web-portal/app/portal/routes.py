from __future__ import annotations

from flask import Blueprint, Response, flash, jsonify, redirect, render_template, request, session, url_for

from app.engine_client import EngineClient

portal_bp = Blueprint("portal", __name__)
client = EngineClient()


def _public_sanitize(place: dict) -> dict:
    """Directive 3: Strip internal engine telemetry and raw composite scores from public storefront views."""
    clean = dict(place)
    clean.pop("composite_score", None)
    clean.pop("raw_composite_01", None)
    clean.pop("breakdown", None)
    clean.pop("created_at_epoch", None)
    return clean


def _build_qr_svg(text: str) -> str:
    """Deterministic lightweight SVG verification badge/QR-style grid (zero external deps)."""
    bits = []
    h = 2166136261
    for ch in text:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    size = 9
    rects = []
    for r in range(size):
        for c in range(size):
            if (r < 3 and c < 3) or (r < 3 and c >= size - 3) or (r >= size - 3 and c < 3):
                on = (r in (0, 2) or c in (0, 2) or (r == 1 and c == 1) or (r == 1 and c == size - 2) or (r == size - 2 and c == 1))
            else:
                h = ((h ^ (r * 31 + c * 17)) * 16777619) & 0xFFFFFFFF
                on = (h % 2) == 0
            if on:
                rects.append(f'<rect x="{c * 10 + 5}" y="{r * 10 + 5}" width="8" height="8" rx="1.5" fill="#e8e8f0"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="96" height="96" aria-label="Destination Pass Code"><rect width="100" height="100" rx="8" fill="#12121a" stroke="#2a2a3a"/>{"".join(rects)}</svg>'


@portal_bp.route("/health")
def portal_health():
    eng = client.health_check()
    return jsonify({"service": "yatra-web-portal", "port": 8000, "status": "ONLINE", "core_engine": eng["engine_status"]})


@portal_bp.route("/")
def index():
    q = str(request.args.get("q") or "").strip()
    city = str(request.args.get("city") or "").strip()
    cat_raw = request.args.get("category_id") or "0"
    budget_raw = request.args.get("max_budget") or ""
    rating_raw = request.args.get("min_rating") or "0"

    cat_id = int(cat_raw) if str(cat_raw).isdigit() else 0
    max_budget = float(budget_raw) if budget_raw not in ("", None) else -1.0
    min_rating = float(rating_raw) if rating_raw not in ("", None) else 0.0

    categories, cat_mode = client.get_categories()
    places, search_mode = client.search_places(
        keyword=q,
        category_id=cat_id,
        city=city,
        max_budget=max_budget,
        min_rating=min_rating,
    )
    sanitized = [_public_sanitize(p) for p in places]
    cities = sorted({p["city"] for p in sanitized if p.get("city")})

    user = session.get("user_profile")
    fav_ids = set(user.get("favorites", [])) if isinstance(user, dict) else set()
    if session.get("user_token") and q:
        client.proxy("PATCH", "users/me", payload={"recent_search": q}, token=session["user_token"])

    return render_template(
        "index.html",
        places=sanitized,
        categories=categories,
        cities=cities,
        q=q,
        selected_city=city,
        selected_category=cat_id,
        selected_budget=budget_raw,
        selected_rating=rating_raw,
        engine_mode="online" if search_mode == "online" and cat_mode == "online" else "offline",
        fav_ids=fav_ids,
        user=user,
    )


@portal_bp.route("/place/<int:place_id>")
def place_detail(place_id: int):
    place, mode = client.get_place(place_id)
    if not place:
        flash("Destination not found.", "warning")
        return redirect(url_for("portal.index"))
    clean = _public_sanitize(place)
    qr_svg = _build_qr_svg(f"YATRA-{clean['place_id']}-{clean['place_name']}")
    user = session.get("user_profile")
    fav_ids = set(user.get("favorites", [])) if isinstance(user, dict) else set()
    return render_template("pass.html", place=clean, qr_svg=qr_svg, engine_mode=mode, fav_ids=fav_ids, user=user)

#pandding
@portal_bp.route("/kiosk")
def kiosk():
    q = str(request.args.get("q") or "").strip()
    cat_raw = request.args.get("category_id") or "0"
    cat_id = int(cat_raw) if str(cat_raw).isdigit() else 0
    categories, _ = client.get_categories()
    places, mode = client.search_places(keyword=q, category_id=cat_id)
    return render_template(
        "kiosk.html",
        places=[_public_sanitize(p) for p in places[:12]],
        categories=categories,
        q=q,
        selected_category=cat_id,
        engine_mode=mode,
    )


@portal_bp.route("/login", methods=["GET", "POST"])
def user_login():
    if request.method == "POST":
        code, data = client.proxy(
            "POST",
            "users/login",
            payload={"email": request.form.get("email"), "password": request.form.get("password")},
        )
        if code == 200 and data.get("token"):
            session["user_token"] = data["token"]
            session["user_profile"] = data["user"]
            flash(f"Welcome back, {data['user']['name']}!", "success")
            return redirect(url_for("portal.user_dashboard"))
        flash(data.get("message") or data.get("error") or "Login failed.", "danger")
    return render_template("login.html")


@portal_bp.route("/register", methods=["GET", "POST"])
def user_register():
    if request.method == "POST":
        code, data = client.proxy(
            "POST",
            "users/register",
            payload={
                "name": request.form.get("name"),
                "email": request.form.get("email"),
                "city": request.form.get("city"),
                "password": request.form.get("password"),
                "confirm_password": request.form.get("confirm_password"),
            },
        )
        if code == 201 and data.get("token"):
            session["user_token"] = data["token"]
            session["user_profile"] = data["user"]
            flash("Account created successfully!", "success")
            return redirect(url_for("portal.user_dashboard"))
        flash(data.get("message") or data.get("error") or "Registration failed.", "danger")
    return render_template("register.html")


@portal_bp.route("/logout")
def user_logout():
    tok = session.pop("user_token", None)
    session.pop("user_profile", None)
    if tok:
        client.proxy("POST", "users/logout", token=tok)
    flash("Signed out.", "info")
    return redirect(url_for("portal.index"))


@portal_bp.route("/dashboard", methods=["GET", "POST"])
def user_dashboard():
    tok = session.get("user_token")
    if not tok:
        return redirect(url_for("portal.user_login"))
    if request.method == "POST":
        max_b = request.form.get("pref_budget")
        min_r = request.form.get("pref_rating")
        max_d = request.form.get("pref_distance")
        code, data = client.proxy(
            "PATCH",
            "users/me",
            payload={
                "name": request.form.get("name"),
                "city": request.form.get("city"),
                "phone": request.form.get("phone"),
                "preferences": {
                    "category_id": int(request.form.get("pref_category") or 0),
                    "max_budget": float(max_b) if max_b not in ("", None) else -1.0,
                    "min_rating": float(min_r) if min_r not in ("", None) else 0.0,
                    "max_distance": float(max_d) if max_d not in ("", None) else -1.0,
                },
            },
            token=tok,
        )
        if code == 200 and data.get("user"):
            session["user_profile"] = data["user"]
            flash("Profile & preferences saved.", "success")
        else:
            flash(data.get("message") or "Could not save profile.", "danger")

    code, me = client.proxy("GET", "users/me", token=tok)
    if code == 200 and me.get("user"):
        session["user_profile"] = me["user"]
    user = session.get("user_profile") or {}
    categories, _ = client.get_categories()
    all_places, _ = client.search_places()
    fav_set = set(user.get("favorites", []))
    fav_places = [_public_sanitize(p) for p in all_places if p["place_id"] in fav_set]
    return render_template("dashboard.html", user=user, categories=categories, fav_places=fav_places)


@portal_bp.route("/favorites/toggle/<int:place_id>", methods=["POST"])
def toggle_favorite(place_id: int):
    tok = session.get("user_token")
    if not tok:
        flash("Please sign in to save favorite destinations.", "warning")
        return redirect(url_for("portal.user_login"))
    code, data = client.proxy("POST", "users/favorites/toggle", payload={"place_id": place_id}, token=tok)
    if code == 200 and isinstance(session.get("user_profile"), dict):
        prof = dict(session["user_profile"])
        prof["favorites"] = data.get("favorites", [])
        session["user_profile"] = prof
    return redirect(request.referrer or url_for("portal.index"))


# ==============================================================================
# ADMIN PORTAL (Engine telemetry, 1-5 scores, weight calibrator & security)
# ==============================================================================
@portal_bp.route("/admin/login", methods=["GET", "POST"])
def admin_login():
    if request.method == "POST":
        code, data = client.proxy(
            "POST",
            "auth/admin/login",
            payload={"username": request.form.get("username"), "password": request.form.get("password")},
        )
        if code == 200 and data.get("token"):
            session["admin_token"] = data["token"]
            session["admin_user"] = data.get("username")
            flash(f"Signed in as {data.get('username')}.", "success")
            return redirect(url_for("portal.admin_dashboard"))
        flash(data.get("message") or data.get("error") or "Invalid credentials.", "danger")
    return render_template("admin/login.html", team_members=["Vivek", "Gouri", "Shrilakshmi"])


@portal_bp.route("/admin/logout")
def admin_logout():
    tok = session.pop("admin_token", None)
    session.pop("admin_user", None)
    if tok:
        client.proxy("POST", "auth/admin/logout", token=tok)
    return redirect(url_for("portal.admin_login"))


@portal_bp.route("/admin")
def admin_dashboard():
    tok = session.get("admin_token")
    if not tok:
        return redirect(url_for("portal.admin_login"))
    code, overview = client.proxy("GET", "admin/overview", token=tok)
    if code == 401:
        session.pop("admin_token", None)
        return redirect(url_for("portal.admin_login"))
    _, places_data = client.proxy("GET", "admin/places", token=tok)
    _, sec_data = client.proxy("GET", "admin/security", token=tok)
    _, logs_data = client.proxy("GET", "admin/audit-logs?limit=25", token=tok)
    _, users_data = client.proxy("GET", "admin/users", token=tok)
    categories, _ = client.get_categories()
    return render_template(
        "admin/dashboard.html",
        admin_user=session.get("admin_user", "Admin"),
        overview=overview if code == 200 else {},
        places=places_data.get("places", []),
        categories=categories,
        security=sec_data,
        audit_logs=logs_data.get("audit_logs", []),
        users=users_data.get("users", []),
    )


@portal_bp.route("/admin/places/add", methods=["POST"])
def admin_add_place():
    tok = session.get("admin_token")
    if not tok:
        return redirect(url_for("portal.admin_login"))
    dist_raw = request.form.get("distance_km")
    code, data = client.proxy(
        "POST",
        "admin/places",
        payload={
            "place_name": request.form.get("place_name"),
            "city": request.form.get("city"),
            "state": request.form.get("state") or "Karnataka",
            "category_id": int(request.form.get("category_id") or 3),
            "entry_fee": float(request.form.get("entry_fee") or 0),
            "distance_km": float(dist_raw) if dist_raw not in ("", None) else None,
            "rating": float(request.form.get("rating") or 4.5),
            "popularity": int(request.form.get("popularity") or 80),
            "description": request.form.get("description") or "",
            "best_time_to_visit": request.form.get("best_time_to_visit") or "October to March",
            "image_url": request.form.get("image_url") or "",
        },
        token=tok,
    )
    flash("Destination added." if code == 201 else (data.get("error") or "Failed to add."), "success" if code == 201 else "danger")
    return redirect(url_for("portal.admin_dashboard"))


@portal_bp.route("/admin/places/<int:place_id>/toggle", methods=["POST"])
def admin_toggle_place(place_id: int):
    tok = session.get("admin_token")
    if not tok:
        return redirect(url_for("portal.admin_login"))
    next_status = request.form.get("next_status") or "INACTIVE"
    client.proxy("PATCH", f"admin/places/{place_id}", payload={"status": next_status}, token=tok)
    return redirect(url_for("portal.admin_dashboard"))


@portal_bp.route("/admin/places/<int:place_id>/delete", methods=["POST"])
def admin_delete_place(place_id: int):
    tok = session.get("admin_token")
    if not tok:
        return redirect(url_for("portal.admin_login"))
    client.proxy("DELETE", f"admin/places/{place_id}?hard=true", token=tok)
    return redirect(url_for("portal.admin_dashboard"))


@portal_bp.route("/admin/weights", methods=["POST"])
def admin_update_weights():
    tok = session.get("admin_token")
    if not tok:
        return redirect(url_for("portal.admin_login"))
    code, data = client.proxy(
        "PATCH",
        "admin/weights",
        payload={
            "wRating": float(request.form.get("wRating") or 0.4),
            "wPopularity": float(request.form.get("wPopularity") or 0.3),
            "wPreference": float(request.form.get("wPreference") or 0.2),
            "wDistance": float(request.form.get("wDistance") or 0.1),
            "wCost": float(request.form.get("wCost") or 0.0),
        },
        token=tok,
    )
    flash("Ranking weights updated." if code == 200 else (data.get("error") or "Invalid weights."), "success" if code == 200 else "danger")
    return redirect(url_for("portal.admin_dashboard"))


@portal_bp.route("/admin/change-password", methods=["POST"])
def admin_change_pw():
    tok = session.get("admin_token")
    if not tok:
        return redirect(url_for("portal.admin_login"))
    code, data = client.proxy(
        "POST",
        "admin/change-password",
        payload={
            "current_password": request.form.get("current_password"),
            "new_password": request.form.get("new_password"),
            "confirm_password": request.form.get("confirm_password"),
        },
        token=tok,
    )
    if code == 200 and data.get("token"):
        session["admin_token"] = data["token"]
        flash("Admin password rotated securely.", "success")
    else:
        flash(data.get("error") or "Could not change password.", "danger")
    return redirect(url_for("portal.admin_dashboard"))


@portal_bp.route("/admin/export/<fmt>")
def admin_export(fmt: str):
    tok = session.get("admin_token")
    if not tok:
        return redirect(url_for("portal.admin_login"))
    import requests as req_lib

    try:
        r = req_lib.get(f"{client.base_url}/api/v1/admin/export?format={fmt}", headers={"Authorization": f"Bearer {tok}"}, timeout=2.5)
        return Response(r.content, status=r.status_code, mimetype=r.headers.get("Content-Type", "application/json"))
    except Exception:
        return jsonify({"error": "Core Engine unavailable for export."}), 503
