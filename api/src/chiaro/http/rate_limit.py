from __future__ import annotations

import time
from collections.abc import Callable
from threading import Lock

from chiaro.domain.errors import TooManyAttemptsError


class RateLimiter:
    """Sliding window kept in memory: counts are per process and reset on restart."""

    def __init__(
        self,
        *,
        limit: int,
        window_seconds: int,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._limit = limit
        self._window = window_seconds
        self._clock = clock
        self._hits: dict[str, list[float]] = {}
        self._lock = Lock()
        self._next_sweep = clock() + window_seconds

    def hit(self, key: str) -> None:
        with self._lock:
            now = self._clock()
            self._sweep(now)
            recent = [t for t in self._hits.get(key, []) if now - t < self._window]
            if len(recent) >= self._limit:
                raise TooManyAttemptsError(
                    "Too many attempts. Try again later.",
                    code="too_many_attempts",
                )
            self._hits[key] = [*recent, now]

    def forgive(self, key: str) -> None:
        """Drop the latest hit, for attempts that turned out to be legitimate."""
        with self._lock:
            if self._hits.get(key):
                self._hits[key].pop()

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)

    def _sweep(self, now: float) -> None:
        if now < self._next_sweep:
            return
        self._hits = {
            key: hits for key, hits in self._hits.items() if hits and now - hits[-1] < self._window
        }
        self._next_sweep = now + self._window
