from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID, uuid4

from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from chiaro.domain.entities import utc_now
from chiaro.domain.two_factor import TrustedBrowser, TwoFactor
from chiaro.infrastructure.models import (
    DeviceSessionModel,
    LoginChallengeModel,
    RecoveryCodeModel,
    SessionModel,
    TrustedBrowserModel,
    TwoFactorModel,
)


class SqlAlchemyTwoFactorRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def get(self, user_id: UUID) -> TwoFactor | None:
        row = self._session.scalar(
            select(TwoFactorModel)
            .where(TwoFactorModel.user_id == user_id)
            .execution_options(populate_existing=True)
        )
        if row is None:
            return None
        return TwoFactor(
            user_id=row.user_id,
            secret=row.secret,
            created_at=row.created_at.astimezone(UTC),
            enabled_at=row.enabled_at.astimezone(UTC) if row.enabled_at else None,
            failures=row.failures,
        )

    def start(self, user_id: UUID, secret: bytes) -> None:
        fresh = {"secret": secret, "created_at": utc_now()}
        self._session.execute(
            insert(TwoFactorModel)
            .values(user_id=user_id, last_step=0, failures=0, **fresh)
            .on_conflict_do_update(
                index_elements=[TwoFactorModel.user_id],
                set_=fresh,
                # Never replaces the secret of a protection already on.
                where=TwoFactorModel.enabled_at.is_(None),
            )
        )
        self._session.commit()

    def enable(
        self, user_id: UUID, *, step: int, code_hashes: list[str], keep_session: UUID
    ) -> bool:
        turned_on = self._session.scalar(
            update(TwoFactorModel)
            .where(TwoFactorModel.user_id == user_id, TwoFactorModel.enabled_at.is_(None))
            .values(enabled_at=utc_now(), last_step=step)
            .returning(TwoFactorModel.user_id)
        )
        if turned_on is None:
            self._session.rollback()
            return False
        self._add_recovery(user_id, code_hashes)
        self._session.execute(
            delete(DeviceSessionModel).where(
                DeviceSessionModel.user_id == user_id,
                DeviceSessionModel.session_id.is_distinct_from(keep_session),
            )
        )
        self._session.execute(
            delete(SessionModel).where(
                SessionModel.user_id == user_id, SessionModel.id != keep_session
            )
        )
        self._session.commit()
        return True

    def accept_step(self, user_id: UUID, step: int) -> bool:
        # The condition is the check: of two requests with the same code, only one passes.
        accepted = self._session.scalar(
            update(TwoFactorModel)
            .where(TwoFactorModel.user_id == user_id, TwoFactorModel.last_step < step)
            .values(last_step=step, failures=0)
            .returning(TwoFactorModel.user_id)
        )
        self._session.commit()
        return accepted is not None

    def add_failure(self, user_id: UUID) -> None:
        self._session.execute(
            update(TwoFactorModel)
            .where(TwoFactorModel.user_id == user_id)
            .values(failures=TwoFactorModel.failures + 1)
        )
        self._session.commit()

    def list_recovery(self, user_id: UUID) -> list[tuple[UUID, str]]:
        rows = self._session.execute(
            select(RecoveryCodeModel.id, RecoveryCodeModel.code_hash).where(
                RecoveryCodeModel.user_id == user_id
            )
        )
        return [(row.id, row.code_hash) for row in rows]

    def use_recovery(self, user_id: UUID, code_id: UUID) -> bool:
        used = self._session.scalar(
            delete(RecoveryCodeModel)
            .where(RecoveryCodeModel.id == code_id, RecoveryCodeModel.user_id == user_id)
            .returning(RecoveryCodeModel.id)
        )
        if used is not None:
            self._session.execute(
                update(TwoFactorModel).where(TwoFactorModel.user_id == user_id).values(failures=0)
            )
        self._session.commit()
        return used is not None

    def replace_recovery(self, user_id: UUID, code_hashes: list[str]) -> None:
        self._session.execute(delete(RecoveryCodeModel).where(RecoveryCodeModel.user_id == user_id))
        self._add_recovery(user_id, code_hashes)
        self._session.commit()

    def disable(self, user_id: UUID) -> None:
        self._session.execute(delete(TwoFactorModel).where(TwoFactorModel.user_id == user_id))
        self._session.commit()

    def add_challenge(self, user_id: UUID, token_hash: str, expires_at: datetime) -> None:
        self._session.add(
            LoginChallengeModel(token_hash=token_hash, user_id=user_id, expires_at=expires_at)
        )
        self._session.commit()

    def find_challenge(self, token_hash: str) -> UUID | None:
        return self._session.scalar(
            select(LoginChallengeModel.user_id).where(
                LoginChallengeModel.token_hash == token_hash,
                LoginChallengeModel.expires_at > utc_now(),
            )
        )

    def use_challenge(self, token_hash: str) -> bool:
        used = self._session.scalar(
            delete(LoginChallengeModel)
            .where(LoginChallengeModel.token_hash == token_hash)
            .returning(LoginChallengeModel.user_id)
        )
        self._session.commit()
        return used is not None

    def trust(self, user_id: UUID, *, name: str, token_hash: str, expires_at: datetime) -> None:
        self._session.add(
            TrustedBrowserModel(
                id=uuid4(),
                user_id=user_id,
                token_hash=token_hash,
                name=name,
                created_at=utc_now(),
                expires_at=expires_at,
            )
        )
        self._session.commit()

    def is_trusted(self, user_id: UUID, token_hash: str) -> bool:
        found = self._session.scalar(
            select(TrustedBrowserModel.id).where(
                TrustedBrowserModel.user_id == user_id,
                TrustedBrowserModel.token_hash == token_hash,
                TrustedBrowserModel.expires_at > utc_now(),
            )
        )
        return found is not None

    def list_trusted(self, user_id: UUID) -> list[TrustedBrowser]:
        rows = self._session.scalars(
            select(TrustedBrowserModel)
            .where(
                TrustedBrowserModel.user_id == user_id, TrustedBrowserModel.expires_at > utc_now()
            )
            .order_by(TrustedBrowserModel.created_at)
        )
        return [
            TrustedBrowser(
                id=row.id,
                name=row.name,
                created_at=row.created_at.astimezone(UTC),
                expires_at=row.expires_at.astimezone(UTC),
            )
            for row in rows
        ]

    def remove_trusted(self, user_id: UUID, browser_id: UUID) -> bool:
        removed = self._session.scalar(
            delete(TrustedBrowserModel)
            .where(TrustedBrowserModel.id == browser_id, TrustedBrowserModel.user_id == user_id)
            .returning(TrustedBrowserModel.id)
        )
        self._session.commit()
        return removed is not None

    def _add_recovery(self, user_id: UUID, code_hashes: list[str]) -> None:
        self._session.add_all(
            RecoveryCodeModel(id=uuid4(), user_id=user_id, code_hash=code_hash)
            for code_hash in code_hashes
        )
        self._session.flush()
