from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta
from typing import Protocol
from uuid import UUID

from chiaro.application.ports import (
    DeviceSessionRepository,
    PasswordHasher,
    SessionRepository,
    TokenService,
    UserRepository,
)
from chiaro.domain.entities import DeviceAccess, User, normalize_email, utc_now
from chiaro.domain.errors import (
    ConflictError,
    ForbiddenError,
    NotFoundError,
    UnauthorizedError,
    ValidationError,
)


class SignInGate(Protocol):
    """Two-step verification, as the sign-in sees it."""

    def require(self, user_id: UUID, *, trusted_token: str | None = None) -> None:
        """Raises MfaRequiredError when a code is still missing."""
        ...

    def finish(self, challenge: str, code: str) -> UUID: ...


class DeletionGate(Protocol):
    def is_on(self, user_id: UUID) -> bool: ...

    def check(self, user_id: UUID, typed: str) -> None: ...


def _validate_password(password: str) -> None:
    if len(password) < 8 or len(password) > 128:
        raise ValidationError(
            "Password must be between 8 and 128 characters.",
            code="invalid_password",
        )


@dataclass(frozen=True)
class AuthResult:
    user: User
    token: str


def _open_session(user: User, tokens: TokenService, sessions: SessionRepository) -> AuthResult:
    session_id = sessions.start(user.id)
    return AuthResult(user=user, token=tokens.create_token(user_id=user.id, session_id=session_id))


def check_password(
    users: UserRepository, hasher: PasswordHasher, *, email: str, password: str
) -> User:
    user = users.get_by_email(email.strip().lower())
    if user is None:
        # As slow as a real check: the response time must not reveal who has an account.
        hasher.hash(password)
    if user is None or not hasher.verify(password, user.password_hash):
        raise UnauthorizedError("Invalid email or password.", code="invalid_credentials")
    return user


def _signed_in(users: UserRepository, user_id: UUID) -> User:
    user = users.get_by_id(user_id)
    if user is None:
        raise UnauthorizedError("Sign in again.", code="mfa_expired")
    users.mark_seen(user.id, utc_now())
    return user


class RegisterUser:
    def __init__(
        self,
        users: UserRepository,
        hasher: PasswordHasher,
        tokens: TokenService,
        sessions: SessionRepository,
        max_users: int = 50,
    ) -> None:
        self._users = users
        self._hasher = hasher
        self._tokens = tokens
        self._sessions = sessions
        self._max_users = max_users

    def execute(self, *, name: str, email: str, password: str) -> AuthResult:
        normalized_email = normalize_email(email)
        _validate_password(password)
        if self._users.get_by_email(normalized_email) is not None:
            raise ConflictError(
                "An account with this email already exists.",
                code="email_already_registered",
            )
        # Hash first: the count below holds a lock until the account is saved.
        user = User.create(
            name=name,
            email=normalized_email,
            password_hash=self._hasher.hash(password),
        )
        if self._users.lock_and_count() >= self._max_users:
            raise ForbiddenError("Sign-ups are closed.", code="signups_closed")
        saved = self._users.add(user)
        return _open_session(saved, self._tokens, self._sessions)


class LoginUser:
    def __init__(
        self,
        users: UserRepository,
        hasher: PasswordHasher,
        tokens: TokenService,
        sessions: SessionRepository,
        gate: SignInGate,
    ) -> None:
        self._users = users
        self._hasher = hasher
        self._tokens = tokens
        self._sessions = sessions
        self._gate = gate

    def execute(self, *, email: str, password: str, trusted_token: str | None = None) -> AuthResult:
        user = check_password(self._users, self._hasher, email=email, password=password)
        self._gate.require(user.id, trusted_token=trusted_token)
        return self._open(user.id)

    def verify(self, *, challenge: str, code: str) -> AuthResult:
        return self._open(self._gate.finish(challenge, code))

    def _open(self, user_id: UUID) -> AuthResult:
        return _open_session(_signed_in(self._users, user_id), self._tokens, self._sessions)


