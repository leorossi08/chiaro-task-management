from __future__ import annotations

from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from tests.accounts import sign_up

from chiaro.domain.entities import following_id

DUE = "2027-01-04T12:00:00Z"


@pytest.fixture(autouse=True)
def signed_in(api_client: TestClient) -> None:
    body = {"name": "Ana", "email": "ana@chiaro.app", "password": "senha-secreta-1"}
    assert sign_up(api_client, body).json()["reminders"] == [0]


def create(client: TestClient, **fields: Any) -> Any:
    answer = client.post("/tasks", json={"title": "Dentista", "due_at": DUE, **fields})
    assert answer.status_code == 201
    return answer.json()


def test_a_task_follows_the_usual_choice_until_it_has_its_own(api_client: TestClient) -> None:
    task = create(api_client)
    assert task["reminders"] is None
    path = f"/tasks/{task['id']}"
    assert api_client.patch(path, json={"reminders": [60, 10, 60]}).json()["reminders"] == [10, 60]
    assert api_client.patch(path, json={"title": "Médico"}).json()["reminders"] == [10, 60]
    assert api_client.get("/sync").json()["tasks"][0]["reminders"] == [10, 60]
    assert api_client.patch(path, json={"clear_reminders": True}).json()["reminders"] is None


def test_the_usual_choice_changes_alone_and_reaches_the_phone(api_client: TestClient) -> None:
    before = api_client.get("/sync")
    changed = api_client.patch("/auth/me", json={"reminders": [10, 2880]}).json()
    assert (changed["name"], changed["reminders"]) == ("Ana", [10, 2880])
    renamed = api_client.patch("/auth/me", json={"name": "Ana Souza"}).json()
    assert (renamed["name"], renamed["reminders"]) == ("Ana Souza", [10, 2880])
    after = api_client.get("/sync", headers={"If-None-Match": before.headers["etag"]})
    assert after.json()["user"]["reminders"] == [10, 2880]
    assert api_client.get("/auth/me/export").json()["profile"]["reminders"] == [10, 2880]


def test_copies_and_repetitions_keep_the_choice(api_client: TestClient) -> None:
    task = create(api_client, reminders=[0, 1440], repeat="daily")
    copy = api_client.post(f"/tasks/{task['id']}/duplicate").json()
    assert copy["reminders"] == [0, 1440]
    body = {"status": "done", "position": 0, "next_due_at": "2027-01-05T12:00:00Z"}
    api_client.post(f"/tasks/{task['id']}/move", json=body)
    tasks = {t["id"]: t for t in api_client.get("/sync").json()["tasks"]}
    assert tasks[str(following_id(UUID(task["id"])))]["reminders"] == [0, 1440]


def test_no_reminder_is_also_a_choice(api_client: TestClient) -> None:
    assert create(api_client, reminders=[])["reminders"] == []


@pytest.mark.parametrize("reminders", [[-1], [43201], [0, 1, 2, 3, 4, 5]])
def test_impossible_choices_are_refused(api_client: TestClient, reminders: list[int]) -> None:
    body = {"title": "Um", "reminders": reminders}
    assert api_client.post("/tasks", json=body).status_code == 422
    assert api_client.patch("/auth/me", json={"reminders": reminders}).status_code == 422
