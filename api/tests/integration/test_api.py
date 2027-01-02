from __future__ import annotations

from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from tests.accounts import sign_up


def _register(client: TestClient, name: str, email: str, password: str = "secret1234") -> None:
    res = sign_up(
        client,
        {"name": name, "email": email, "password": password},
    )
    assert res.status_code == 201, res.text


def test_health_and_request_id_header(api_client: TestClient) -> None:
    res = api_client.get("/health", headers={"X-Request-ID": "req-123"})
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}
    assert res.headers["X-Request-ID"] == "req-123"

    ready = api_client.get("/health/ready")
    assert ready.status_code == 200
    assert ready.json() == {"status": "ready"}
    assert "X-Request-ID" in ready.headers


def test_auth_cookie_lifecycle_and_profile(api_client: TestClient) -> None:
    unauth = api_client.get("/auth/me")
    assert unauth.status_code == 401

    res = sign_up(
        api_client,
        {"name": "Léo Rossi", "email": "leo@chiaro.app", "password": "strongpassword"},
    )
    assert res.status_code == 201
    assert "chiaro_session=" in res.headers.get("set-cookie", "")
    assert "HttpOnly" in res.headers.get("set-cookie", "")

    me = api_client.get("/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "leo@chiaro.app"

    updated = api_client.patch("/auth/me", json={"name": "Leonardo Rossi"})
    assert updated.status_code == 200
    assert updated.json()["name"] == "Leonardo Rossi"

    logout = api_client.post("/auth/logout")
    assert logout.status_code == 204

    assert api_client.get("/auth/me").status_code == 401

    login = api_client.post(
        "/auth/login",
        json={"email": "leo@chiaro.app", "password": "strongpassword"},
    )
    assert login.status_code == 200
    assert login.json()["name"] == "Leonardo Rossi"


def test_tasks_full_workflow_and_owner_isolation(api_client: TestClient) -> None:
    _register(api_client, "Usuário A", "a@chiaro.app")

    past_due = (datetime.now(UTC) - timedelta(hours=4)).isoformat()
    created = api_client.post(
        "/tasks",
        json={
            "title": "Teste de integração",
            "description": "Validar Postgres real",
            "status": "todo",
            "due_at": past_due,
            "tags": ["api", "qa"],
        },
    )
    assert created.status_code == 201
    task = created.json()
    task_id = task["id"]
    assert task["is_overdue"] is True
    assert task["tags"] == ["api", "qa"]

    # Update
    patched = api_client.patch(
        f"/tasks/{task_id}",
        json={"title": "Teste de integração v1", "tags": ["api"]},
    )
    assert patched.status_code == 200
    assert patched.json()["title"] == "Teste de integração v1"

    # Move
    moved = api_client.post(
        f"/tasks/{task_id}/move",
        json={"status": "doing", "position": 0},
    )
    assert moved.status_code == 200
    assert moved.json()["status"] == "doing"

    # Duplicate
    dup = api_client.post(f"/tasks/{task_id}/duplicate")
    assert dup.status_code == 201
    dup_id = dup.json()["id"]
    assert dup.json()["title"] == "Teste de integração v1 (2)"

    # Filter by search, tag, overdue
    listed = api_client.get(
        "/tasks", params={"search": "integração", "tag": "api", "overdue": True}
    )
    assert listed.status_code == 200
    assert listed.json()["total"] == 2

    tags_res = api_client.get("/tasks/tags")
    assert tags_res.status_code == 200
    assert tags_res.json()["tags"] == ["api"]

    # Soft delete -> trash -> restore -> purge
    deleted = api_client.delete(f"/tasks/{dup_id}")
    assert deleted.status_code == 200
    assert deleted.json()["deleted_at"] is not None

    trash = api_client.get("/tasks", params={"deleted": True})
    assert trash.status_code == 200
    assert [item["id"] for item in trash.json()["items"]] == [dup_id]

    restored = api_client.post(f"/tasks/{dup_id}/restore")
    assert restored.status_code == 200
    assert restored.json()["deleted_at"] is None

    purged = api_client.delete(f"/tasks/{dup_id}/purge")
    assert purged.status_code == 204
    missing = api_client.get(f"/tasks/{dup_id}")
    assert missing.status_code == 404
    assert missing.json()["error"] == "task_not_found"

    # Switch to User B -> foreign task must return 404 with task_not_found
    api_client.post("/auth/logout")
    _register(api_client, "Usuário B", "b@chiaro.app")
    foreign = api_client.get(f"/tasks/{task_id}")
    assert foreign.status_code == 404
    assert foreign.json()["error"] == "task_not_found"
    assert api_client.patch(f"/tasks/{task_id}", json={"title": "Não pode"}).status_code == 404
    assert api_client.delete(f"/tasks/{task_id}").status_code == 404


def test_login_is_blocked_after_repeated_wrong_passwords(api_client: TestClient) -> None:
    _register(api_client, "Usuário A", "a@chiaro.app")
    wrong = {"email": "a@chiaro.app", "password": "wrong-password"}
    for _ in range(5):
        assert api_client.post("/auth/login", json=wrong).status_code == 401

    blocked = api_client.post("/auth/login", json=wrong)
    assert blocked.status_code == 429
    assert blocked.json()["error"] == "too_many_attempts"


def test_export_and_delete_account(api_client: TestClient) -> None:
    _register(api_client, "Usuário A", "a@chiaro.app")
    api_client.post("/tasks", json={"title": "Minha tarefa"})

    exported = api_client.get("/auth/me/export").json()
    assert exported["profile"]["email"] == "a@chiaro.app"
    assert [t["title"] for t in exported["tasks"]] == ["Minha tarefa"]
    assert "password_hash" not in exported["profile"]

    wrong = api_client.request("DELETE", "/auth/me", json={"password": "errada123"})
    assert wrong.status_code == 422
    assert wrong.json()["error"] == "wrong_password"

    cookie = api_client.cookies.get("chiaro_session")
    assert cookie
    ok = api_client.request("DELETE", "/auth/me", json={"password": "secret1234"})
    assert ok.status_code == 204

    # The old cookie, as kept by another device, stops working.
    api_client.cookies.set("chiaro_session", cookie)
    assert api_client.get("/tasks").status_code == 401
    login = api_client.post("/auth/login", json={"email": "a@chiaro.app", "password": "secret1234"})
    assert login.status_code == 401


def test_a_move_past_the_end_puts_the_task_last(api_client: TestClient) -> None:
    """The site sends this when a filter hides part of the column."""
    _register(api_client, "Fim", "fim@chiaro.app")
    ids = [
        api_client.post("/tasks", json={"title": title, "status": "todo"}).json()["id"]
        for title in ("A", "B", "C")
    ]
    moving = api_client.post("/tasks", json={"title": "X", "status": "doing"}).json()["id"]

    moved = api_client.post(f"/tasks/{moving}/move", json={"status": "todo", "position": 2**53 - 1})

    assert moved.status_code == 200
    column = api_client.get("/tasks", params={"status": "todo"}).json()["items"]
    assert [task["id"] for task in column] == [*ids, moving]
    assert moved.json()["position"] == 3
