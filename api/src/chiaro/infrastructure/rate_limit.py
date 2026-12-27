from __future__ import annotations

import hashlib
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select, text
from sqlalchemy.orm import Session, sessionmaker

from chiaro.domain.errors import TooManyAttemptsError
from chiaro.infrastructure.models import AuthAttemptModel

# No window is longer than this, so older rows can always be removed.
_RETENTION = timedelta(hours=1)


def _digest(key: str) -> str:
    # Keys contain e-mails and IPs: store only their hash.
    return hashlib.sha256(key.encode()).hexdigest()


class RateLimiter:
    """Sliding window stored in the database, so every API instance sees the same counts."""

    def __init__(
        self,
        session_factory: sessionmaker[Session],
        *,
        name: str,
        limit: int,
        window_seconds: int,
        clock: Callable[[], datetime] = lambda: datetime.now(UTC),
    ) -> None:
        self._sessions = session_factory
        self._name = name
        self._limit = limit
        self._window = timedelta(seconds=window_seconds)
        self._clock = clock

    def hit(self, key: str) -> None:
        digest = self._key(key)
        now = self._clock()
        with self._sessions.begin() as session:
            # Serializes parallel attempts on the same key until the transaction ends.
            session.execute(text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": digest})
            session.execute(
                delete(AuthAttemptModel).where(AuthAttemptModel.created_at < now - _RETENTION)
            )
            recent = session.scalar(
                select(func.count()).where(
                    AuthAttemptModel.key_hash == digest,
                    AuthAttemptModel.created_at > now - self._window,
                )
            )
            if (recent or 0) >= self._limit:
                raise TooManyAttemptsError(
                    "Too many attempts. Try again later.",
                    code="too_many_attempts",
                )
            session.add(AuthAttemptModel(key_hash=digest, created_at=now))

    def forgive(self, key: str) -> None:
        """Drop the latest hit, for attempts that turned out to be legitimate."""
        latest = (
            select(func.max(AuthAttemptModel.id))
            .where(AuthAttemptModel.key_hash == self._key(key))
            .scalar_subquery()
        )
        with self._sessions.begin() as session:
            session.execute(delete(AuthAttemptModel).where(AuthAttemptModel.id == latest))

    def reset(self, key: str) -> None:
        with self._sessions.begin() as session:
            session.execute(
                delete(AuthAttemptModel).where(AuthAttemptModel.key_hash == self._key(key))
            )

    def _key(self, key: str) -> str:
        return _digest(f"{self._name}|{key}")
