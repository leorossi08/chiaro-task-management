from __future__ import annotations

from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from tests.accounts import sign_up

from chiaro.domain.entities import following_id

FIRST = "2027-01-04T12:00:00Z"
SECOND = "2027-01-05T12:00:00Z"
THIRD = "2027-01-06T12:00:00Z"


@pytest.fixture(autouse=True)
def signed_in(api_client: TestClient) -> None:
    body = {"name": "Ana", "email": "ana@chiaro.app", "password": "senha-secreta-1"}
    assert sign_up(api_client, body).status_code == 201


def create(client: TestClient, **fields: Any) -> Any:
    body = {"title": "Remédio", "due_at": FIRST, "repeat": "daily", **fields}
    return client.post("/tasks", json=body).json()


def finish(client: TestClient, task_id: str, next_due_at: str | None) -> Any:
    body = {"status": "done", "position": 0, "next_due_at": next_due_at}
    answer = client.post(f"/tasks/{task_id}/move", json=body)
    assert answer.status_code == 200
    return answer.json()


def everything(client: TestClient) -> dict[str, Any]:
    return {task["id"]: task for task in client.get("/sync").json()["tasks"]}


def test_completing_creates_the_next_one(api_client: TestClient) -> None:
    first = create(api_client, description="com água", tags=["saúde"])
    done = finish(api_client, first["id"], SECOND)
    assert (done["repeat"], done["series"]) == (None, first["id"])

    following = str(following_id(UUID(first["id"])))
    tasks = everything(api_client)
    assert set(tasks) == {first["id"], following}
    expected = {
        "title": "Remédio",
        "description": "com água",
        "tags": ["saúde"],
        "status": "todo",
        "due_at": SECOND,
        "repeat": "daily",
        "series": first["id"],
        "project_id": first["project_id"],
    }
    assert {key: tasks[following][key] for key in expected} == expected


def test_only_the_latest_completed_one_stays_and_the_history_keeps_all(
    api_client: TestClient,
) -> None:
    first = UUID(create(api_client)["id"])
    second, third = following_id(first), following_id(following_id(first))
    finish(api_client, str(first), SECOND)
    finish(api_client, str(second), THIRD)
    tasks = everything(api_client)
    assert {id: task["status"] for id, task in tasks.items()} == {
        str(second): "done",
        str(third): "todo",
    }
    exported = api_client.get("/auth/me/export").json()
    assert len(exported["task_completions"]) == 2


def test_the_same_completion_twice_creates_one(api_client: TestClient) -> None:
    first = create(api_client)["id"]
    finish(api_client, first, SECOND)
    finish(api_client, first, SECOND)
    assert len(everything(api_client)) == 2


def test_completing_through_an_edit(api_client: TestClient) -> None:
    first = create(api_client)["id"]
    body = {"status": "done", "next_due_at": SECOND}
    assert api_client.patch(f"/tasks/{first}", json=body).status_code == 200
    assert len(everything(api_client)) == 2


def test_other_moves_do_not_create_anything(api_client: TestClient) -> None:
    once = create(api_client, repeat=None)["id"]
    finish(api_client, once, SECOND)
    repeating = create(api_client)["id"]
    body = {"status": "doing", "position": 0, "next_due_at": SECOND}
    api_client.post(f"/tasks/{repeating}/move", json=body)
    tasks = everything(api_client)
    assert len(tasks) == 2
    assert tasks[repeating]["repeat"] == "daily"


def test_the_rule_needs_a_due_date(api_client: TestClient) -> None:
    assert create(api_client, due_at=None)["repeat"] is None
    task = create(api_client, repeat="monthly:31")
    assert task["repeat"] == "monthly:31"
    path = f"/tasks/{task['id']}"
    assert api_client.patch(path, json={"repeat": "weekly:1,3"}).json()["repeat"] == "weekly:1,3"
    assert api_client.patch(path, json={"title": "Outro"}).json()["repeat"] == "weekly:1,3"
    assert api_client.patch(path, json={"clear_repeat": True}).json()["repeat"] is None
    api_client.patch(path, json={"repeat": "daily"})
    assert api_client.patch(path, json={"clear_due_at": True}).json()["repeat"] is None


@pytest.mark.parametrize("repeat", ["hourly", "weekly:7", "weekly:", "monthly:0", "monthly:32"])
def test_unknown_rules_are_refused(api_client: TestClient, repeat: str) -> None:
    body = {"title": "Um", "due_at": FIRST, "repeat": repeat}
    answer = api_client.post("/tasks", json=body)
    assert (answer.status_code, answer.json()["error"]) == (422, "invalid_repeat")
