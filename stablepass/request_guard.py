"""Protect StablePass API routes without user accounts.

The site is public, so these checks keep casual off-site use and spam down:
- a CSRF token issued when the page is loaded
- Origin/Referer must match the host the visitor actually used
- per-IP rate limits and a single in-flight lookup

Host matching uses the incoming request, so Render, Docker, localhost,
and self-hosted domains all work without hard-coding a site URL.
"""

from __future__ import annotations

import os
import secrets
import time
import urllib.parse
from collections import defaultdict, deque
from datetime import timedelta
from threading import Event, Lock

from flask import jsonify, request, session
from werkzeug.middleware.proxy_fix import ProxyFix

API_PATHS = {
    "/process",
    "/process-stream",
    "/processchecker",
    "/processchecker-stream",
}
ANALYZE_PATHS = {"/analyze-password", "/analyze-password-stream", "/api/game/reverse-hash"}
CANCEL_PATHS = {"/lookup-cancel"}
GENERATE_PATHS = {"/process", "/process-stream"}
CHECK_PATHS = {"/processchecker", "/processchecker-stream"}

GENERATE_LIMITS = ((6, 60), (30, 3600))
CHECK_LIMITS = ((12, 60), (60, 3600))
ANALYZE_LIMITS = ((30, 60), (180, 3600))


def env_flag(name):
    return os.getenv(name, "").strip().lower() in ("1", "true", "yes", "on")


def configure_app(app):
    secret = os.getenv("SECRET_KEY", "").strip()
    app.secret_key = secret or secrets.token_hex(32)
    app.config.update(
        MAX_CONTENT_LENGTH=64 * 1024,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=bool(os.getenv("RENDER")) or env_flag("SESSION_COOKIE_SECURE"),
        PERMANENT_SESSION_LIFETIME=timedelta(hours=12),
    )
    if os.getenv("RENDER") or env_flag("TRUST_PROXY"):
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)
        app.config["PREFERRED_URL_SCHEME"] = "https"

    @app.after_request
    def add_security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        return response

    limiter = RateLimiter()
    lookups = LookupRegistry()
    app.extensions["stablepass_limiter"] = limiter
    app.extensions["stablepass_lookups"] = lookups

    @app.context_processor
    def inject_csrf_token():
        return {"csrf_token": ensure_csrf_token()}

    @app.before_request
    def protect_requests():
        session.permanent = True
        if (
            request.path not in API_PATHS
            and request.path not in CANCEL_PATHS
            and request.path not in ANALYZE_PATHS
        ):
            if request.method == "GET":
                ensure_csrf_token()
            return None
        if request.method != "POST":
            return api_error("Forbidden", 403)

        if not origin_allowed():
            return api_error("Forbidden", 403)
        if not csrf_allowed():
            return api_error("Forbidden", 403)
        if request.path in CANCEL_PATHS:
            return None

        client_ip = request.remote_addr or "unknown"
        if request.path in ANALYZE_PATHS:
            allowed, retry_after = limiter.allow(client_ip, request.path, ANALYZE_LIMITS)
            if not allowed:
                response = api_error("RateLimited", 429)
                response.headers["Retry-After"] = str(retry_after)
                return response
            return None

        limits = GENERATE_LIMITS if request.path in GENERATE_PATHS else CHECK_LIMITS
        allowed, retry_after = limiter.allow(client_ip, request.path, limits)
        if not allowed:
            response = api_error("RateLimited", 429)
            response.headers["Retry-After"] = str(retry_after)
            return response
        slot_id = (request.form.get("lookupId") or "").strip() or secrets.token_hex(8)
        if not limiter.begin(client_ip, slot_id, is_cancelled=lookups.is_cancelled):
            limiter.refund(client_ip, request.path, limits)
            return api_error("Busy", 429)

        request.environ["stablepass.lookup_started"] = True
        request.environ["stablepass.lookup_ip"] = client_ip
        request.environ["stablepass.lookup_slot"] = slot_id
        request.environ["stablepass.lookup_limits"] = limits
        return None

    @app.teardown_request
    def release_lookup_slot(exc):
        if request.environ.get("stablepass.lookup_started"):
            limiter.end(
                request.environ.get("stablepass.lookup_ip") or request.remote_addr or "unknown",
                request.environ.get("stablepass.lookup_slot"),
            )
            request.environ["stablepass.lookup_started"] = False


def ensure_csrf_token():
    token = session.get("csrf_token")
    if not token:
        token = secrets.token_urlsafe(32)
        session["csrf_token"] = token
    return token


def csrf_allowed():
    expected = session.get("csrf_token", "")
    provided = request.headers.get("X-CSRF-Token") or request.form.get("csrf_token", "")
    if not expected or not provided:
        return False
    return secrets.compare_digest(str(expected), str(provided))


