from __future__ import annotations

from typing import Any

import httpx
from fastapi.testclient import TestClient


def sign_up(client: TestClient, body: dict[str, Any], **kwargs: Any) -> httpx.Response:
    """Both steps of signing up, with the link made here instead of read from an e-mail.

    The first answer comes back when it refuses, so limits and a full app can be tested.
    """
    email = str(body["email"])
    asked: httpx.Response = client.post("/auth/register", json={"email": email}, **kwargs)
    if asked.status_code != 202:
        return asked
    tokens = client.app.state.token_service  # type: ignore[attr-defined]
    token = tokens.create_signup_token(email=email.strip().lower())
    confirm = {"token": token, "name": body["name"], "password": body["password"]}
    confirmed: httpx.Response = client.post("/auth/register/confirm", json=confirm, **kwargs)
    return confirmed
