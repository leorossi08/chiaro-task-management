from __future__ import annotations

from datetime import timedelta
from typing import Any
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select, update
from sqlalchemy.orm import Session
from tests.accounts import sign_up as both_steps

from chiaro.domain.entities import utc_now
from chiaro.infrastructure.models import TaskCompletionModel, UserModel


def sign_up(client: TestClient, email: str = "ana@chiaro.app") -> None:
    client.cookies.clear()
    body = {"name": "Ana", "email": email, "password": "senha-secreta-1"}
    assert both_steps(client, body).status_code == 201


def sync(client: TestClient, etag: str | None = None) -> Any:
    return client.get("/sync", headers={"If-None-Match": etag} if etag else {})


def test_everything_in_one_answer(api_client: TestClient) -> None:
    sign_up(api_client)
    first = sync(api_client).json()
    assert first["user"]["email"] == "ana@chiaro.app"
    assert [p["name"] for p in first["projects"]] == [""]  # Created on demand, as on the site.

    kept = api_client.post("/tasks", json={"title": "Fica"}).json()
    trashed = api_client.post("/tasks", json={"title": "Lixeira"}).json()
    api_client.delete(f"/tasks/{trashed['id']}")
    found = sync(api_client).json()
    assert {t["id"]: t["deleted_at"] is None for t in found["tasks"]} == {
        kept["id"]: True,
        trashed["id"]: False,
    }


def test_nothing_new_answers_304_and_still_counts_as_use(
    api_client: TestClient, pg_session: Session
) -> None:
    sign_up(api_client)
    one = api_client.post("/tasks", json={"title": "Um"}).json()
    api_client.post("/tasks", json={"title": "Dois"})
    etag = sync(api_client).headers["etag"]

    long_ago = utc_now() - timedelta(days=80)
    pg_session.execute(update(UserModel).values(last_seen_at=long_ago))
    pg_session.commit()
    assert sync(api_client, etag).status_code == 304
    assert sync(api_client, f"W/{etag}").status_code == 304
    pg_session.expire_all()
    seen = pg_session.scalar(select(UserModel.last_seen_at))
    assert seen is not None and seen > long_ago

    # Moving changes only positions, not updated_at.
    api_client.post(f"/tasks/{one['id']}/move", json={"status": "todo", "position": 1})
    assert sync(api_client, etag).status_code == 200


def test_sync_only_shows_the_own_account(api_client: TestClient) -> None:
    sign_up(api_client)
    api_client.post("/tasks", json={"title": "Da Ana"})
    sign_up(api_client, "bia@chiaro.app")
    assert sync(api_client).json()["tasks"] == []


def test_sending_a_task_again_does_not_duplicate(api_client: TestClient) -> None:
    sign_up(api_client)
    settings = api_client.app.state.settings  # type: ignore[attr-defined]
    settings.max_tasks_per_user = 1
    body = {"id": str(uuid4()), "title": "Do celular"}
    first = api_client.post("/tasks", json=body)
    again = api_client.post("/tasks", json=body)  # The account is already at the limit.
    assert (first.status_code, again.status_code) == (201, 201)
    assert first.json()["id"] == again.json()["id"] == body["id"]
    assert len(sync(api_client).json()["tasks"]) == 1
    refused = api_client.post("/tasks", json={"id": str(uuid4()), "title": "Outra"})
    assert refused.json()["error"] == "task_limit_reached"


def test_sending_a_project_again_does_not_duplicate(api_client: TestClient) -> None:
    sign_up(api_client)
    settings = api_client.app.state.settings  # type: ignore[attr-defined]
    settings.max_projects_per_user = 2
    body = {"id": str(uuid4()), "name": "Casa"}
    assert api_client.post("/projects", json=body).json()["id"] == body["id"]
    assert api_client.post("/projects", json=body).status_code == 201
    assert len(sync(api_client).json()["projects"]) == 2


def test_an_id_of_another_account_is_refused(api_client: TestClient) -> None:
    sign_up(api_client)
    task = {"id": str(uuid4()), "title": "Da Ana", "status": "done"}
    project = {"id": str(uuid4()), "name": "Da Ana"}
    api_client.post("/tasks", json=task)
    api_client.post("/projects", json=project)
    sign_up(api_client, "bia@chiaro.app")
    for path, body in (("/tasks", task), ("/projects", project)):
        res = api_client.post(path, json=body)
        assert res.status_code == 409
        assert "Da Ana" not in res.text


def test_completion_made_offline_counts_on_its_day(
    api_client: TestClient, pg_session: Session
) -> None:
    sign_up(api_client)
    sunday = utc_now() - timedelta(days=2)
    done = {"status": "done", "completed_at": sunday.isoformat()}
    created = api_client.post("/tasks", json={"title": "Criada", **done}).json()
    edited = api_client.post("/tasks", json={"title": "Editada"}).json()
    api_client.patch(f"/tasks/{edited['id']}", json=done)
    moved = api_client.post("/tasks", json={"title": "Movida"}).json()
    api_client.post(f"/tasks/{moved['id']}/move", json={**done, "position": 0})
    ahead = api_client.post("/tasks", json={"title": "Relógio adiantado"}).json()
    future = (utc_now() + timedelta(days=5)).isoformat()
    api_client.patch(f"/tasks/{ahead['id']}", json={"status": "done", "completed_at": future})

    rows = pg_session.execute(select(TaskCompletionModel.task_id, TaskCompletionModel.completed_at))
    found = {str(task_id): at for task_id, at in rows}
    assert found[created["id"]] == found[edited["id"]] == found[moved["id"]] == sunday
    assert found[ahead["id"]] <= utc_now()
