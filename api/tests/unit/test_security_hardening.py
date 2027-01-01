from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from chiaro.http.app import create_app
from chiaro.http.middleware import _safe_request_id
from chiaro.infrastructure.config import Settings


@pytest.mark.parametrize("secret", ["short", "dev-only-secret-change-in-production-32-bytes-min"])
def test_weak_jwt_secret_is_rejected(secret: str) -> None:
    with pytest.raises(ValidationError):
        Settings(database_url="postgresql+psycopg://u:p@localhost/db", jwt_secret=secret)


def test_login_cannot_last_more_than_one_day() -> None:
    with pytest.raises(ValidationError):
        Settings(
            database_url="postgresql://u:p@host/db", jwt_secret="x" * 32, jwt_expires_minutes=1441
        )


@pytest.mark.parametrize("scheme", ["postgres", "postgresql", "postgresql+psycopg"])
def test_provider_database_urls_use_psycopg(scheme: str) -> None:
    settings = Settings(database_url=f"{scheme}://u:p@host/db", jwt_secret="x" * 32)
    assert settings.database_url == "postgresql+psycopg://u:p@host/db"


def test_request_id_sanitizes_untrusted_values() -> None:
    assert _safe_request_id("req-123_abc.1") == "req-123_abc.1"
    # Newlines, spaces, and oversized headers must be replaced by a generated UUID.
    for bad in ["bad\nid", "bad id", "a" * 65, "<script>"]:
        safe = _safe_request_id(bad)
        assert safe != bad
        assert len(safe) == 36


def test_vercel_mode_hides_docs_and_sets_security_headers() -> None:
    settings = Settings(
        database_url="postgresql+psycopg://u:p@localhost/db",
        jwt_secret="x" * 32,
        vercel=True,
    )
    app = create_app(settings=settings)
    client = TestClient(app)

    for path in ("/docs", "/redoc", "/openapi.json"):
        assert client.get(path).status_code == 404

    health = client.get("/health", headers={"X-Request-ID": "bad\nheader"})
    assert health.status_code == 200
    assert health.headers["X-Content-Type-Options"] == "nosniff"
    assert health.headers["X-Frame-Options"] == "DENY"
    assert health.headers["Referrer-Policy"] == "no-referrer"
    assert "\n" not in health.headers["X-Request-ID"]
