"""Auth comparisons, client IP, artwork references, and shared rate limits.

No secret values are logged. Firebase credentials are never read here.
"""
import hashlib
import hmac
import ipaddress
import os
import re
import threading
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone

_PRIVATE_ARTWORK = re.compile(
    r"stickers/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.png"
)
_LEGACY_STORAGE_HOSTS = {"storage.googleapis.com", "firebasestorage.googleapis.com"}
_DEFAULT_ORIGINS = (
    "https://pawpeel.com",
    "https://www.pawpeel.com",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
)
_TEST_BYPASS_ENVIRONMENTS = {"development", "dev", "test", "local"}


class RateLimitBackendError(Exception):
    """The shared counter could not be updated. Callers should fail closed."""


def secrets_equal(provided: str | None, secret: str | None) -> bool:
    """Compare two strings without leaking the secret through an early length check."""
    if not isinstance(secret, str) or not secret or not isinstance(provided, str):
        return False
    left = hashlib.sha256(provided.encode("utf-8")).digest()
    right = hashlib.sha256(secret.encode("utf-8")).digest()
    return hmac.compare_digest(left, right)


def _is_public_ip(value: str) -> bool:
    try:
        parsed = ipaddress.ip_address(value)
    except ValueError:
        return False
    return not (
        parsed.is_private
        or parsed.is_loopback
        or parsed.is_reserved
        or parsed.is_link_local
        or parsed.is_multicast
        or parsed.is_unspecified
    )


def client_ip(request) -> str:
    """Client IP behind a single trusted proxy (Railway).

    Proxies append the peer they accepted. Earlier X-Forwarded-For entries are
    client-supplied and spoofable, so walk from the right and skip private hops.
    """
    headers = getattr(request, "headers", None)
    forwarded = headers.get("x-forwarded-for") if headers is not None else None
    if forwarded:
        parts = [part.strip() for part in str(forwarded).split(",") if part.strip()]
        if parts:
            for candidate in reversed(parts):
                if _is_public_ip(candidate):
                    return candidate[:128]
            return parts[-1][:128]
    real_ip = headers.get("x-real-ip") if headers is not None else None
    if real_ip and str(real_ip).strip():
        return str(real_ip).strip()[:128]
    client = getattr(request, "client", None)
    host = getattr(client, "host", None) if client else None
    return (host or "unknown")[:128]


def allowed_origins() -> list[str]:
    """Browser origins allowed to call the API. `*` is never honored."""
    raw = os.getenv("ALLOWED_ORIGINS", "").strip()
    if not raw:
        return list(_DEFAULT_ORIGINS)
    parsed = []
    ignored_wildcard = False
    for item in raw.split(","):
        origin = item.strip().rstrip("/")
        if not origin or origin == "*":
            ignored_wildcard = bool(origin == "*") or ignored_wildcard
            continue
        parsed.append(origin)
    if ignored_wildcard:
        print("ALLOWED_ORIGINS contains '*' which is ignored. CORS stays restricted to explicit origins.")
    return parsed or list(_DEFAULT_ORIGINS)


def is_private_artwork_path(value) -> bool:
    return isinstance(value, str) and _PRIVATE_ARTWORK.fullmatch(value) is not None


def artwork_reference_ok(image_url) -> bool:
    """Checkout artwork: a private object path, or a legacy https URL within Stripe's metadata cap."""
    if is_private_artwork_path(image_url):
        return True
    if not isinstance(image_url, str) or not image_url.startswith("https://") or len(image_url) > 500:
        return False
    return not any(char in image_url for char in "\r\n\t ")


def is_legacy_storage_url(url) -> bool:
    if not isinstance(url, str) or not url.startswith("https://") or len(url) > 4000:
        return False
    if any(char in url for char in "\r\n\t "):
        return False
    from urllib.parse import urlparse
    host = (urlparse(url).hostname or "").lower()
    return host in _LEGACY_STORAGE_HOSTS


def generation_test_bypass_enabled() -> bool:
    """Local tooling only. Off unless both the flag and a non-production ENVIRONMENT are set."""
    flag = os.getenv("ALLOW_GENERATION_TEST_BYPASS", "").strip().lower()
    if flag not in {"1", "true", "yes"}:
        return False
    return os.getenv("ENVIRONMENT", "").strip().lower() in _TEST_BYPASS_ENVIRONMENTS


def budget_webhook_authorized(request) -> bool:
    """Shared secret for the GCP budget push endpoint. Unset secret fails closed."""
    secret = os.getenv("GCP_BUDGET_WEBHOOK_SECRET", "").strip()
    if not secret:
        return False
    candidates = []
    params = getattr(request, "query_params", None)
    if params is not None and hasattr(params, "get"):
        token = params.get("token")
        if isinstance(token, str) and token.strip():
            candidates.append(token.strip())
    headers = getattr(request, "headers", None)
    if headers is not None and hasattr(headers, "get"):
        header_token = headers.get("x-budget-webhook-token")
        if isinstance(header_token, str) and header_token.strip():
            candidates.append(header_token.strip())
        authorization = headers.get("authorization")
        if isinstance(authorization, str) and authorization.lower().startswith("bearer "):
            bearer = authorization[7:].strip()
            if bearer:
                candidates.append(bearer)
    if not candidates:
        secrets_equal("missing", secret)
        return False
    return any(secrets_equal(candidate, secret) for candidate in candidates)


class _MemoryRateLimiter:
    def __init__(self):
        self._hits = defaultdict(list)
        self._lock = threading.Lock()

    def allow(self, key: str, limit: int, window_seconds: int) -> bool:
        now = time.time()
        with self._lock:
            hits = [stamp for stamp in self._hits[key] if now - stamp < window_seconds]
            if len(hits) >= limit:
                self._hits[key] = hits
                return False
            hits.append(now)
            self._hits[key] = hits
            return True


_memory_limiter = _MemoryRateLimiter()


def allow_action(db, action: str, identity: str, limit: int, window_seconds: int) -> bool:
    """Sliding-window limit. Uses Firestore when it is configured so replicas share one counter."""
    if db is None:
        return _memory_limiter.allow(f"{action}:{identity}", limit, window_seconds)
    return _firestore_allow(db, action, identity, limit, window_seconds)


def _firestore_allow(db, action: str, identity: str, limit: int, window_seconds: int) -> bool:
    from firebase_admin import firestore as fb_firestore

    doc_id = hashlib.sha256(f"{action}\0{identity}".encode("utf-8")).hexdigest()
    ref = db.collection("rate_limits").document(doc_id)
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=window_seconds)

    @fb_firestore.transactional
    def _txn(transaction, doc_ref):
        snapshot = doc_ref.get(transaction=transaction)
        now = time.time()
        stamps = []
        if snapshot.exists:
            raw = (snapshot.to_dict() or {}).get("timestamps") or []
            stamps = [float(stamp) for stamp in raw if isinstance(stamp, (int, float))]
        stamps = [stamp for stamp in stamps if now - stamp < window_seconds][-limit:]
        allowed = len(stamps) < limit
        if allowed:
            stamps.append(now)
        transaction.set(doc_ref, {
            "action": action,
            "timestamps": stamps,
            "expiresAt": expires_at,
        }, merge=True)
        return allowed

    try:
        return bool(_txn(db.transaction(), ref))
    except Exception as exc:
        raise RateLimitBackendError(type(exc).__name__) from None