def normalize_host(host):
    host = (host or "").strip().lower()
    if host.endswith(":80"):
        return host[:-3]
    if host.endswith(":443"):
        return host[:-4]
    return host


def host_from_url(value):
    if not value:
        return ""
    parsed = urllib.parse.urlparse(value)
    return normalize_host(parsed.netloc)


def is_local_host(host):
    hostname = (host or "").split(":")[0]
    return hostname in {"localhost", "127.0.0.1", "::1"}


def origin_allowed():
    expected = normalize_host(request.host)
    origin_host = host_from_url(request.headers.get("Origin"))
    referer_host = host_from_url(request.headers.get("Referer"))
    candidate = origin_host or referer_host
    if not candidate:
        return False
    if candidate == expected:
        return True
    return is_local_host(candidate) and is_local_host(expected)


def api_error(code, status):
    response = jsonify({"error": code, "event": "error"})
    response.status_code = status
    return response


class RateLimiter:
    def __init__(self):
        self.lock = Lock()
        self.hits = defaultdict(deque)
        self.active_tokens = defaultdict(set)

    def allow(self, client_ip, path, limits):
        now = time.time()
        with self.lock:
            self._prune(now)
            for limit, window in limits:
                key = (client_ip, path, window)
                stamps = self.hits[key]
                while stamps and now - stamps[0] > window:
                    stamps.popleft()
                if len(stamps) >= limit:
                    retry_after = max(1, int(window - (now - stamps[0])) + 1)
                    return False, retry_after
            for limit, window in limits:
                self.hits[(client_ip, path, window)].append(now)
            return True, 0

    def refund(self, client_ip, path, limits):
        with self.lock:
            for _, window in limits:
                key = (client_ip, path, window)
                stamps = self.hits.get(key)
                if stamps:
                    stamps.pop()

    def begin(self, client_ip, slot_id, is_cancelled=None):
        with self.lock:
            tokens = self.active_tokens[client_ip]
            if is_cancelled and tokens:
                stale = {tok for tok in tokens if is_cancelled(tok)}
                tokens.difference_update(stale)
            if len(tokens) >= 1 and slot_id not in tokens:
                return False
            tokens.add(slot_id)
            return True

    def end(self, client_ip, slot_id=None):
        with self.lock:
            tokens = self.active_tokens.get(client_ip)
            if not tokens:
                return
            if slot_id is None:
                tokens.clear()
            else:
                tokens.discard(slot_id)
            if not tokens:
                self.active_tokens.pop(client_ip, None)

    def _prune(self, now):
        stale = [key for key, stamps in self.hits.items() if not stamps or now - stamps[-1] > 3600]
        for key in stale:
            self.hits.pop(key, None)


class LookupRegistry:
    def __init__(self):
        self.lock = Lock()
        self.lookups = {}

    def start(self, lookup_id, client_ip):
        event = Event()
        with self.lock:
            previous = self.lookups.get(lookup_id)
            if previous:
                previous[1].set()
            self.lookups[lookup_id] = (client_ip, event)
        return event

    def cancel(self, lookup_id, client_ip):
        with self.lock:
            current = self.lookups.get(lookup_id)
            if not current or current[0] != client_ip:
                return False
            current[1].set()
            return True

    def is_cancelled(self, lookup_id):
        with self.lock:
            current = self.lookups.get(lookup_id)
            if not current:
                return False
            return current[1].is_set()

    def finish(self, lookup_id):
        with self.lock:
            current = self.lookups.pop(lookup_id, None)
        if current:
            current[1].set()


def lookup_registry():
    from flask import current_app

    return current_app.extensions["stablepass_lookups"]


def rate_limiter():
    from flask import current_app

    return current_app.extensions["stablepass_limiter"]


def start_lookup(lookup_id, client_ip):
    return lookup_registry().start(lookup_id, client_ip)


def cancel_lookup(lookup_id, client_ip):
    cancelled = lookup_registry().cancel(lookup_id, client_ip)
    # Immediately release the active concurrency slot so the user can restart right after clicking Stop
    rate_limiter().end(client_ip, lookup_id)
    return cancelled


def finish_lookup(lookup_id):
    lookup_registry().finish(lookup_id)


def refund_request_rate_limit():
    """Refund the current request's rate-limit hit on fast-fail validation errors."""
    if not request.environ.get("stablepass.lookup_started"):
        return
    client_ip = request.environ.get("stablepass.lookup_ip") or request.remote_addr or "unknown"
    limits = request.environ.get("stablepass.lookup_limits")
    if limits:
        rate_limiter().refund(client_ip, request.path, limits)
    rate_limiter().end(client_ip, request.environ.get("stablepass.lookup_slot"))
    request.environ["stablepass.lookup_started"] = False
