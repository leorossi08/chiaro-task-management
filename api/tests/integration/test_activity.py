from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from tests.accounts import sign_up
from tests.conftest import seed_pg_user

from chiaro.application.activity_use_cases import GetStats
from chiaro.domain.activity import FocusSession
from chiaro.infrastructure.repositories import SqlAlchemyActivityRepository


def _register(client: TestClient, email: str) -> None:
    body = {"name": "Pessoa", "email": email, "password": "secret1234"}
    assert sign_up(client, body).status_code == 201


def _focus(client: TestClient, *, id: str | None = None, **changes: Any) -> int:
    body = {"seconds": 1500, "ended_at": datetime.now(UTC).isoformat(), **changes}
    status: int = client.put(f"/focus-sessions/{id or uuid4()}", json=body).status_code
    return status


def _totals(client: TestClient, **params: Any) -> tuple[int, int, int]:
    days = client.get("/stats", params={"days": 7, **params}).json()["days"]
    assert len(days) == 7
    return (
        sum(d["focus_seconds"] for d in days),
        sum(d["focus_count"] for d in days),
        sum(d["tasks_completed"] for d in days),
    )


def test_focus_is_counted_once_per_id_and_per_project(api_client: TestClient) -> None:
    _register(api_client, "a@chiaro.app")
    [project] = api_client.get("/projects").json()
    other = api_client.post("/projects", json={"name": "Site"}).json()
    same = str(uuid4())
    assert _focus(api_client, id=same, project_id=project["id"]) == 204
    assert _focus(api_client, id=same, project_id=project["id"]) == 204
    assert _focus(api_client, project_id=other["id"]) == 204
    # An unknown project does not lose the hours.
    assert _focus(api_client, project_id=str(uuid4())) == 204

    assert _totals(api_client) == (4500, 3, 0)
    assert _totals(api_client, project_id=other["id"]) == (1500, 1, 0)

    # Nor does deleting the project.
    assert api_client.delete(f"/projects/{other['id']}").status_code == 204
    assert _totals(api_client) == (4500, 3, 0)


def test_invalid_focus_is_rejected(api_client: TestClient) -> None:
    assert _focus(api_client) == 401
    _register(api_client, "a@chiaro.app")
    assert _focus(api_client, seconds=0) == 422
    assert _focus(api_client, ended_at="2026-01-01T10:00:00") == 422
    old = datetime.now(UTC) - timedelta(days=31)
    assert _focus(api_client, ended_at=old.isoformat()) == 422
    # A clock ahead of the server counts as now.
    ahead = datetime.now(UTC) + timedelta(days=2)
    assert _focus(api_client, ended_at=ahead.isoformat()) == 204
    assert _totals(api_client)[1] == 1

    for _ in range(59):
        assert _focus(api_client) == 204
    assert _focus(api_client) == 409


def test_completions_follow_the_done_column(api_client: TestClient) -> None:
    _register(api_client, "a@chiaro.app")
    task = api_client.post("/tasks", json={"title": "t"}).json()
    url = f"/tasks/{task['id']}"

    def move(status: str) -> None:
        res = api_client.post(f"{url}/move", json={"status": status, "position": 0})
        assert res.status_code == 200

    assert _totals(api_client)[2] == 0
    move("done")
    move("done")
    assert api_client.patch(url, json={"title": "novo"}).status_code == 200
    assert _totals(api_client)[2] == 1
    move("doing")
    assert _totals(api_client)[2] == 0
    assert api_client.patch(url, json={"status": "done"}).status_code == 200
    assert _totals(api_client)[2] == 1

    # The history survives emptying the trash.
    api_client.delete(url)
    assert api_client.delete(f"{url}/purge").status_code == 204
    assert _totals(api_client)[2] == 1

    api_client.post("/tasks", json={"title": "já feita", "status": "done"})
    assert _totals(api_client)[2] == 2


def test_stats_are_private_exported_and_validated(api_client: TestClient) -> None:
    _register(api_client, "a@chiaro.app")
    _focus(api_client)
    api_client.post("/tasks", json={"title": "t", "status": "done"})
    exported = api_client.get("/auth/me/export").json()
    assert [s["seconds"] for s in exported["focus_sessions"]] == [1500]
    assert len(exported["task_completions"]) == 1
    for zone in ("Nada/Aqui", "../etc", "", "a\x00"):
        assert api_client.get("/stats", params={"tz": zone}).status_code == 422

    api_client.cookies.clear()
    assert api_client.get("/stats").status_code == 401
    _register(api_client, "b@chiaro.app")
    assert _totals(api_client) == (0, 0, 0)


def test_days_use_the_time_zone_of_the_person(pg_session: Session) -> None:
    owner = seed_pg_user(pg_session)
    repo = SqlAlchemyActivityRepository(pg_session)
    # 01:30 UTC on the 10th is still 22:30 on the 9th in São Paulo.
    repo.add_focus(
        FocusSession(uuid4(), owner, None, 1500, datetime(2026, 12, 10, 1, 30, tzinfo=UTC))
    )
    now = datetime(2026, 12, 10, 12, 0, tzinfo=UTC)

    def active(zone: str) -> list[str]:
        days = GetStats(repo).execute(owner_id=owner, days=3, time_zone=zone, now=now)
        assert [d.day.day for d in days] == [8, 9, 10]
        return [d.day.isoformat() for d in days if d.focus_count]

    assert active("America/Sao_Paulo") == ["2026-12-09"]
    assert active("UTC") == ["2026-12-10"]
