from __future__ import annotations

import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any, cast
from uuid import UUID, uuid4

from sqlalchemy import CursorResult, delete, func, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from chiaro.domain.entities import Device, DeviceAccess, LoginSession, User, utc_now
from chiaro.domain.errors import ConflictError
from chiaro.infrastructure.models import (
    DeviceSessionModel,
    LoginChallengeModel,
    PasswordResetModel,
    SessionModel,
    TrustedBrowserModel,
    UserModel,
)


def _to_user(model: UserModel) -> User:
    return User(
        id=model.id,
        name=model.name,
        email=model.email,
        password_hash=model.password_hash,
        reminders=tuple(model.reminders),
        created_at=model.created_at.astimezone(UTC),
        updated_at=model.updated_at.astimezone(UTC),
        last_seen_at=model.last_seen_at.astimezone(UTC),
    )


class SqlAlchemyUserRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def get_by_id(self, user_id: UUID) -> User | None:
        model = self._session.get(UserModel, user_id)
        return _to_user(model) if model is not None else None

    def get_by_email(self, email: str) -> User | None:
        stmt = select(UserModel).where(UserModel.email == email.strip().lower())
        model = self._session.scalar(stmt)
        return _to_user(model) if model is not None else None

    def add(self, user: User) -> User:
        model = UserModel(
            id=user.id,
            name=user.name,
            email=user.email,
            password_hash=user.password_hash,
            reminders=list(user.reminders),
            created_at=user.created_at,
            updated_at=user.updated_at,
            last_seen_at=user.last_seen_at,
        )
        self._session.add(model)
        try:
            self._session.commit()
        except IntegrityError as exc:
            # Two sign-ups with the same e-mail at the same moment.
            self._session.rollback()
            raise ConflictError(
                "An account with this email already exists.", code="email_already_registered"
            ) from exc
        return user

    def save(self, user: User) -> User:
        model = self._session.get(UserModel, user.id)
        if model is None:
            return self.add(user)
        model.name = user.name
        model.email = user.email
        model.password_hash = user.password_hash
        model.reminders = list(user.reminders)
        model.updated_at = user.updated_at
        self._session.commit()
        return _to_user(model)

    def count(self) -> int:
        return self._session.scalar(select(func.count()).select_from(UserModel)) or 0

    def lock_and_count(self) -> int:
        self._session.execute(text("SELECT pg_advisory_xact_lock(hashtext('signup'))"))
        return self.count()

    def mark_seen(self, user_id: UUID, now: datetime) -> None:
        # At most one write per day.
        self._session.execute(
            update(UserModel)
            .where(UserModel.id == user_id, UserModel.last_seen_at < now - timedelta(days=1))
            .values(last_seen_at=now)
        )
        self._session.commit()

    def delete(self, user_id: UUID) -> None:
        # Tasks go with the account through ON DELETE CASCADE.
        self._session.execute(delete(UserModel).where(UserModel.id == user_id))
        self._session.commit()

    def delete_inactive(self, *, before: datetime) -> int:
        removed = self._session.scalars(
            delete(UserModel).where(UserModel.last_seen_at < before).returning(UserModel.id)
        ).all()
        self._session.commit()
        return len(removed)


class SqlAlchemySessionRepository:
    def __init__(self, session: Session, *, minutes: int) -> None:
        self._session = session
        self._duration = timedelta(minutes=minutes)

    def start(self, user_id: UUID) -> UUID:
        now = utc_now()
        model = SessionModel(
            id=uuid4(), user_id=user_id, created_at=now, expires_at=now + self._duration
        )
        session_id = model.id
        self._session.add(model)
        self._session.commit()
        return session_id

    def find_user(self, session_id: UUID) -> UUID | None:
        return self._session.scalar(
            select(SessionModel.user_id).where(
                SessionModel.id == session_id, SessionModel.expires_at > utc_now()
            )
        )

    def end(self, session_id: UUID) -> None:
        self._session.execute(delete(SessionModel).where(SessionModel.id == session_id))
        self._session.commit()

    def list_active(self, user_id: UUID) -> list[LoginSession]:
        rows = self._session.scalars(
            select(SessionModel)
            .where(SessionModel.user_id == user_id, SessionModel.expires_at > utc_now())
            .order_by(SessionModel.created_at)
        )
        return [
            LoginSession(
                created_at=row.created_at.astimezone(UTC), expires_at=row.expires_at.astimezone(UTC)
            )
            for row in rows
        ]


def _hash_key(key: str) -> str:
    # The key is 32 random bytes, so a fast hash is enough.
    return hashlib.sha256(key.encode()).hexdigest()


