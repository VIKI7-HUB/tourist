from __future__ import annotations

import csv
import io
import json
import math
import re
import secrets
from datetime import datetime, timezone
from flask import Blueprint, Response, jsonify, request

from app.models import (
    AdminAccount,
    AuditLog,
    Category,
    RankingConfig,
    SearchInteractionLog,
    TouristPlace,
    UserAccount,
    UserFavorite,
    db,
)
from app.ranking.engine import (
    CustomMaxHeap,
    _compare_tuple,
    insert_sponsored_placements,
    rank_search_results,
    tokenize_match,
    validate_weights,
)
from app.security import (
    active_admin_tokens,
    active_user_tokens,
    check_breached_hibp,
    check_rate_limit,
    clear_login_failures,
    hash_password,
    issue_admin_token,
    record_login_failure,
    validate_admin_password_strength,
    validate_admin_token,
    verify_password,
)

api_v1_bp = Blueprint("api_v1", __name__, url_prefix="/api/v1")


def _record_audit(actor: str, action_type: str, target_table: str, target_id: str | None, summary: str, verdict: str = "SUCCESS"):
    db.session.add(
        AuditLog(
            actor=actor,
            action_type=action_type,
            target_table=target_table,
            target_id=str(target_id) if target_id is not None else None,
            summary=summary,
            verdict=verdict,
        )
    )


def _get_active_weights() -> dict:
    cfg = RankingConfig.query.filter_by(is_active=True).order_by(RankingConfig.config_id.asc()).first()
    if cfg:
        return cfg.to_weights_dict()
    return {"wRating": 0.40, "wPopularity": 0.30, "wPreference": 0.20, "wDistance": 0.10, "wCost": 0.00}


def _get_auth_user() -> UserAccount | None:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        return None
    token = auth[7:].strip()
    user_id = active_user_tokens.get(token)
    if not user_id:
        return None
    user = db.session.get(UserAccount, user_id)
    if not user or user.status != "ACTIVE":
        return None
    return user


def _finite_float(val, name: str, default: float | None):
    if val is None or val == "":
        return default
    try:
        num = float(val)
    except (TypeError, ValueError):
        raise ValueError(f"RULE VIOLATION: {name} must be a finite number.")
    if not math.isfinite(num):
        raise ValueError(f"RULE VIOLATION: {name} must be a finite number.")
    return num


@api_v1_bp.route("/health", methods=["GET"])
def health():
    active_count = TouristPlace.query.filter_by(status="ACTIVE").count()
    weights = _get_active_weights()
    return jsonify(
        {
            "status": "ONLINE",
            "service": "yatra-core-engine",
            "institution": "Academic Institution",
            "department": "Department of Computer Applications",
            "database": "CONNECTED",
            "storage_engine": "SQLite 3NF (SQLAlchemy)",
            "dataset_size": active_count,
            "score_scale": "1 to 5",
            "algorithm": "O(N) Floyd Max-Heap + O(K log N) Top-K Extraction",
            "active_weights": weights,
        }
    )


@api_v1_bp.route("/categories", methods=["GET"])
def list_categories():
    cats = [c.to_dict() for c in Category.query.order_by(Category.category_id.asc()).all()]
    return jsonify({"categories": cats})


@api_v1_bp.route("/places", methods=["GET"])
def list_places():
    q = str(request.args.get("q") or "").strip()
    places = [p.to_dict() for p in TouristPlace.query.filter_by(status="ACTIVE").order_by(TouristPlace.place_id.asc()).all()]
    if q:
        places = [p for p in places if tokenize_match(p, q)]
    return jsonify({"count": len(places), "places": places})


@api_v1_bp.route("/places/<int:place_id>", methods=["GET"])
def get_place(place_id: int):
    place = db.session.get(TouristPlace, place_id)
    if not place or place.status != "ACTIVE":
        return jsonify({"error": "Destination not found."}), 404
    return jsonify({"place": place.to_dict()})


