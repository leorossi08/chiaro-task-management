from __future__ import annotations

import io
import logging
from collections.abc import Generator
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session
from tests.accounts import sign_up
from tests.integration.two_step import Clock, turn_on

from chiaro.application import two_factor
from chiaro.application.signup import ConfirmSignup
from chiaro.domain.entities import utc_now
from chiaro.infrastructure.db import Base
from chiaro.infrastructure.models import SessionModel
from chiaro.infrastructure.repositories import SqlAlchemyUserRepository

PASSWORD = "senha-secreta-1"
ANA = {"name": "Ana", "email": "ana@chiaro.app", "password": PASSWORD}


# A link that need not be real: these fail before it is read, or without reading it.
LINK = {"token": "link", "name": ANA["name"], "password": PASSWORD}


@pytest.fixture()
def logs(api_client: TestClient) -> Generator[io.StringIO, None, None]:
    del api_client  # The application configures the handler this fixture reads.
    handler = logging.getLogger("chiaro").handlers[0]
    assert isinstance(handler, logging.StreamHandler)
    output = io.StringIO()
    previous = handler.setStream(output)
    yield output
    if previous is not None:
        handler.setStream(previous)


def test_logout_ends_the_session_everywhere(api_client: TestClient) -> None:
    sign_up(api_client, ANA)
    copied = api_client.cookies["chiaro_session"]
    api_client.post("/auth/logout")

    api_client.cookies.set("chiaro_session", copied)
    assert api_client.get("/auth/me").status_code == 401
    # Signing out twice is harmless.
    assert api_client.post("/auth/logout").status_code == 204


def test_logout_keeps_other_devices_signed_in(api_client: TestClient) -> None:
    sign_up(api_client, ANA)
    first_device = api_client.cookies["chiaro_session"]
    api_client.cookies.clear()
    api_client.post("/auth/login", json={"email": ANA["email"], "password": PASSWORD})
    api_client.post("/auth/logout")

    api_client.cookies.clear()
    api_client.cookies.set("chiaro_session", first_device)
    assert api_client.get("/auth/me").status_code == 200


def test_session_lasts_one_day(api_client: TestClient, pg_session: Session) -> None:
    res = sign_up(api_client, ANA)
    assert "Max-Age=86400" in res.headers["set-cookie"]
    stored = pg_session.scalars(select(SessionModel)).one()
    assert stored.expires_at - stored.created_at == timedelta(days=1)

    pg_session.execute(update(SessionModel).values(expires_at=utc_now()))
    pg_session.commit()
    assert api_client.get("/auth/me").status_code == 401


