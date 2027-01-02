from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import jwt
import pytest
from cryptography.exceptions import InvalidTag
from fastapi.testclient import TestClient
from pydantic import ValidationError

from chiaro.domain.errors import UnauthorizedError
from chiaro.http.app import create_app
from chiaro.http.middleware import _safe_request_id
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.security import Argon2PasswordHasher, JwtTokenService
from chiaro.infrastructure.totp import TotpService


@pytest.mark.parametrize("secret", ["short", "dev-only-secret-change-in-production-32-bytes-min"])
def test_weak_jwt_secret_is_rejected(secret: str) -> None:
    with pytest.raises(ValidationError):
        Settings(database_url="postgresql+psycopg://u:p@localhost/db", jwt_secret=secret)


@pytest.mark.parametrize("bad_key", ["abc", "z" * 64, "a" * 63, "a" * 65])
def test_invalid_mfa_encryption_key_is_rejected(bad_key: str) -> None:
    with pytest.raises(ValidationError):
        Settings(
            database_url="postgresql+psycopg://u:p@localhost/db",
            jwt_secret="x" * 32,
            mfa_encryption_key=bad_key,
        )


def test_login_cannot_last_more_than_one_day() -> None:
    with pytest.raises(ValidationError):
        Settings(
            database_url="postgresql://u:p@host/db", jwt_secret="x" * 32, jwt_expires_minutes=1441
        )


@pytest.mark.parametrize("scheme", ["postgres", "postgresql", "postgresql+psycopg"])
def test_provider_database_urls_use_psycopg(scheme: str) -> None:
    settings = Settings(database_url=f"{scheme}://u:p@host/db", jwt_secret="x" * 32)
    assert settings.database_url == "postgresql+psycopg://u:p@host/db"


def test_jwt_rejects_forged_expired_alg_none_and_missing_jti() -> None:
    secret = "a" * 32
    service = JwtTokenService(secret=secret, expires_minutes=60)
    now = datetime.now(UTC)

    # Signed with a different secret
    wrong_secret = jwt.encode(
        {"sub": str(uuid4()), "jti": str(uuid4()), "iat": now, "exp": now + timedelta(minutes=10)},
        "b" * 32,
        algorithm="HS256",
    )
    # Unsigned alg=none token
    alg_none = jwt.encode(
        {"sub": str(uuid4()), "jti": str(uuid4()), "iat": now, "exp": now + timedelta(minutes=10)},
        key="",
        algorithm="none",
    )
    # Expired token
    expired = jwt.encode(
        {
            "sub": str(uuid4()),
            "jti": str(uuid4()),
            "iat": now - timedelta(hours=2),
            "exp": now - timedelta(hours=1),
        },
        secret,
        algorithm="HS256",
    )
    # Missing jti claim
    no_jti = jwt.encode(
        {"sub": str(uuid4()), "iat": now, "exp": now + timedelta(minutes=10)},
        secret,
        algorithm="HS256",
    )

    for bad_token in (wrong_secret, alg_none, expired, no_jti, "not-a-jwt"):
        with pytest.raises(UnauthorizedError):
            service.read_session_id(str(bad_token))


def test_argon2_rejects_wrong_password_and_corrupted_hashes() -> None:
    hasher = Argon2PasswordHasher()
    digest = hasher.hash("SenhaForte123!")
    assert hasher.verify("SenhaForte123!", digest) is True
    assert hasher.verify("SenhaErrada123!", digest) is False
    assert hasher.verify("SenhaForte123!", "corrupted-hash") is False


def test_totp_encryption_binds_to_user_and_detects_tampering() -> None:
    totp = TotpService("01" * 32)
    user_a = uuid4()
    user_b = uuid4()
    secret = totp.new_secret()
    encrypted = totp.encrypt(secret, user_a)

    # A secret copied to another user's row must fail AES-GCM AAD verification.
    with pytest.raises(InvalidTag):
        totp.match(encrypted, user_b, "123456", datetime.now(UTC))

    # Flipping a byte in ciphertext must also fail authentication.
    tampered = bytearray(encrypted)
    tampered[-1] ^= 0xFF
    with pytest.raises(InvalidTag):
        totp.match(bytes(tampered), user_a, "123456", datetime.now(UTC))


