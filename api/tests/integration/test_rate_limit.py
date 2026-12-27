from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy.orm import Session

from chiaro.domain.errors import TooManyAttemptsError
from chiaro.infrastructure.db import create_session_factory
from chiaro.infrastructure.rate_limit import RateLimiter


def test_rate_limiter_blocks_and_recovers_after_window(pg_session: Session) -> None:
    now = [datetime.now(UTC)]
    limiter = RateLimiter(
        create_session_factory(pg_session.get_bind()),  # type: ignore[arg-type]
        name="test",
        limit=2,
        window_seconds=60,
        clock=lambda: now[0],
    )
    limiter.hit("a")
    limiter.hit("a")
    with pytest.raises(TooManyAttemptsError):
        limiter.hit("a")
    limiter.hit("b")
    now[0] += timedelta(seconds=61)
    limiter.hit("a")