@api_v1_bp.route("/places/autocomplete", methods=["GET"])
def autocomplete_places():
    q = str(request.args.get("q") or "").strip()
    if not q:
        return jsonify({"suggestions": []})
    places = [p.to_dict() for p in TouristPlace.query.filter_by(status="ACTIVE").all()]
    matches = [p for p in places if tokenize_match(p, q)][:8]
    return jsonify(
        {
            "suggestions": [
                {
                    "place_id": p["place_id"],
                    "place_name": p["place_name"],
                    "city": p["city"],
                    "category_name": p["category_name"],
                }
                for p in matches
            ]
        }
    )


@api_v1_bp.route("/rank", methods=["POST"])
@api_v1_bp.route("/search", methods=["POST"])
def rank_places():
    body = request.get_json(silent=True)
    if body is None or not isinstance(body, dict):
        return jsonify({"error": "Invalid JSON object body."}), 400
    try:
        keyword = str(body.get("keyword") or "").strip()
        city = str(body.get("city") or "").strip()
        category_id = int(_finite_float(body.get("category_id"), "category_id", 0))
        pref_cat_id = int(_finite_float(body.get("preferred_category_id") or body.get("preferredCategory"), "preferred_category_id", 0))
        max_budget = _finite_float(body.get("max_budget"), "max_budget", -1.0)
        max_distance = _finite_float(body.get("max_distance"), "max_distance", -1.0)
        min_rating = _finite_float(body.get("min_rating"), "min_rating", 0.0)
        top_k = int(_finite_float(body.get("top_k"), "top_k", 34))
        sort_by = str(body.get("sort_by") or "score").lower()
        if category_id < 0 or pref_cat_id < 0 or max_budget < -1 or max_distance < -1:
            raise ValueError("RULE VIOLATION: Filter bounds cannot be negative (except -1 for unlimited).")
        if min_rating < 0 or min_rating > 5:
            raise ValueError("RULE VIOLATION: min_rating must be between 0 and 5.")
        if top_k < 1 or top_k > 500:
            raise ValueError("RULE VIOLATION: top_k must be between 1 and 500.")
        weights = validate_weights(body.get("weights") or _get_active_weights())
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    all_active = [p.to_dict() for p in TouristPlace.query.filter_by(status="ACTIVE").all()]
    ranked = rank_search_results(
        all_active,
        keyword=keyword,
        category_id=category_id,
        preferred_category_id=pref_cat_id,
        city=city,
        max_budget=max_budget,
        max_distance=max_distance,
        min_rating=min_rating,
        top_k=top_k,
        sort_by=sort_by,
        weights=weights,
    )

    organic = [r for r in ranked["results"] if not r.get("is_sponsored")]
    sponsored = [r for r in ranked["results"] if r.get("is_sponsored")]
    final_results = insert_sponsored_placements(organic, sponsored) if sponsored else ranked["results"]

    db.session.add(
        SearchInteractionLog(
            query_text=keyword[:160],
            category_id=category_id,
            result_count=len(final_results),
            execution_ms=ranked["elapsed_ms"],
        )
    )
    db.session.commit()

    return jsonify(
        {
            "metadata": {
                "algorithm": "CustomMaxHeap (O(N) Floyd Build + O(K log N) Top-K)" if sort_by == "score" else f"Deterministic sort by {sort_by}",
                "candidate_pool_size": len(ranked["candidates"]),
                "top_k_requested": top_k,
                "returned_count": len(final_results),
                "execution_time_ms": ranked["elapsed_ms"],
                "weights_applied": ranked["weights"],
                "score_scale": "1 to 5",
            },
            "results": final_results,
        }
    )