def test_simultaneous_sign_ups_with_one_email(
    api_client: TestClient, logs: io.StringIO, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Every request passes the first check, as when they arrive at the same moment.
    monkeypatch.setattr(SqlAlchemyUserRepository, "get_by_email", lambda self, email: None)
    tokens = api_client.app.state.token_service  # type: ignore[attr-defined]
    body = {"token": tokens.create_signup_token(email=ANA["email"]), **ANA}
    del body["email"]
    with ThreadPoolExecutor(4) as pool:
        found = list(
            pool.map(
                lambda _: api_client.post("/auth/register/confirm", json=body).status_code,
                range(4),
            )
        )
    assert sorted(found) == [201, 409, 409, 409]
    assert "ana@" not in logs.getvalue()


def test_text_the_database_refuses_is_a_validation_error(
    api_client: TestClient, logs: io.StringIO
) -> None:
    sign_up(api_client, ANA)
    res = api_client.post("/tasks", json={"title": "Consulta", "description": "privado\x00"})
    assert res.status_code == 422
    assert res.json()["error"] == "validation_error"
    assert "privado" not in logs.getvalue()


def test_unexpected_errors_are_logged_without_their_message(
    api_client: TestClient, logs: io.StringIO, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(*_args: object, **_kwargs: object) -> None:
        raise RuntimeError("ana@chiaro.app") from ValueError(PASSWORD)

    monkeypatch.setattr(ConfirmSignup, "execute", fail)
    res = api_client.post("/auth/register/confirm", json=LINK, headers={"X-Request-ID": "req-500"})
    assert res.status_code == 500
    assert res.json()["error"] == "internal_error"
    assert res.headers["X-Request-ID"] == "req-500"
    written = logs.getvalue()
    assert "RuntimeError < ValueError" in written
    assert "routes/auth.py" in written
    assert "ana@" not in written
    assert PASSWORD not in written


def test_unexpected_errors_reach_the_site_on_another_origin(
    api_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Without CORS headers the browser hides the 500, and the site shows "offline"."""

    def fail(*_args: object, **_kwargs: object) -> None:
        raise RuntimeError("boom")

    monkeypatch.setattr(ConfirmSignup, "execute", fail)
    origin = "http://localhost:5173"
    res = api_client.post("/auth/register/confirm", json=LINK, headers={"Origin": origin})
    assert res.status_code == 500
    assert res.headers.get("access-control-allow-origin") == origin
    assert res.headers.get("access-control-allow-credentials") == "true"


def test_refused_password_is_not_sent_back(api_client: TestClient) -> None:
    res = api_client.post("/auth/register/confirm", json={**LINK, "password": "curta1"})
    assert res.status_code == 422
    assert res.json()["detail"][0]["loc"] == ["body", "password"]
    assert "curta1" not in res.text


# Where each table with personal data appears in the download, and what stays out of it.
EXPORTED_AS = {
    "users": "profile",
    "sessions": "sessions",
    "device_sessions": "devices",
    "projects": "projects",
    "tasks": "tasks",
    "notes": "notes",
    "focus_sessions": "focus_sessions",
    "task_completions": "task_completions",
    "two_factor": "two_factor",
    "trusted_browsers": "trusted_browsers",
}
LEFT_OUT = {
    ("users", "password_hash"),  # Would help whoever steals the file guess the password.
    ("sessions", "id"),  # Identifies a login that is still open.
    ("device_sessions", "id"),
    ("device_sessions", "session_id"),
    ("device_sessions", "key_hash"),
    ("device_sessions", "previous_key_hash"),
    ("two_factor", "secret"),  # Would produce valid codes.
    ("two_factor", "last_step"),
    ("two_factor", "failures"),
    ("trusted_browsers", "id"),
    ("trusted_browsers", "token_hash"),
}


def test_download_has_every_stored_field(
    api_client: TestClient, pg_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    sign_up(api_client, ANA)
    clock = Clock()
    monkeypatch.setattr(two_factor, "utc_now", clock)
    app = turn_on(api_client, PASSWORD, clock)
    api_client.get("/projects")
    task = api_client.post("/tasks", json={"title": "Feita", "status": "done"}).json()
    stroke = {"id": "a", "ink": 0, "width": 2, "points": [[1, 2, 0.5]]}
    note = {"task_id": task["id"], "version": str(UUID(int=3)), "strokes": [stroke]}
    assert api_client.put(f"/notes/{UUID(int=2)}", json=note).status_code == 204
    login = {"email": ANA["email"], "password": PASSWORD}
    for path, code in (("/auth/login", 0), ("/auth/device-sessions", 1)):
        challenge = api_client.post(path, json=login).json()["challenge"]
        body = {"challenge": challenge, "code": app.recovery[code], "trust_browser": True}
        assert api_client.post(f"{path}/verify", json=body).is_success
    session_id = UUID(int=1)
    focus = {"seconds": 1500, "ended_at": utc_now().isoformat()}
    assert api_client.put(f"/focus-sessions/{session_id}", json=focus).status_code == 204
    exported = api_client.get("/auth/me/export").json()

    # Attempts hold only hashed keys that expire, with no link to the account. A reset
    # link is a 30-minute secret: putting it in a file would help whoever gets the file.
    # The same goes for recovery codes and for a sign-in still waiting for its code.
    skipped = {"auth_attempts", "password_resets", "recovery_codes", "login_challenges"}
    personal = {name: t for name, t in Base.metadata.tables.items() if name not in skipped}
    assert set(personal) == set(EXPORTED_AS), "decide how the new table enters the download"
    for name, table in personal.items():
        assert pg_session.scalar(select(func.count()).select_from(table)), f"{name} is empty"
        part = exported[EXPORTED_AS[name]]
        fields = set(part if isinstance(part, dict) else part[0])
        for column in table.columns:
            points_to_owner = any(
                fk.column.table.name in {"users", "two_factor"} for fk in column.foreign_keys
            )
            if points_to_owner or (name, column.name) in LEFT_OUT:
                continue
            assert column.name in fields, f"{name}.{column.name} is missing from the download"


VERCEL_RESPONSE_LIMIT = 4_500_000


def test_export_without_strokes_fits_and_rebuilds_the_full_file(api_client: TestClient) -> None:
    sign_up(api_client, ANA)
    task = api_client.post("/tasks", json={"title": "Caderno"}).json()
    # Full pages of handwriting: together they pass the largest answer the host sends.
    points = [[10_000 + i / 7, 20_000 + i / 3, 0.5] for i in range(30_000)]
    for n in range(10):
        note = {
            "task_id": task["id"],
            "version": str(UUID(int=100 + n)),
            "strokes": [{"id": "s", "ink": 0, "width": 2, "points": points}],
        }
        assert api_client.put(f"/notes/{UUID(int=n + 1)}", json=note).status_code == 204

    full = api_client.get("/auth/me/export")
    light = api_client.get("/auth/me/export", params={"notes": "heads"})

    assert len(full.content) > VERCEL_RESPONSE_LIMIT
    assert light.status_code == 200
    assert len(light.content) < VERCEL_RESPONSE_LIMIT
    heads = light.json()["notes"]
    assert all("strokes" not in head for head in heads)
    rebuilt = {
        **light.json(),
        "notes": [api_client.get(f"/notes/{head['id']}").json() for head in heads],
    }
    assert rebuilt == full.json()