@dataclass(frozen=True)
class DeviceAuthResult:
    user: User
    token: str
    key: str


class ConnectDevice:
    """Signs a phone in. It keeps the key and never the password."""

    def __init__(
        self,
        users: UserRepository,
        hasher: PasswordHasher,
        tokens: TokenService,
        devices: DeviceSessionRepository,
        gate: SignInGate,
    ) -> None:
        self._users = users
        self._hasher = hasher
        self._tokens = tokens
        self._devices = devices
        self._gate = gate

    def execute(self, *, email: str, password: str) -> DeviceAuthResult:
        user = check_password(self._users, self._hasher, email=email, password=password)
        self._gate.require(user.id)
        return self._connect(user.id)

    def verify(self, *, challenge: str, code: str) -> DeviceAuthResult:
        return self._connect(self._gate.finish(challenge, code))

    def _connect(self, user_id: UUID) -> DeviceAuthResult:
        user = _signed_in(self._users, user_id)
        return _device_result(user, self._devices.connect(user.id), self._tokens)


class RenewDevice:
    def __init__(
        self, users: UserRepository, tokens: TokenService, devices: DeviceSessionRepository
    ) -> None:
        self._users = users
        self._tokens = tokens
        self._devices = devices

    def execute(self, *, key: str) -> DeviceAuthResult:
        access = self._devices.renew(key)
        user = None if access is None else self._users.get_by_id(access.user_id)
        if access is None or user is None:
            raise UnauthorizedError("Sign in again on this device.", code="device_key_invalid")
        return _device_result(user, access, self._tokens)


def _device_result(user: User, access: DeviceAccess, tokens: TokenService) -> DeviceAuthResult:
    token = tokens.create_token(user_id=user.id, session_id=access.session_id)
    return DeviceAuthResult(user=user, token=token, key=access.key)


class LogoutUser:
    """Ends the session on the server: a copy of the token stops working too."""

    def __init__(self, tokens: TokenService, sessions: SessionRepository) -> None:
        self._tokens = tokens
        self._sessions = sessions

    def execute(self, *, token: str) -> None:
        try:
            session_id = self._tokens.read_session_id(token)
        except UnauthorizedError:
            return  # Nothing left to end.
        self._sessions.end(session_id)


class GetProfile:
    def __init__(self, users: UserRepository) -> None:
        self._users = users

    def execute(self, *, user_id: UUID) -> User:
        user = self._users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("User not found.", code="user_not_found")
        return user


class UpdateProfile:
    def __init__(self, users: UserRepository) -> None:
        self._users = users

    def execute(
        self, *, user_id: UUID, name: str | None = None, reminders: list[int] | None = None
    ) -> User:
        user = self._users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("User not found.", code="user_not_found")
        if name is not None:
            user.rename(name)
        if reminders is not None:
            user.choose_reminders(reminders)
        return self._users.save(user)


class DeleteAccount:
    def __init__(self, users: UserRepository, hasher: PasswordHasher, gate: DeletionGate) -> None:
        self._users = users
        self._hasher = hasher
        self._gate = gate

    def execute(self, *, user_id: UUID, password: str, code: str | None = None) -> None:
        user = self._users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("User not found.", code="user_not_found")
        if not self._hasher.verify(password, user.password_hash):
            raise ValidationError("Wrong password.", code="wrong_password")
        if self._gate.is_on(user_id):
            if not code:
                raise ValidationError("A code is also needed.", code="mfa_code_required")
            self._gate.check(user_id, code)
        self._users.delete(user_id)


class PurgeInactiveAccounts:
    def __init__(self, users: UserRepository, *, inactive_days: int) -> None:
        self._users = users
        self._inactive = timedelta(days=inactive_days)

    def execute(self) -> int:
        return self._users.delete_inactive(before=utc_now() - self._inactive)