@api_v1_bp.route("/benchmark", methods=["GET"])
def benchmark():
    try:
        n = int(_finite_float(request.args.get("n"), "n", 2000))
        k = int(_finite_float(request.args.get("k"), "k", 10))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    if n < 1 or n > 50000 or k < 1 or k > n:
        return jsonify({"error": "RULE VIOLATION: n must be 1..50000 and k must be 1..n."}), 400

    seed = 0x2F6E2B1
    synthetic = []
    for i in range(n):
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        r = seed / 0x100000000
        synthetic.append(
            {
                "place_id": i + 1,
                "place_name": f"Place_{i:06d}",
                "composite_score": 1.0 + r * 4.0,
                "rating": r * 5.0,
                "popularity": int(r * 101),
                "created_at_epoch": 0.0,
            }
        )

    import time

    t0 = time.perf_counter()
    heap = CustomMaxHeap()
    heap.build_heap(synthetic)
    heap_top = heap.get_top_k(k)
    heap_ms = (time.perf_counter() - t0) * 1000.0

    t1 = time.perf_counter()
    sort_top = sorted(synthetic, key=_compare_tuple)[:k]
    sort_ms = (time.perf_counter() - t1) * 1000.0

    same = [x["place_id"] for x in heap_top] == [x["place_id"] for x in sort_top]
    return jsonify(
        {
            "benchmark_parameters": {"elements_count_N": n, "top_k_requested_K": k, "verified_same_top_k": same},
            "custom_max_heap": {"algorithm": "Floyd Build + K extractions", "time_complexity": "O(N + K log N)", "elapsed_time_ms": round(heap_ms, 3)},
            "standard_full_sort": {"algorithm": "Timsort Full Sort", "time_complexity": "O(N log N)", "elapsed_time_ms": round(sort_ms, 3)},
        }
    )


# ==============================================================================
# ADMIN AUTHENTICATION & MANAGEMENT ROUTES
# ==============================================================================
@api_v1_bp.route("/auth/admin/login", methods=["POST"])
def admin_login():
    client_ip = request.remote_addr or "unknown"
    allowed, retry_sec = check_rate_limit(client_ip)
    if not allowed:
        return jsonify({"role": None, "retry_after_seconds": retry_sec, "message": f"Too many failed attempts. Wait {retry_sec}s."}), 429

    body = request.get_json(silent=True) or {}
    username = str(body.get("username") or "").strip().lower()
    password = str(body.get("password") or "").strip()

    admin = AdminAccount.query.filter_by(username=username).first() if username else AdminAccount.query.first()
    if not admin or not password or not verify_password(password, admin.password_hash):
        attempts = record_login_failure(client_ip)
        if admin:
            admin.failed_attempts_total += 1
        _record_audit(username or "unknown", "ADMIN_LOGIN_FAILED", "admin_accounts", None, f"Failed login attempt ({attempts}/5)", "BLOCKED")
        db.session.commit()
        return jsonify({"role": None, "message": "Invalid admin credentials."}), 401

    clear_login_failures(client_ip)
    admin.last_login_at = datetime.now(timezone.utc)
    hibp = check_breached_hibp(password)
    if hibp["checked"]:
        admin.breach_status = "BREACHED" if hibp["breached"] else "CLEAR"
        if hibp["breached"]:
            admin.password_change_required = True
    else:
        admin.breach_status = "OFFLINE"

    token, expires_at = issue_admin_token(admin.display_name)
    _record_audit(admin.display_name, "ADMIN_LOGIN_SUCCESS", "admin_accounts", admin.admin_id, f"{admin.display_name} signed in", "SUCCESS")
    db.session.commit()

    return jsonify(
        {
            "role": "admin",
            "username": admin.display_name,
            "token": token,
            "expires_at": expires_at.isoformat(),
            "password_change_required": bool(admin.password_change_required),
            "message": f"Admin access granted for {admin.display_name}.",
        }
    )


@api_v1_bp.route("/auth/admin/logout", methods=["POST"])
def admin_logout():
    sess = validate_admin_token(request.headers.get("Authorization"))
    if sess:
        active_admin_tokens.pop(sess["token"], None)
        _record_audit(sess["username"], "ADMIN_LOGOUT", "admin_accounts", None, f"{sess['username']} signed out", "SUCCESS")
        db.session.commit()
    return jsonify({"message": "Signed out."})


@api_v1_bp.route("/auth/admin/session", methods=["GET"])
def admin_session():
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Invalid or expired session."}), 401
    return jsonify({"role": "admin", "username": sess["username"], "expires_at": sess["expires_at"].isoformat()})


@api_v1_bp.route("/admin/security", methods=["GET"])
def admin_security_status():
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Unauthorized."}), 401
    admin = AdminAccount.query.filter_by(display_name=sess["username"]).first() or AdminAccount.query.first()
    return jsonify(
        {
            "configured": bool(admin and admin.password_hash),
            "username": sess["username"],
            "strength_status": admin.strength_status if admin else "UNKNOWN",
            "breach_status": admin.breach_status if admin else "UNKNOWN",
            "password_change_required": bool(admin.password_change_required) if admin else False,
            "last_login_at": admin.last_login_at.isoformat() if admin and admin.last_login_at else None,
            "failed_attempts_total": admin.failed_attempts_total if admin else 0,
            "session_expires_at": sess["expires_at"].isoformat(),
        }
    )


