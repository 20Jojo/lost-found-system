"""
Rate limiting middleware — no extra packages required.
Uses a simple sliding window counter stored in memory.

Limits:
  - Login:           5 attempts  / minute  per IP
  - Register:        3 attempts  / minute  per IP
  - Report submit:   10 requests / minute  per user
  - General API:     60 requests / minute  per IP
"""

import time
import threading
from collections import defaultdict
from fastapi import Request, HTTPException, status
from functools import wraps

# Thread-safe lock for counter updates
_lock = threading.Lock()

# Storage: { key: [(timestamp, count), ...] }
_counters: dict = defaultdict(list)

WINDOW = 60  # seconds


def _clean_old(entries: list, now: float) -> list:
    """Remove entries older than the window."""
    return [(t, c) for t, c in entries if now - t < WINDOW]


def _count(entries: list) -> int:
    return sum(c for _, c in entries)


def check_rate_limit(key: str, limit: int, request: Request):
    """
    Check if key has exceeded limit within the sliding window.
    Raises 429 if exceeded.
    """
    now = time.time()
    with _lock:
        entries = _clean_old(_counters[key], now)
        total = _count(entries)

        if total >= limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many requests. Try again in a moment.",
                headers={"Retry-After": "60"},
            )

        entries.append((now, 1))
        _counters[key] = entries


def get_ip(request: Request) -> str:
    """Extract client IP, respecting proxy headers."""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


# ── Limit functions — call these at the top of route handlers ──

def limit_login(request: Request):
    """5 login attempts per minute per IP."""
    ip = get_ip(request)
    check_rate_limit(f"login:{ip}", 5, request)


def limit_register(request: Request):
    """3 registration attempts per minute per IP."""
    ip = get_ip(request)
    check_rate_limit(f"register:{ip}", 3, request)


def limit_report(request: Request, user_id: int):
    """10 report submissions per minute per user."""
    check_rate_limit(f"report:{user_id}", 10, request)


def limit_api(request: Request):
    """60 general API requests per minute per IP."""
    ip = get_ip(request)
    check_rate_limit(f"api:{ip}", 60, request)


def limit_invite(request: Request, user_id: int):
    """5 invite creations per minute per user."""
    check_rate_limit(f"invite:{user_id}", 5, request)


def limit_claim(request: Request, user_id: int):
    """5 claim submissions per minute per user."""
    check_rate_limit(f"claim:{user_id}", 5, request)
