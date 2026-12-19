from __future__ import annotations

import hashlib
import hmac
import os
import re
import secrets
import time
from datetime import datetime, timedelta, timezone
from urllib import request as url_request

COMMON_WEAK_PASSWORDS = {
    "admin123", "admin1234", "admin@123", "admin@123456", "password123",
    "password1234", "123456789012", "qwerty123456", "letmein12345",
    "welcome12345", "changeme1234", "tourist12345", "yatra1234567",
}

SEQUENTIAL_PATTERNS = (
    "0123", "1234", "2345", "3456", "4567", "5678", "6789",
    "abcd", "bcde", "cdef", "defg", "efgh", "qwerty", "asdfgh", "zxcvbn",
)

ADMIN_SESSION_TTL_SEC = 2 * 60 * 60
MAX_FAILED_ADMIN_ATTEMPTS = 5
ADMIN_LOCKOUT_SEC = 5 * 60

active_admin_tokens: dict[str, dict] = {}
active_user_tokens: dict[str, int] = {}
failed_admin_logins: dict[str, dict] = {}


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1, dklen=64)
    return f"{salt}:{derived.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    parts = str(stored_hash or "").split(":")
    if len(parts) != 2:
        return False
    salt, key_hex = parts
    try:
        key_bytes = bytes.fromhex(key_hex)
    except ValueError:
        return False
    derived = hashlib.scrypt(str(password).encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1, dklen=64)
    return len(key_bytes) == len(derived) and hmac.compare_digest(key_bytes, derived)


def validate_admin_password_strength(password: str, username: str = "admin") -> dict:
    raw = str(password or "")
    lower = raw.lower()
    reasons: list[str] = []

    if len(raw) < 12:
        reasons.append("Must be at least 12 characters (16+ recommended).")
    if lower in COMMON_WEAK_PASSWORDS:
        reasons.append("Cannot be a common or easily guessed password.")
    if re.search(r"(.)\1{3,}", raw):
        reasons.append("Cannot contain 4 or more repeated identical characters.")
    if any(seq in lower for seq in SEQUENTIAL_PATTERNS):
        reasons.append("Cannot contain sequential keyboard or numeric patterns.")

    forbidden = {"yatra", "karnataka", "tourist", "admin", "password", "vivek", "gouri", "shrilakshmi"}
    if username and len(username.strip()) >= 3:
        forbidden.add(username.strip().lower())
    if any(term in lower for term in forbidden):
        reasons.append("Cannot contain admin username, project name, or predictable words.")

    classes = sum(
        1
        for pattern in (r"[a-z]", r"[A-Z]", r"[0-9]", r"[^a-zA-Z0-9]")
        if re.search(pattern, raw)
    )
    if classes < 3:
        reasons.append("Must include at least 3 of: uppercase, lowercase, numbers, and symbols.")

    return {"valid": len(reasons) == 0, "recommended": len(raw) >= 16 and len(reasons) == 0, "reasons": reasons}


def check_breached_hibp(password: str, opener=None) -> dict:
    """Privacy-preserving k-anonymity HIBP check (sends only first 5 SHA-1 chars)."""
    sha1 = hashlib.sha1(str(password or "").encode("utf-8")).hexdigest().upper()
    prefix, suffix = sha1[:5], sha1[5:]
    url = f"https://api.pwnedpasswords.com/range/{prefix}"
    try:
        if opener is not None:
            text = opener(url)
        else:
            req = url_request.Request(url, headers={"Add-Padding": "true", "User-Agent": "YATRA-Core-Engine/1.0"})
            with url_request.urlopen(req, timeout=2.5) as resp:
                text = resp.read().decode("utf-8", errors="ignore")
        for line in text.splitlines():
            parts = line.split(":")
            if parts and parts[0].strip().upper() == suffix:
                count = int(parts[1]) if len(parts) > 1 and parts[1].strip().isdigit() else 1
                return {"checked": True, "breached": True, "count": count, "offline": False}
        return {"checked": True, "breached": False, "count": 0, "offline": False}
    except Exception:
        return {"checked": False, "breached": False, "count": 0, "offline": True}


def issue_admin_token(username: str) -> tuple[str, datetime]:
    token = f"yatra_adm_{secrets.token_hex(16)}"
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=ADMIN_SESSION_TTL_SEC)
    active_admin_tokens[token] = {"username": username, "expires_at": expires_at}
    return token, expires_at


def validate_admin_token(auth_header: str | None) -> dict | None:
    if not auth_header or not auth_header.startswith("Bearer "):
        return None
    token = auth_header[7:].strip()
    sess = active_admin_tokens.get(token)
    if not sess:
        return None
    if datetime.now(timezone.utc) > sess["expires_at"]:
        active_admin_tokens.pop(token, None)
        return None
    return {"token": token, **sess}


def check_rate_limit(client_ip: str) -> tuple[bool, int]:
    now = time.time()
    entry = failed_admin_logins.get(client_ip)
    if entry and entry["count"] >= MAX_FAILED_ADMIN_ATTEMPTS and now < entry["reset_at"]:
        return False, max(1, int(entry["reset_at"] - now))
    if entry and now >= entry["reset_at"]:
        failed_admin_logins.pop(client_ip, None)
    return True, 0


def record_login_failure(client_ip: str) -> int:
    now = time.time()
    prev = failed_admin_logins.get(client_ip)
    count = (prev["count"] + 1) if prev and now < prev["reset_at"] else 1
    failed_admin_logins[client_ip] = {"count": count, "reset_at": now + ADMIN_LOCKOUT_SEC}
    return count


def clear_login_failures(client_ip: str) -> None:
    failed_admin_logins.pop(client_ip, None)


def get_initial_admin_password() -> str:
    return os.environ.get("YATRA_ADMIN_PASSWORD", "").strip() or os.environ.get("ADMIN_PASSWORD", "").strip()