@api_v1_bp.route("/admin/change-password", methods=["POST"])
def admin_change_password():
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Unauthorized."}), 401
    body = request.get_json(silent=True) or {}
    cur_pw = str(body.get("current_password") or "").strip()
    new_pw = str(body.get("new_password") or "").strip()
    conf_pw = str(body.get("confirm_password") or "").strip()

    admin = AdminAccount.query.filter_by(display_name=sess["username"]).first() or AdminAccount.query.first()
    if not admin or not verify_password(cur_pw, admin.password_hash):
        return jsonify({"error": "Current password is incorrect."}), 401
    if new_pw != conf_pw:
        return jsonify({"error": "New password and confirmation do not match."}), 400
    strength = validate_admin_password_strength(new_pw, admin.username)
    if not strength["valid"]:
        return jsonify({"error": " ".join(strength["reasons"]), "reasons": strength["reasons"]}), 400
    hibp = check_breached_hibp(new_pw)
    if hibp["breached"]:
        return jsonify({"error": "This password appeared in known data breaches. Choose a unique passphrase."}), 400

    new_hash = hash_password(new_pw)
    for acc in AdminAccount.query.all():
        acc.password_hash = new_hash
        acc.strength_status = "STRONG" if strength["recommended"] else "ACCEPTABLE"
        acc.breach_status = "CLEAR"
        acc.password_change_required = False
        acc.updated_at = datetime.now(timezone.utc)

    active_admin_tokens.clear()
    fresh_token, expires_at = issue_admin_token(sess["username"])
    _record_audit(sess["username"], "ADMIN_PASSWORD_CHANGED", "admin_accounts", admin.admin_id, "Admin password updated and prior sessions invalidated")
    db.session.commit()
    return jsonify({"success": True, "token": fresh_token, "expires_at": expires_at.isoformat(), "message": "Password updated securely."})


@api_v1_bp.route("/admin/overview", methods=["GET"])
def admin_overview():
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Unauthorized."}), 401
    total = TouristPlace.query.count()
    active = TouristPlace.query.filter_by(status="ACTIVE").count()
    inactive = TouristPlace.query.filter_by(status="INACTIVE").count()
    missing_img = TouristPlace.query.filter((TouristPlace.image_url.is_(None)) | (TouristPlace.image_url == "")).count()
    unverified_img = TouristPlace.query.filter_by(image_verified=False).count()
    total_users = UserAccount.query.count()
    active_users = UserAccount.query.filter_by(status="ACTIVE").count()
    recent_logs = [a.to_dict() for a in AuditLog.query.order_by(AuditLog.audit_id.desc()).limit(10).all()]
    return jsonify(
        {
            "total_places": total,
            "active_places": active,
            "inactive_places": inactive,
            "total_categories": Category.query.count(),
            "total_users": total_users,
            "active_users": active_users,
            "missing_images": missing_img,
            "unverified_images": unverified_img,
            "active_weights": _get_active_weights(),
            "recent_logs": recent_logs,
        }
    )


