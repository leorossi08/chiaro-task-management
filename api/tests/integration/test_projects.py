from __future__ import annotations

from fastapi.testclient import TestClient
from tests.accounts import sign_up


def _register(client: TestClient, email: str) -> None:
    body = {"name": "Pessoa", "email": email, "password": "secret1234"}
    assert sign_up(client, body).status_code == 201


def test_each_project_has_its_own_board(api_client: TestClient) -> None:
    _register(api_client, "a@chiaro.app")
    [first] = api_client.get("/projects").json()
    assert first["name"] == ""

    other = api_client.post("/projects", json={"name": "Site"}).json()
    api_client.post("/tasks", json={"title": "no primeiro", "tags": ["um"]})
    api_client.post("/tasks", json={"title": "no site", "project_id": other["id"]})

    def titles(project_id: str) -> list[str]:
        res = api_client.get("/tasks", params={"project_id": project_id})
        return [task["title"] for task in res.json()["items"]]

    assert titles(first["id"]) == ["no primeiro"]
    assert titles(other["id"]) == ["no site"]
    tags = api_client.get("/tasks/tags", params={"project_id": other["id"]}).json()
    assert tags == {"tags": []}

    painted = api_client.patch(f"/projects/{other['id']}", json={"color_todo": "#FF8800"}).json()
    assert (painted["color_todo"], painted["name"]) == ("#ff8800", "Site")
    reset = api_client.patch(f"/projects/{other['id']}", json={"color_todo": None}).json()
    assert reset["color_todo"] is None
    bad = api_client.patch(f"/projects/{other['id']}", json={"color_todo": "red;}"})
    assert bad.status_code == 422

    assert api_client.delete(f"/projects/{other['id']}").status_code == 204
    assert api_client.get("/tasks").json()["total"] == 1
    last = api_client.delete(f"/projects/{first['id']}")
    assert (last.status_code, last.json()["error"]) == (409, "last_project")


def test_projects_are_private_and_limited(api_client: TestClient) -> None:
    _register(api_client, "a@chiaro.app")
    [mine] = api_client.get("/projects").json()
    for number in range(9):
        assert api_client.post("/projects", json={"name": f"p{number}"}).status_code == 201
    full = api_client.post("/projects", json={"name": "demais"})
    assert full.json()["error"] == "project_limit_reached"

    api_client.cookies.clear()
    _register(api_client, "b@chiaro.app")
    assert api_client.patch(f"/projects/{mine['id']}", json={"name": "x"}).status_code == 404
    assert api_client.delete(f"/projects/{mine['id']}").status_code == 404
    task = api_client.post("/tasks", json={"title": "intruso", "project_id": mine["id"]})
    assert task.status_code == 404
