from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt
from argon2 import PasswordHasher as Argon2Hasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from chiaro.domain.errors import UnauthorizedError, ValidationError

_SIGNUP = "signup"


class Argon2PasswordHasher:
    def __init__(self) -> None:
        self._hasher = Argon2Hasher()

    def hash(self, password: str) -> str:
        return str(self._hasher.hash(password))

    def verify(self, password: str, password_hash: str) -> bool:
        try:
            return bool(self._hasher.verify(password_hash, password))
        except (VerifyMismatchError, VerificationError, InvalidHashError):
            return False


class JwtTokenService:
    def __init__(self, *, secret: str, expires_minutes: int) -> None:
        self._secret = secret
        self._expires_minutes = expires_minutes

    def create_token(self, *, user_id: UUID, session_id: UUID) -> str:
        now = datetime.now(UTC)
        payload = {
            "sub": str(user_id),
            "jti": str(session_id),
            "iat": now,
            "exp": now + timedelta(minutes=self._expires_minutes),
        }
        return str(jwt.encode(payload, self._secret, algorithm="HS256"))

    def create_signup_token(self, *, email: str, minutes: int = 30) -> str:
        """For the link that confirms an address. Only its `aud` tells it from a session."""
        payload = {
            "email": email,
            "aud": _SIGNUP,
            "exp": datetime.now(UTC) + timedelta(minutes=minutes),
        }
        return str(jwt.encode(payload, self._secret, algorithm="HS256"))

    def read_signup_email(self, token: str) -> str:
        try:
            payload = jwt.decode(
                token,
                self._secret,
                algorithms=["HS256"],
                audience=_SIGNUP,
                options={"require": ["aud", "exp", "email"]},
            )
        except jwt.PyJWTError as exc:
            raise ValidationError(
                "This link is no longer valid.", code="signup_link_invalid"
            ) from exc
        return str(payload["email"])

    def read_session_id(self, token: str) -> UUID:
        try:
            payload = jwt.decode(token, self._secret, algorithms=["HS256"])
            session_id = payload.get("jti")
            if not isinstance(session_id, str):
                raise UnauthorizedError("Invalid session.", code="session_invalid")
            return UUID(session_id)
        except (jwt.PyJWTError, ValueError) as exc:
            raise UnauthorizedError("Session expired or invalid.", code="session_invalid") from exc
