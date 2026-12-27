from __future__ import annotations

import pytest
from pydantic import ValidationError

from chiaro.domain.errors import TooManyAttemptsError
from chiaro.http.rate_limit import RateLimiter
from chiaro.infrastructure.config import Settings


@pytest.mark.parametrize("secret", ["short", "dev-only-secret-change-in-production-32-bytes-min"])
def test_weak_jwt_secret_is_rejected(secret: str) -> None:
    with pytest.raises(ValidationError):
        Settings(database_url="postgresql+psycopg://u:p@localhost/db", jwt_secret=secret)


def test_rate_limiter_blocks_and_recovers_after_window() -> None:
    now = [0.0]
    limiter = RateLimiter(limit=2, window_seconds=60, clock=lambda: now[0])
    limiter.hit("a")
    limiter.hit("a")
    with pytest.raises(TooManyAttemptsError):
        limiter.hit("a")
    limiter.hit("b")
    now[0] = 61.0
    limiter.hit("a")
