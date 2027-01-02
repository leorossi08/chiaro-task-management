from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from chiaro.domain.errors import TooManyAttemptsError
from chiaro.infrastructure.db import create_session_factory
from chiaro.infrastructure.models import AuthAttemptModel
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


def test_rate_limiter_ignores_expired_rows_without_deleting_them(pg_session: Session) -> None:
    now = [datetime.now(UTC)]
    factory = create_session_factory(pg_session.get_bind())  # type: ignore[arg-type]
    limiter = RateLimiter(
        factory,
        name="test-retention",
        limit=2,
        window_seconds=60,
        clock=lambda: now[0],
    )
    limiter.hit("a")
    limiter.hit("a")
    with pytest.raises(TooManyAttemptsError):
        limiter.hit("a")

    # Jump past both the window (60s) and the maintenance retention (1h).
    now[0] += timedelta(hours=2)
    limiter.hit("a")
    limiter.hit("a")
    with pytest.raises(TooManyAttemptsError):
        limiter.hit("a")

    # All 4 recorded hits remain in the table until daily maintenance cleans them up.
    with factory() as check:
        total = check.scalar(select(func.count()).select_from(AuthAttemptModel))
    assert total == 4
