from __future__ import annotations

import hashlib
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Protocol
from uuid import UUID

from chiaro.application.ports import PasswordHasher, UserRepository
from chiaro.domain.entities import User, utc_now
from chiaro.domain.errors import (
    ConflictError,
    ForbiddenError,
    MfaRequiredError,
    NotFoundError,
    UnauthorizedError,
    ValidationError,
)
from chiaro.domain.two_factor import (
    MAX_FAILURES,
    RECOVERY_CODES,
    TrustedBrowser,
    TwoFactor,
    clean_code,
    is_app_code,
    is_recovery_code,
    new_recovery_code,
)

CHALLENGE_MINUTES = 5
TRUST_DAYS = 30


class TwoFactorRepository(Protocol):
    def get(self, user_id: UUID) -> TwoFactor | None: ...

    def start(self, user_id: UUID, secret: bytes) -> None:
        """Replaces a set-up that was never finished."""
        ...

    def enable(
        self, user_id: UUID, *, step: int, code_hashes: list[str], keep_session: UUID
    ) -> bool:
        """In one transaction: turns it on and ends every other session and phone."""
        ...

    def accept_step(self, user_id: UUID, step: int) -> bool:
        """False when this code, or a later one, was already used."""
        ...

    def add_failure(self, user_id: UUID) -> None: ...

    def list_recovery(self, user_id: UUID) -> list[tuple[UUID, str]]: ...

    def use_recovery(self, user_id: UUID, code_id: UUID) -> bool: ...

    def replace_recovery(self, user_id: UUID, code_hashes: list[str]) -> None: ...

    def disable(self, user_id: UUID) -> None: ...

    def add_challenge(self, user_id: UUID, token_hash: str, expires_at: datetime) -> None: ...

    def find_challenge(self, token_hash: str) -> UUID | None: ...

    def use_challenge(self, token_hash: str) -> bool: ...

    def trust(self, user_id: UUID, *, name: str, token_hash: str, expires_at: datetime) -> None: ...

    def is_trusted(self, user_id: UUID, token_hash: str) -> bool: ...

    def list_trusted(self, user_id: UUID) -> list[TrustedBrowser]: ...

    def remove_trusted(self, user_id: UUID, browser_id: UUID) -> bool: ...


class CodeService(Protocol):
    @property
    def available(self) -> bool: ...

    def new_secret(self) -> str: ...

    def uri(self, secret: str, account: str) -> str: ...

    def encrypt(self, secret: str, user_id: UUID) -> bytes: ...

    def match(self, encrypted: bytes, user_id: UUID, code: str, now: datetime) -> int | None: ...


def _digest(token: str) -> str:
    # Tokens are 32 random bytes, so a fast hash is enough.
    return hashlib.sha256(token.encode()).hexdigest()


def _wrong_code() -> ValidationError:
    return ValidationError("Wrong code, or already used.", code="mfa_code_invalid")


def _unavailable() -> ForbiddenError:
    return ForbiddenError("Two-step verification is unavailable.", code="mfa_unavailable")


