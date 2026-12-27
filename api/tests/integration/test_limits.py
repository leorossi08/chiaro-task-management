from __future__ import annotations

from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import Engine, update
from sqlalchemy.orm import Session

from chiaro.domain.entities import utc_now
from chiaro.http.app import create_app
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.models import UserModel


def _client(engine: Engine) -> TestClient:
    settings = Settings(
        database_url=engine.url.render_as_string(hide_password=False),
        jwt_secret="test-secret-with-at-least-thirty-two-bytes-length",
        cookie_secure=False,
        max_users=1,
        max_tasks_per_user=2,
        cron_secret="cron-test-secret",
    )
    return TestClient(create_app(settings=settings, engine=engine))


def _register(client: TestClient, email: str) -> int:
    body = {"name": "Pessoa", "email": email, "password": "secret1234"}
    return int(client.post("/auth/register", json=body).status_code)


def test_account_and_task_limits(pg_engine: Engine, pg_session: Session) -> None:
    del pg_session
    client = _client(pg_engine)
    assert _register(client, "a@chiaro.app") == 201

    first = client.post("/tasks", json={"title": "um"}).json()
    client.delete(f"/tasks/{first['id']}")  # trash still counts
    second = client.post("/tasks", json={"title": "dois"}).json()
    full = client.post("/tasks", json={"title": "três"})
    assert full.status_code == 409
    assert full.json()["error"] == "task_limit_reached"
    assert client.post(f"/tasks/{second['id']}/duplicate").status_code == 409

    assert _register(client, "b@chiaro.app") == 403


def test_inactive_accounts_are_removed(pg_engine: Engine, pg_session: Session) -> None:
    client = _client(pg_engine)
    assert _register(client, "a@chiaro.app") == 201
    assert client.get("/maintenance/purge").status_code == 401

    pg_session.execute(update(UserModel).values(last_seen_at=utc_now() - timedelta(days=91)))
    pg_session.commit()
    res = client.get("/maintenance/purge", headers={"authorization": "Bearer cron-test-secret"})
    assert res.json() == {"removed_accounts": 1}
    assert _register(client, "b@chiaro.app") == 201
