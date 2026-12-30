from __future__ import annotations

from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from chiaro.domain.entities import following_id

DUE = "2027-01-04T12:00:00Z"


@pytest.fixture(autouse=True)
def signed_in(api_client: TestClient) -> None:
    body = {"name": "Ana", "email": "ana@chiaro.app", "password": "senha-secreta-1"}
    assert api_client.post("/auth/register", json=body).json()["reminder"] == "onTime"


def create(client: TestClient, **fields: Any) -> Any:
    answer = client.post("/tasks", json={"title": "Dentista", "due_at": DUE, **fields})
    assert answer.status_code == 201
    return answer.json()


def test_a_task_follows_the_usual_choice_until_it_has_its_own(api_client: TestClient) -> None:
    task = create(api_client)
    assert task["reminder"] is None
    path = f"/tasks/{task['id']}"
    assert api_client.patch(path, json={"reminder": "oneHour"}).json()["reminder"] == "oneHour"
    assert api_client.patch(path, json={"title": "Médico"}).json()["reminder"] == "oneHour"
    assert api_client.get("/sync").json()["tasks"][0]["reminder"] == "oneHour"
    assert api_client.patch(path, json={"clear_reminder": True}).json()["reminder"] is None


def test_the_usual_choice_changes_alone_and_reaches_the_phone(api_client: TestClient) -> None:
    before = api_client.get("/sync")
    changed = api_client.patch("/auth/me", json={"reminder": "tenMinutes"}).json()
    assert (changed["name"], changed["reminder"]) == ("Ana", "tenMinutes")
    renamed = api_client.patch("/auth/me", json={"name": "Ana Souza"}).json()
    assert (renamed["name"], renamed["reminder"]) == ("Ana Souza", "tenMinutes")
    after = api_client.get("/sync", headers={"If-None-Match": before.headers["etag"]})
    assert after.json()["user"]["reminder"] == "tenMinutes"
    assert api_client.get("/auth/me/export").json()["profile"]["reminder"] == "tenMinutes"


def test_copies_and_repetitions_keep_the_choice(api_client: TestClient) -> None:
    task = create(api_client, reminder="oneDay", repeat="daily")
    copy = api_client.post(f"/tasks/{task['id']}/duplicate").json()
    assert copy["reminder"] == "oneDay"
    body = {"status": "done", "position": 0, "next_due_at": "2027-01-05T12:00:00Z"}
    api_client.post(f"/tasks/{task['id']}/move", json=body)
    tasks = {t["id"]: t for t in api_client.get("/sync").json()["tasks"]}
    assert tasks[str(following_id(UUID(task["id"])))]["reminder"] == "oneDay"


def test_unknown_choices_are_refused(api_client: TestClient) -> None:
    assert api_client.post("/tasks", json={"title": "Um", "reminder": "x"}).status_code == 422
    assert api_client.patch("/auth/me", json={"reminder": "x"}).status_code == 422
