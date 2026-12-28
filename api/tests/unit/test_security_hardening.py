from __future__ import annotations

import pytest
from pydantic import ValidationError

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