@api_v1_bp.route("/admin/places", methods=["GET", "POST"])
def admin_places():
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Unauthorized."}), 401

    if request.method == "GET":
        places = [p.to_dict() for p in TouristPlace.query.order_by(TouristPlace.place_id.desc()).all()]
        return jsonify({"count": len(places), "places": places})

    body = request.get_json(silent=True) or {}
    place_name = str(body.get("place_name") or "").strip()
    city = str(body.get("city") or "").strip()
    if not place_name or not city:
        return jsonify({"error": "place_name and city are required."}), 400
    if TouristPlace.query.filter(db.func.lower(TouristPlace.place_name) == place_name.lower(), db.func.lower(TouristPlace.city) == city.lower()).first():
        return jsonify({"error": "A destination with this name and city already exists."}), 409

    try:
        fee = _finite_float(body.get("entry_fee"), "entry_fee", 0.0)
        dist = _finite_float(body.get("distance_km"), "distance_km", None)
        rating = _finite_float(body.get("rating"), "rating", 4.5)
        pop = int(_finite_float(body.get("popularity"), "popularity", 80))
        if fee < 0 or (dist is not None and dist < 0) or rating < 1 or rating > 5 or pop < 0 or pop > 100:
            raise ValueError("RULE VIOLATION: Invalid numeric bounds.")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    cat_id = int(body.get("category_id") or 3)
    if not db.session.get(Category, cat_id):
        cat_id = 3

    img_url = str(body.get("image_url") or "").strip() or None
    place = TouristPlace(
        place_name=place_name,
        city=city,
        state=str(body.get("state") or "Karnataka").strip(),
        category_id=cat_id,
        entry_fee=fee,
        distance_km=dist,
        rating=rating,
        popularity=pop,
        description=str(body.get("description") or "").strip(),
        best_time_to_visit=str(body.get("best_time_to_visit") or "October to March").strip(),
        image_url=img_url,
        image_source="Admin Provided" if img_url else None,
        image_verified=bool(img_url),
        status="ACTIVE",
    )
    db.session.add(place)
    db.session.flush()
    _record_audit(sess["username"], "PLACE_CREATED", "tourist_places", place.place_id, f"Added {place.place_name} ({place.city})")
    db.session.commit()
    return jsonify({"success": True, "place": place.to_dict()}), 201


@api_v1_bp.route("/admin/places/<int:place_id>", methods=["PATCH", "DELETE"])
def admin_place_detail(place_id: int):
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Unauthorized."}), 401
    place = db.session.get(TouristPlace, place_id)
    if not place:
        return jsonify({"error": "Place not found."}), 404

    if request.method == "DELETE":
        hard = request.args.get("hard") == "true"
        name = place.place_name
        if hard:
            db.session.delete(place)
            _record_audit(sess["username"], "PLACE_DELETED", "tourist_places", place_id, f"Permanently deleted {name}")
        else:
            place.status = "INACTIVE"
            _record_audit(sess["username"], "PLACE_DEACTIVATED", "tourist_places", place_id, f"Deactivated {name}")
        db.session.commit()
        return jsonify({"success": True})

    body = request.get_json(silent=True) or {}
    for field in ("place_name", "city", "state", "description", "best_time_to_visit", "image_url", "image_source"):
        if field in body and body[field] is not None:
            setattr(place, field, str(body[field]).strip())
    if "image_verified" in body:
        place.image_verified = bool(body["image_verified"])
    if "status" in body and str(body["status"]).upper() in ("ACTIVE", "INACTIVE"):
        place.status = str(body["status"]).upper()
    if "category_id" in body and db.session.get(Category, int(body["category_id"])):
        place.category_id = int(body["category_id"])
    try:
        if "entry_fee" in body:
            fee = _finite_float(body["entry_fee"], "entry_fee", place.entry_fee)
            if fee < 0:
                raise ValueError("entry_fee must be >= 0")
            place.entry_fee = fee
        if "rating" in body:
            rat = _finite_float(body["rating"], "rating", place.rating)
            if rat < 1 or rat > 5:
                raise ValueError("rating must be 1..5")
            place.rating = rat
        if "popularity" in body:
            pop = int(_finite_float(body["popularity"], "popularity", place.popularity))
            if pop < 0 or pop > 100:
                raise ValueError("popularity must be 0..100")
            place.popularity = pop
        if "distance_km" in body:
            dist = _finite_float(body["distance_km"], "distance_km", None)
            if dist is not None and dist < 0:
                raise ValueError("distance_km must be >= 0")
            place.distance_km = dist
    except ValueError as exc:
        return jsonify({"error": f"RULE VIOLATION: {exc}"}), 400

    _record_audit(sess["username"], "PLACE_UPDATED", "tourist_places", place_id, f"Updated {place.place_name}")
    db.session.commit()
    return jsonify({"success": True, "place": place.to_dict()})