def test_request_id_sanitizes_untrusted_values() -> None:
    assert _safe_request_id("req-123_abc.1") == "req-123_abc.1"
    # Newlines, spaces, and oversized headers must be replaced by a generated UUID.
    for bad in ["bad\nid", "bad\rid", "bad id", "a" * 65, "<script>"]:
        safe = _safe_request_id(bad)
        assert safe != bad
        assert len(safe) == 36


def test_vercel_mode_hides_docs_sets_headers_and_blocks_untrusted_cors() -> None:
    settings = Settings(
        database_url="postgresql+psycopg://u:p@localhost/db",
        jwt_secret="x" * 32,
        vercel=True,
        cors_origins="https://chiaro-task-management.vercel.app",
    )
    app = create_app(settings=settings)
    client = TestClient(app)

    for path in ("/docs", "/redoc", "/openapi.json"):
        res = client.get(path)
        assert res.status_code == 404
        assert res.headers["X-Content-Type-Options"] == "nosniff"
        assert res.headers["X-Frame-Options"] == "DENY"

    health = client.get(
        "/health",
        headers={"X-Request-ID": "bad\nheader", "Origin": "https://evil.example"},
    )
    assert health.status_code == 200
    assert health.headers["X-Content-Type-Options"] == "nosniff"
    assert health.headers["X-Frame-Options"] == "DENY"
    assert health.headers["Referrer-Policy"] == "no-referrer"
    assert "\n" not in health.headers["X-Request-ID"]
    assert "access-control-allow-origin" not in {k.lower() for k in health.headers}


def test_validation_error_never_echoes_passwords_or_raw_input() -> None:
    settings = Settings(database_url="postgresql+psycopg://u:p@localhost/db", jwt_secret="x" * 32)
    client = TestClient(create_app(settings=settings))

    # Short password triggers 422 validation error; the typed secret must not be echoed back.
    res = client.post(
        "/auth/register/confirm",
        json={"token": "link", "name": "Ana", "password": "123"},
    )
    assert res.status_code == 422
    assert "123" not in res.text
    for item in res.json()["detail"]:
        assert "input" not in item


def test_maintenance_purge_requires_valid_cron_secret() -> None:
    # Without CRON_SECRET configured, endpoint must always deny access.
    no_secret = Settings(database_url="postgresql+psycopg://u:p@localhost/db", jwt_secret="x" * 32)
    client_no_secret = TestClient(create_app(settings=no_secret))
    assert client_no_secret.get("/maintenance/purge").status_code == 401

    with_secret = Settings(
        database_url="postgresql+psycopg://u:p@localhost/db",
        jwt_secret="x" * 32,
        cron_secret="super-secret-cron-token",
    )
    client = TestClient(create_app(settings=with_secret))
    assert client.get("/maintenance/purge").status_code == 401
    assert (
        client.get("/maintenance/purge", headers={"Authorization": "Bearer wrong"}).status_code
        == 401
    )
    assert (
        client.get(
            "/maintenance/purge", headers={"Authorization": "Basic super-secret-cron-token"}
        ).status_code
        == 401
    )


def test_asking_for_a_link_takes_longer_than_the_slowest_send() -> None:
    """Otherwise a slow provider makes the answer for a real account take longer."""
    from chiaro.infrastructure.email import SEND_TIMEOUT_SECONDS

    minimum = Settings.model_fields["password_reset_min_seconds"].default
    assert minimum > SEND_TIMEOUT_SECONDS


def test_signup_and_session_tokens_never_stand_for_each_other() -> None:
    from uuid import uuid4

    from chiaro.domain.errors import UnauthorizedError, ValidationError
    from chiaro.infrastructure.security import JwtTokenService

    tokens = JwtTokenService(secret="s" * 32, expires_minutes=60)
    signup = tokens.create_signup_token(email="ana@chiaro.app")
    assert tokens.read_signup_email(signup) == "ana@chiaro.app"
    with pytest.raises(UnauthorizedError):
        tokens.read_session_id(signup)
    session = tokens.create_token(user_id=uuid4(), session_id=uuid4())
    with pytest.raises(ValidationError):
        tokens.read_signup_email(session)


def test_an_expired_signup_link_is_refused() -> None:
    from chiaro.domain.errors import ValidationError
    from chiaro.infrastructure.security import JwtTokenService

    tokens = JwtTokenService(secret="s" * 32, expires_minutes=60)
    old = tokens.create_signup_token(email="ana@chiaro.app", minutes=-1)
    with pytest.raises(ValidationError, match="no longer valid"):
        tokens.read_signup_email(old)
