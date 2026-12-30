from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from chiaro.domain.entities import following_id
from chiaro.domain.notes import MAX_NOTE_POINTS
from chiaro.infrastructure.models import NoteModel


def sign_up(client: TestClient, email: str) -> None:
    client.cookies.clear()
    body = {"name": "Ana", "email": email, "password": "senha-secreta-1"}
    assert client.post("/auth/register", json=body).status_code == 201


@pytest.fixture(autouse=True)
def signed_in(api_client: TestClient) -> None:
    sign_up(api_client, "ana@chiaro.app")


def stroke(points: int = 2) -> dict[str, Any]:
    return {"id": "lx-1", "ink": 1, "width": 3.5, "points": [[10.5, 20, 0.4]] * points}


def task(client: TestClient, **fields: Any) -> str:
    created: str = client.post("/tasks", json={"title": "Esboço", **fields}).json()["id"]
    return created


def save(client: TestClient, task_id: str, note_id: str | None = None, **fields: Any) -> Any:
    body = {"task_id": task_id, "version": str(uuid4()), "strokes": [stroke()], **fields}
    note_id = note_id or str(uuid4())
    return note_id, body["version"], client.put(f"/notes/{note_id}", json=body)


def heads(client: TestClient) -> dict[str, Any]:
    return {note["id"]: note for note in client.get("/sync").json()["notes"]}


def test_a_note_comes_back_as_it_was_written(api_client: TestClient) -> None:
    task_id = task(api_client)
    note_id, version, answer = save(api_client, task_id)
    assert answer.status_code == 204
    head = heads(api_client)[note_id]
    assert (head["task_id"], head["version"]) == (task_id, version)
    assert "strokes" not in head
    found = api_client.get(f"/notes/{note_id}").json()
    assert found == {**head, "strokes": [stroke()]}


def test_the_notes_of_one_task(api_client: TestClient) -> None:
    task_id = task(api_client)
    note_id, _, _ = save(api_client, task_id)
    save(api_client, task(api_client))
    found = api_client.get("/notes", params={"task_id": task_id}).json()
    assert found == [heads(api_client)[note_id]]
    sign_up(api_client, "bia@chiaro.app")
    assert api_client.get("/notes", params={"task_id": task_id}).json() == []


def test_saving_again_replaces_and_deleting_twice_is_harmless(api_client: TestClient) -> None:
    task_id = task(api_client)
    note_id, _, _ = save(api_client, task_id)
    etag = api_client.get("/sync").headers["etag"]
    _, version, _ = save(api_client, task_id, note_id, strokes=[stroke(5)])
    changed = api_client.get("/sync", headers={"If-None-Match": etag})
    assert changed.status_code == 200
    assert [note["version"] for note in changed.json()["notes"]] == [version]
    for _ in range(2):
        assert api_client.delete(f"/notes/{note_id}").status_code == 204
    assert heads(api_client) == {}
    assert api_client.get(f"/notes/{note_id}").json()["error"] == "note_not_found"


def test_notes_belong_to_one_account(api_client: TestClient) -> None:
    task_id = task(api_client)
    note_id, _, _ = save(api_client, task_id)
    owner = api_client.cookies["chiaro_session"]

    sign_up(api_client, "bia@chiaro.app")
    assert heads(api_client) == {}
    assert api_client.get(f"/notes/{note_id}").status_code == 404
    assert save(api_client, task_id)[2].json()["error"] == "task_not_found"
    assert save(api_client, task(api_client), note_id)[2].status_code == 409
    api_client.delete(f"/notes/{note_id}")

    api_client.cookies.clear()
    api_client.cookies.set("chiaro_session", owner)
    assert api_client.get(f"/notes/{note_id}").json()["strokes"] == [stroke()]


def test_notes_go_with_the_task_but_survive_the_trash(
    api_client: TestClient, pg_session: Session
) -> None:
    task_id = task(api_client)
    note_id, _, _ = save(api_client, task_id)
    api_client.delete(f"/tasks/{task_id}")
    assert save(api_client, task_id, note_id)[2].status_code == 204
    assert note_id in heads(api_client)
    api_client.delete(f"/tasks/{task_id}/purge")
    assert pg_session.scalar(select(func.count()).select_from(NoteModel)) == 0


def test_the_next_task_of_a_repetition_gets_a_copy(api_client: TestClient) -> None:
    task_id = task(api_client, due_at="2027-01-04T12:00:00Z", repeat="daily")
    note_id, version, _ = save(api_client, task_id)
    done = {"status": "done", "position": 0, "next_due_at": "2027-01-05T12:00:00Z"}
    assert api_client.post(f"/tasks/{task_id}/move", json=done).status_code == 200
    copy = str(following_id(UUID(note_id)))
    found = heads(api_client)
    assert set(found) == {note_id, copy}
    assert found[copy]["task_id"] == str(following_id(UUID(task_id)))
    assert found[copy]["version"] == version
    assert api_client.get(f"/notes/{copy}").json()["strokes"] == [stroke()]


def test_limits(api_client: TestClient) -> None:
    task_id = task(api_client)
    half = MAX_NOTE_POINTS // 2
    exact = [stroke(half), stroke(half)]
    assert save(api_client, task_id, strokes=[*exact, stroke(1)])[2].json()["error"] == (
        "note_too_long"
    )
    settings = api_client.app.state.settings  # type: ignore[attr-defined]
    settings.max_notes_per_user = 1
    note_id, _, answer = save(api_client, task_id, strokes=exact)
    assert answer.status_code == 204
    assert save(api_client, task_id)[2].json()["error"] == "note_limit_reached"
    assert save(api_client, task_id, note_id)[2].status_code == 204  # Editing still works.


@pytest.mark.parametrize(
    "strokes",
    [
        [],
        [{**stroke(), "points": []}],
        [{**stroke(), "points": [[1, 2]]}],
        [{**stroke(), "points": [[1, 2, 3]]}],
        [{**stroke(), "id": "a\x00"}],
        [{**stroke(), "width": 0}],
    ],
)
def test_what_is_not_a_drawing_is_refused(api_client: TestClient, strokes: Any) -> None:
    answer = save(api_client, task(api_client), strokes=strokes)[2]
    assert (answer.status_code, answer.json()["error"]) == (422, "validation_error")
