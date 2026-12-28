from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta
from uuid import UUID

from chiaro.application.ports import PasswordHasher, SessionRepository, TokenService, UserRepository
from chiaro.domain.entities import User, normalize_email, utc_now
from chiaro.domain.errors import (
    ConflictError,
    ForbiddenError,
    NotFoundError,
    UnauthorizedError,
    ValidationError,
)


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
    ) -> None:
        self._users = users
        self._hasher = hasher
        self._tokens = tokens
        self._sessions = sessions

    def execute(self, *, email: str, password: str) -> AuthResult:
        normalized_email = email.strip().lower()
        user = self._users.get_by_email(normalized_email)
        if user is None:
            # As slow as a real check: the response time must not reveal who has an account.
            self._hasher.hash(password)
        if user is None or not self._hasher.verify(password, user.password_hash):
            raise UnauthorizedError("Invalid email or password.", code="invalid_credentials")
        self._users.mark_seen(user.id, utc_now())
        return _open_session(user, self._tokens, self._sessions)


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

    def execute(self, *, user_id: UUID, name: str) -> User:
        user = self._users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("User not found.", code="user_not_found")
        user.rename(name)
        return self._users.save(user)


class DeleteAccount:
    def __init__(self, users: UserRepository, hasher: PasswordHasher) -> None:
        self._users = users
        self._hasher = hasher

    def execute(self, *, user_id: UUID, password: str) -> None:
        user = self._users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("User not found.", code="user_not_found")
        if not self._hasher.verify(password, user.password_hash):
            raise ValidationError("Wrong password.", code="wrong_password")
        self._users.delete(user_id)


class PurgeInactiveAccounts:
    def __init__(self, users: UserRepository, *, inactive_days: int) -> None:
        self._users = users
        self._inactive = timedelta(days=inactive_days)

    def execute(self) -> int:
        return self._users.delete_inactive(before=utc_now() - self._inactive)
