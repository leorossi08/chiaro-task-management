from __future__ import annotations

import hashlib
from collections.abc import Generator
from datetime import timedelta
from itertools import count

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, update
from sqlalchemy.orm import Session

from chiaro.domain.entities import User, utc_now
from chiaro.http.app import create_app
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.models import AuthAttemptModel, PasswordResetModel
from chiaro.infrastructure.repositories import SqlAlchemyUserRepository
from chiaro.infrastructure.security import Argon2PasswordHasher

EMAIL = "vitima@chiaro.app"
PASSWORD = "senha-certa-123"  # gitleaks:allow (test account)
LIMIT = 50
_ips = count(1)


@pytest.fixture()
def client(pg_engine: Engine, pg_session: Session) -> Generator[TestClient, None, None]:
    """Behind Vercel, where each request can come from another address."""
    settings = Settings(
        database_url=str(pg_engine.url.render_as_string(hide_password=False)),
        jwt_secret="test-secret-with-at-least-thirty-two-bytes-length",
        cookie_secure=False,
        vercel=True,
    )
    user = User.create(
        name="Vítima", email=EMAIL, password_hash=Argon2PasswordHasher().hash(PASSWORD)
    )
    SqlAlchemyUserRepository(pg_session).add(user)
    with TestClient(create_app(settings=settings, engine=pg_engine)) as test_client:
        yield test_client


def _login(client: TestClient, password: str, *, ip: str | None = None, email: str = EMAIL) -> int:
    address = ip or f"198.51.{next(_ips) // 250}.{next(_ips) % 250}"
    res = client.post(
        "/auth/login",
        json={"email": email, "password": password},
        headers={"X-Forwarded-For": address},
    )
    return int(res.status_code)


def _attack(client: TestClient, times: int, email: str = EMAIL) -> None:
    for _ in range(times):
        assert _login(client, "errada-000", email=email) == 401


def test_many_addresses_reach_a_ceiling_for_the_account(client: TestClient) -> None:
    _attack(client, LIMIT)
    # Even the right password waits: the guesses stop, and so does the owner, for a while.
    assert _login(client, PASSWORD) == 429


def test_one_address_cannot_lock_the_account_for_the_others(client: TestClient) -> None:
    for _ in range(LIMIT + 10):
        _login(client, "errada-000", ip="203.0.113.7")
    assert _login(client, PASSWORD) == 200


def test_the_lock_ends_with_the_window(client: TestClient, pg_session: Session) -> None:
    _attack(client, LIMIT)
    pg_session.execute(
        update(AuthAttemptModel).values(created_at=utc_now() - timedelta(minutes=16))
    )
    pg_session.commit()
    assert _login(client, PASSWORD) == 200


def test_a_new_password_ends_the_lock(client: TestClient, pg_session: Session) -> None:
    _attack(client, LIMIT)
    user = SqlAlchemyUserRepository(pg_session).get_by_email(EMAIL)
    assert user is not None
    token = "link-de-recuperacao"
    pg_session.add(
        PasswordResetModel(
            token_hash=hashlib.sha256(token.encode()).hexdigest(),
            user_id=user.id,
            expires_at=utc_now() + timedelta(minutes=30),
        )
    )
    pg_session.commit()
    new_password = "senha-nova-456"
    res = client.post("/auth/password/reset", json={"token": token, "password": new_password})
    assert res.status_code == 204
    assert _login(client, new_password) == 200


def test_signing_in_does_not_clear_the_count_of_an_attack(client: TestClient) -> None:
    _attack(client, LIMIT - 1)
    assert _login(client, PASSWORD) == 200
    # Only this sign-in left the count: the attack still has one try.
    assert _login(client, "errada-000") == 401
    assert _login(client, "errada-000") == 429


def test_an_address_without_account_gets_the_same_answer(client: TestClient) -> None:
    _attack(client, LIMIT, email="ninguem@chiaro.app")
    assert _login(client, "qualquer", email="ninguem@chiaro.app") == 429