class SecondStep:
    """The code asked for after the password."""

    def __init__(
        self, factors: TwoFactorRepository, codes: CodeService, hasher: PasswordHasher
    ) -> None:
        self._factors = factors
        self._codes = codes
        self._hasher = hasher

    def is_on(self, user_id: UUID) -> bool:
        factor = self._factors.get(user_id)
        return factor is not None and factor.enabled_at is not None

    def require(self, user_id: UUID, *, trusted_token: str | None = None) -> None:
        """Stops the sign-in, unless it is off or this browser is trusted."""
        if not self.is_on(user_id):
            return
        if trusted_token and self._factors.is_trusted(user_id, _digest(trusted_token)):
            return
        challenge = secrets.token_urlsafe(32)
        self._factors.add_challenge(
            user_id, _digest(challenge), utc_now() + timedelta(minutes=CHALLENGE_MINUTES)
        )
        raise MfaRequiredError(challenge)

    def owner_of(self, challenge: str) -> UUID:
        user_id = self._factors.find_challenge(_digest(challenge))
        if user_id is None:
            raise UnauthorizedError("Sign in again.", code="mfa_expired")
        return user_id

    def finish(self, challenge: str, code: str) -> UUID:
        """Swaps the challenge and a right code for the account's id, once."""
        user_id = self.owner_of(challenge)
        self.check(user_id, code)
        if not self._factors.use_challenge(_digest(challenge)):
            raise UnauthorizedError("Sign in again.", code="mfa_expired")
        return user_id

    def check(self, user_id: UUID, typed: str) -> None:
        factor = self._factors.get(user_id)
        if factor is None or factor.enabled_at is None:
            raise ConflictError("Two-step verification is off.", code="mfa_off")
        code = clean_code(typed)
        if is_recovery_code(code):
            self._check_recovery(user_id, code)
        elif is_app_code(code):
            self._check_app(factor, code)
        else:
            raise _wrong_code()

    def _check_app(self, factor: TwoFactor, code: str) -> None:
        if factor.failures >= MAX_FAILURES:
            raise ForbiddenError("Use a recovery code.", code="mfa_locked")
        if not self._codes.available:
            raise _unavailable()
        step = self._codes.match(factor.secret, factor.user_id, code, utc_now())
        if step is None or not self._factors.accept_step(factor.user_id, step):
            self._factors.add_failure(factor.user_id)
            raise _wrong_code()

    def _check_recovery(self, user_id: UUID, code: str) -> None:
        for code_id, code_hash in self._factors.list_recovery(user_id):
            if self._hasher.verify(code, code_hash):
                if self._factors.use_recovery(user_id, code_id):
                    return
                break
        raise _wrong_code()

    def trust_browser(self, user_id: UUID, name: str) -> str:
        token = secrets.token_urlsafe(32)
        self._factors.trust(
            user_id,
            name=name,
            token_hash=_digest(token),
            expires_at=utc_now() + timedelta(days=TRUST_DAYS),
        )
        return token


@dataclass(frozen=True)
class Setup:
    secret: str
    uri: str


class ManageTwoFactor:
    """Every change asks for the password: an open session is not enough."""

    def __init__(
        self,
        users: UserRepository,
        factors: TwoFactorRepository,
        codes: CodeService,
        hasher: PasswordHasher,
    ) -> None:
        self._users = users
        self._factors = factors
        self._codes = codes
        self._hasher = hasher
        self._second_step = SecondStep(factors, codes, hasher)

    def start(self, *, user_id: UUID, password: str) -> Setup:
        if not self._codes.available:
            raise _unavailable()
        user = self._check_password(user_id, password)
        if self._second_step.is_on(user_id):
            raise ConflictError("Two-step verification is already on.", code="mfa_on")
        secret = self._codes.new_secret()
        self._factors.start(user_id, self._codes.encrypt(secret, user_id))
        return Setup(secret=secret, uri=self._codes.uri(secret, user.email))

    def enable(self, *, user_id: UUID, code: str, session_id: UUID) -> list[str]:
        """Only a right code turns it on, so a bad set-up cannot lock anyone out."""
        if not self._codes.available:
            raise _unavailable()
        factor = self._factors.get(user_id)
        if factor is None or factor.enabled_at is not None:
            raise ConflictError("Start again.", code="mfa_not_started")
        typed = clean_code(code)
        step = (
            self._codes.match(factor.secret, user_id, typed, utc_now())
            if is_app_code(typed)
            else None
        )
        if step is None:
            raise _wrong_code()
        recovery, hashes = self._new_recovery()
        if not self._factors.enable(
            user_id, step=step, code_hashes=hashes, keep_session=session_id
        ):
            raise ConflictError("Start again.", code="mfa_not_started")
        return recovery

    def disable(self, *, user_id: UUID, password: str, code: str) -> None:
        self._check_password(user_id, password)
        self._second_step.check(user_id, code)
        self._factors.disable(user_id)

    def renew_recovery(self, *, user_id: UUID, password: str, code: str) -> list[str]:
        self._check_password(user_id, password)
        self._second_step.check(user_id, code)
        recovery, hashes = self._new_recovery()
        self._factors.replace_recovery(user_id, hashes)
        return recovery

    def _new_recovery(self) -> tuple[list[str], list[str]]:
        recovery = [new_recovery_code() for _ in range(RECOVERY_CODES)]
        return recovery, [self._hasher.hash(clean_code(code)) for code in recovery]

    def _check_password(self, user_id: UUID, password: str) -> User:
        user = self._users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("User not found.", code="user_not_found")
        if not self._hasher.verify(password, user.password_hash):
            raise ValidationError("Wrong password.", code="wrong_password")
        return user
