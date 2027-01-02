from __future__ import annotations

from fastapi.testclient import TestClient
from tests.accounts import sign_up


def _register(
    client: TestClient, *, name: str, email: str, password: str = "SenhaSegura123!"
) -> str:
    res = sign_up(client, {"name": name, "email": email, "password": password})
    assert res.status_code == 201
    cookie = res.cookies.get("chiaro_session")
    assert cookie is not None
    return str(cookie)


def test_idor_protection_isolates_tasks_and_projects_between_users(api_client: TestClient) -> None:
    cookie_a = _register(api_client, name="Alice", email="alice-sec@chiaro.app")
    created_project = api_client.post(
        "/projects",
        json={"name": "Privado da Alice"},
        cookies={"chiaro_session": cookie_a},
    )
    assert created_project.status_code == 201
    project_id = created_project.json()["id"]

    created_task = api_client.post(
        "/tasks",
        json={"title": "Segredo da Alice", "project_id": project_id},
        cookies={"chiaro_session": cookie_a},
    )
    assert created_task.status_code == 201
    task_id = created_task.json()["id"]

    # Register user B and verify B cannot read, modify, or delete A's resources.
    api_client.cookies.clear()
    cookie_b = _register(api_client, name="Bob", email="bob-sec@chiaro.app")

    assert (
        api_client.patch(
            f"/tasks/{task_id}",
            json={"title": "Invadido"},
            cookies={"chiaro_session": cookie_b},
        ).status_code
        == 404
    )
    assert (
        api_client.delete(f"/tasks/{task_id}", cookies={"chiaro_session": cookie_b}).status_code
        == 404
    )
    assert (
        api_client.patch(
            f"/projects/{project_id}",
            json={"name": "Invadido"},
            cookies={"chiaro_session": cookie_b},
        ).status_code
        == 404
    )
    assert (
        api_client.delete(
            f"/projects/{project_id}", cookies={"chiaro_session": cookie_b}
        ).status_code
        == 404
    )


def test_logout_immediately_revokes_jwt_session(api_client: TestClient) -> None:
    cookie = _register(api_client, name="Carol", email="carol-sec@chiaro.app")
    assert api_client.get("/auth/me", cookies={"chiaro_session": cookie}).status_code == 200

    logout = api_client.post("/auth/logout", cookies={"chiaro_session": cookie})
    assert logout.status_code == 204

    # Replaying the captured JWT cookie after logout must fail immediately.
    assert api_client.get("/auth/me", cookies={"chiaro_session": cookie}).status_code == 401


def test_export_and_device_renew_endpoints_enforce_rate_limits(api_client: TestClient) -> None:
    cookie = _register(api_client, name="Dan", email="dan-sec@chiaro.app")
    for _ in range(5):
        assert (
            api_client.get("/auth/me/export", cookies={"chiaro_session": cookie}).status_code == 200
        )
    blocked_export = api_client.get("/auth/me/export", cookies={"chiaro_session": cookie})
    assert blocked_export.status_code == 429
    assert blocked_export.json()["error"] == "too_many_attempts"

    for _ in range(20):
        res = api_client.post("/auth/device-sessions/renew", json={"key": "invalid-key"})
        assert res.status_code == 401
    blocked_renew = api_client.post("/auth/device-sessions/renew", json={"key": "invalid-key"})
    assert blocked_renew.status_code == 429
    assert blocked_renew.json()["error"] == "too_many_attempts"