@api_v1_bp.route("/admin/weights", methods=["GET", "PATCH"])
def admin_weights():
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Unauthorized."}), 401
    if request.method == "GET":
        return jsonify({"weights": _get_active_weights()})

    body = request.get_json(silent=True) or {}
    try:
        w = validate_weights(body.get("weights") or body)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    cfg = RankingConfig.query.filter_by(is_active=True).order_by(RankingConfig.config_id.asc()).first()
    if not cfg:
        cfg = RankingConfig(profile_name="default", is_active=True)
        db.session.add(cfg)
    cfg.w_rating = w["wRating"]
    cfg.w_popularity = w["wPopularity"]
    cfg.w_preference = w["wPreference"]
    cfg.w_distance = w["wDistance"]
    cfg.w_cost = w["wCost"]
    cfg.updated_at = datetime.now(timezone.utc)
    _record_audit(sess["username"], "RANKING_WEIGHTS_UPDATED", "ranking_config", cfg.config_id, f"Updated weights {w}")
    db.session.commit()
    return jsonify({"success": True, "weights": w})


@api_v1_bp.route("/admin/audit-logs", methods=["GET"])
def admin_audit_logs():
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Unauthorized."}), 401
    limit = min(500, max(1, int(request.args.get("limit") or 100)))
    logs = [a.to_dict() for a in AuditLog.query.order_by(AuditLog.audit_id.desc()).limit(limit).all()]
    return jsonify({"count": len(logs), "audit_logs": logs})


@api_v1_bp.route("/admin/users", methods=["GET"])
def admin_users():
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Unauthorized."}), 401
    q = str(request.args.get("q") or "").strip().lower()
    users = UserAccount.query.order_by(UserAccount.user_id.desc()).all()
    if q:
        users = [u for u in users if q in u.full_name.lower() or q in u.email.lower()]
    return jsonify({"count": len(users), "users": [u.to_public_dict() for u in users]})


@api_v1_bp.route("/admin/users/<int:user_id>", methods=["PATCH"])
def admin_update_user(user_id: int):
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Unauthorized."}), 401
    user = db.session.get(UserAccount, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404
    body = request.get_json(silent=True) or {}
    next_status = str(body.get("status") or "").upper()
    if next_status not in ("ACTIVE", "INACTIVE"):
        return jsonify({"error": "status must be ACTIVE or INACTIVE."}), 400
    user.status = next_status
    if next_status == "INACTIVE":
        for tok in [t for t, uid in active_user_tokens.items() if uid == user_id]:
            active_user_tokens.pop(tok, None)
    _record_audit(sess["username"], "USER_STATUS_CHANGED", "user_accounts", user_id, f"Set {user.email} status to {next_status}")
    db.session.commit()
    return jsonify({"success": True, "user": user.to_public_dict()})


@api_v1_bp.route("/admin/export", methods=["GET"])
def admin_export():
    sess = validate_admin_token(request.headers.get("Authorization"))
    if not sess:
        return jsonify({"error": "Unauthorized."}), 401
    fmt = str(request.args.get("format") or "json").lower()
    places = [p.to_dict() for p in TouristPlace.query.order_by(TouristPlace.place_id.asc()).all()]
    if fmt == "csv":
        out = io.StringIO()
        cols = ["place_id", "place_name", "city", "state", "category_name", "entry_fee", "distance_km", "rating", "popularity", "best_time_to_visit", "status"]
        writer = csv.DictWriter(out, fieldnames=cols)
        writer.writeheader()
        for p in places:
            writer.writerow({c: p.get(c) for c in cols})
        return Response(out.getvalue(), mimetype="text/csv", headers={"Content-Disposition": "attachment; filename=yatra_places.csv"})
    return jsonify({"exported_at": datetime.now(timezone.utc).isoformat(), "count": len(places), "places": places})


# ==============================================================================
# USER AUTHENTICATION, PROFILE, PREFERENCES & FAVORITES
# ==============================================================================
@api_v1_bp.route("/users/register", methods=["POST"])
def user_register():
    body = request.get_json(silent=True) or {}
    name = str(body.get("name") or "").strip()
    email = str(body.get("email") or "").strip().lower()
    password = str(body.get("password") or "")
    confirm = str(body.get("confirm_password") if "confirm_password" in body else password)
    if not name or not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email):
        return jsonify({"message": "Full name and valid email are required."}), 400
    if len(password) < 6 or not re.search(r"[a-zA-Z]", password) or not re.search(r"[0-9]", password):
        return jsonify({"message": "Password must be at least 6 characters with letters and numbers."}), 400
    if password != confirm:
        return jsonify({"message": "Passwords do not match."}), 400
    if UserAccount.query.filter_by(email=email).first():
        return jsonify({"message": "An account with this email already exists."}), 409

    user = UserAccount(
        full_name=name,
        email=email,
        city=str(body.get("city") or "").strip(),
        phone=str(body.get("phone") or "").strip(),
        password_hash=hash_password(password),
        last_login_at=datetime.now(timezone.utc),
    )
    db.session.add(user)
    db.session.commit()
    token = f"yatra_usr_{secrets.token_hex(16)}"
    active_user_tokens[token] = user.user_id
    return jsonify({"user": user.to_public_dict(), "token": token, "message": "Account created."}), 201


