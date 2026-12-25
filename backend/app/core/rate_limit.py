import threading
import time
from collections import defaultdict, deque

from fastapi import Depends, Request

from app.core.config import get_settings
from app.core.deps import get_client_ip
from app.core.errors import APIError

_buckets: dict[str, deque[float]] = defaultdict(deque)
_lock = threading.Lock()


def rate_limit(bucket: str, max_requests: int | None = None, window_seconds: int = 60):
    settings = get_settings()
    limit = max_requests or settings.rate_limit_per_minute

    def _checker(request: Request, _ip: str = Depends(get_client_ip)) -> None:
        if not settings.rate_limit_enabled:
            return
        key = f"{bucket}:{_ip}"
        now = time.monotonic()
        with _lock:
            queue = _buckets[key]
            while queue and now - queue[0] >= window_seconds:
                queue.popleft()
            if len(queue) >= limit:
                raise APIError(429, "rate_limited", "Too many requests. Please try again shortly.")
            queue.append(now)

    return _checker


def reset_rate_limits() -> None:
    with _lock:
        _buckets.clear()