class SqlAlchemyDeviceSessionRepository:
    """The key reads "<device id>.<secret>", so a key already swapped still names its device."""

    def __init__(self, session: Session, *, access_minutes: int, key_days: int) -> None:
        self._session = session
        self._access = timedelta(minutes=access_minutes)
        self._key_life = timedelta(days=key_days)

    def connect(self, user_id: UUID) -> DeviceAccess:
        now = utc_now()
        device = DeviceSessionModel(
            id=uuid4(), user_id=user_id, key_hash="", previous_key_hash=None, created_at=now
        )
        return self._issue(device, now)

    def renew(self, key: str) -> DeviceAccess | None:
        try:
            device_id = UUID(key.partition(".")[0])
        except ValueError:
            return None
        # Two renewals at once wait for each other here.
        device = self._session.scalar(
            select(DeviceSessionModel).where(DeviceSessionModel.id == device_id).with_for_update()
        )
        if device is None:
            return None
        now = utc_now()
        given = _hash_key(key)
        known = given in (device.key_hash, device.previous_key_hash)
        if not known or device.expires_at <= now:
            self._end(device)
            return None
        # Also right when the answer to the last renewal was lost and the old key came back.
        device.previous_key_hash = given
        return self._issue(device, now)

    def confirm(self, session_id: UUID) -> None:
        confirmed = self._session.execute(
            update(DeviceSessionModel)
            .where(
                DeviceSessionModel.session_id == session_id,
                DeviceSessionModel.previous_key_hash.is_not(None),
            )
            .values(previous_key_hash=None)
        )
        if cast(CursorResult[Any], confirmed).rowcount:
            self._session.commit()

    def disconnect(self, session_id: UUID) -> None:
        self._session.execute(
            delete(DeviceSessionModel).where(DeviceSessionModel.session_id == session_id)
        )
        self._session.execute(delete(SessionModel).where(SessionModel.id == session_id))
        self._session.commit()

    def list_active(self, user_id: UUID) -> list[Device]:
        rows = self._session.scalars(
            select(DeviceSessionModel)
            .where(DeviceSessionModel.user_id == user_id, DeviceSessionModel.expires_at > utc_now())
            .order_by(DeviceSessionModel.created_at)
        )
        return [
            Device(
                created_at=row.created_at.astimezone(UTC),
                renewed_at=row.renewed_at.astimezone(UTC),
                expires_at=row.expires_at.astimezone(UTC),
            )
            for row in rows
        ]

    def _issue(self, device: DeviceSessionModel, now: datetime) -> DeviceAccess:
        old_session = device.session_id
        access = SessionModel(
            id=uuid4(), user_id=device.user_id, created_at=now, expires_at=now + self._access
        )
        self._session.add(access)
        self._session.flush()  # The device points to this row.
        key = f"{device.id}.{secrets.token_urlsafe(32)}"
        device.key_hash = _hash_key(key)
        device.session_id = access.id
        device.renewed_at = now
        device.expires_at = now + self._key_life
        issued = DeviceAccess(user_id=device.user_id, session_id=access.id, key=key)
        self._session.add(device)
        self._session.flush()
        if old_session is not None:
            self._session.execute(delete(SessionModel).where(SessionModel.id == old_session))
        self._session.commit()
        return issued

    def _end(self, device: DeviceSessionModel) -> None:
        if device.session_id is not None:
            self._session.execute(delete(SessionModel).where(SessionModel.id == device.session_id))
        self._session.execute(delete(DeviceSessionModel).where(DeviceSessionModel.id == device.id))
        self._session.commit()


class SqlAlchemyPasswordResetRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, *, user_id: UUID, token_hash: str, expires_at: datetime) -> None:
        self._session.add(
            PasswordResetModel(token_hash=token_hash, user_id=user_id, expires_at=expires_at)
        )
        self._session.commit()

    def redeem(self, *, token_hash: str, password_hash: str) -> str | None:
        # Deleting is the check: of two requests with the same link, only one gets the row.
        user_id = self._session.scalar(
            delete(PasswordResetModel)
            .where(
                PasswordResetModel.token_hash == token_hash,
                PasswordResetModel.expires_at > utc_now(),
            )
            .returning(PasswordResetModel.user_id)
        )
        if user_id is None:
            self._session.rollback()
            return None
        email = self._session.scalar(
            update(UserModel)
            .where(UserModel.id == user_id)
            .values(password_hash=password_hash, updated_at=utc_now())
            .returning(UserModel.email)
        )
        self._session.execute(delete(SessionModel).where(SessionModel.user_id == user_id))
        self._session.execute(
            delete(DeviceSessionModel).where(DeviceSessionModel.user_id == user_id)
        )
        self._session.execute(
            delete(PasswordResetModel).where(PasswordResetModel.user_id == user_id)
        )
        # Two-step verification stays on: reading someone's e-mail must not turn it off.
        self._session.execute(
            delete(LoginChallengeModel).where(LoginChallengeModel.user_id == user_id)
        )
        self._session.execute(
            delete(TrustedBrowserModel).where(TrustedBrowserModel.user_id == user_id)
        )
        self._session.commit()
        return email