@api_v1_bp.route("/users/login", methods=["POST"])
def user_login():
    body = request.get_json(silent=True) or {}
    email = str(body.get("email") or "").strip().lower()
    password = str(body.get("password") or "")
    user = UserAccount.query.filter_by(email=email).first()
    if not user or not verify_password(password, user.password_hash):
        return jsonify({"message": "Invalid email or password."}), 401
    if user.status != "ACTIVE":
        return jsonify({"message": "Account deactivated by administrator."}), 403
    user.last_login_at = datetime.now(timezone.utc)
    db.session.commit()
    token = f"yatra_usr_{secrets.token_hex(16)}"
    active_user_tokens[token] = user.user_id
    return jsonify({"user": user.to_public_dict(), "token": token, "message": "Signed in."})


@api_v1_bp.route("/users/logout", methods=["POST"])
def user_logout():
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        active_user_tokens.pop(auth[7:].strip(), None)
    return jsonify({"message": "Signed out."})


@api_v1_bp.route("/users/me", methods=["GET", "PATCH"])
def user_me():
    user = _get_auth_user()
    if not user:
        return jsonify({"message": "Please sign in first."}), 401
    if request.method == "GET":
        return jsonify({"user": user.to_public_dict()})

    body = request.get_json(silent=True) or {}
    if "name" in body and str(body["name"]).strip():
        user.full_name = str(body["name"]).strip()
    if "city" in body:
        user.city = str(body["city"] or "").strip()
    if "phone" in body:
        user.phone = str(body["phone"] or "").strip()
    if isinstance(body.get("preferences"), dict):
        prefs = body["preferences"]
        user.pref_category_id = int(prefs.get("category_id") or 0)
        user.pref_max_budget = float(prefs.get("max_budget") if prefs.get("max_budget") is not None else -1.0)
        user.pref_min_rating = float(prefs.get("min_rating") or 0.0)
        user.pref_max_distance = float(prefs.get("max_distance") if prefs.get("max_distance") is not None else -1.0)
    if "recent_search" in body and str(body["recent_search"]).strip():
        term = str(body["recent_search"]).strip()
        cur = json.loads(user.recent_searches_json or "[]")
        updated = [term] + [x for x in cur if x.lower() != term.lower()]
        user.recent_searches_json = json.dumps(updated[:6])
    db.session.commit()
    return jsonify({"user": user.to_public_dict(), "message": "Profile updated."})


@api_v1_bp.route("/users/favorites/toggle", methods=["POST"])
def user_toggle_favorite():
    user = _get_auth_user()
    if not user:
        return jsonify({"message": "Please sign in to save favorites."}), 401
    body = request.get_json(silent=True) or {}
    try:
        place_id = int(body.get("place_id"))
    except (TypeError, ValueError):
        return jsonify({"message": "Valid place_id is required."}), 400
    if not db.session.get(TouristPlace, place_id):
        return jsonify({"message": "Place not found."}), 404

    existing = UserFavorite.query.filter_by(user_id=user.user_id, place_id=place_id).first()
    if existing:
        db.session.delete(existing)
        favorited = False
    else:
        db.session.add(UserFavorite(user_id=user.user_id, place_id=place_id))
        favorited = True
    db.session.commit()
    return jsonify({"favorited": favorited, "favorites": user.to_public_dict()["favorites"]})
