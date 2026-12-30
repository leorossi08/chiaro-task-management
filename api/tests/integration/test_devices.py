from __future__ import annotations

from datetime import timedelta
from hashlib import sha256
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from chiaro.domain.entities import utc_now
from chiaro.infrastructure.models import DeviceSessionModel, SessionModel, UserModel
from chiaro.infrastructure.repositories import SqlAlchemyPasswordResetRepository

PASSWORD = "senha-secreta-1"
ANA = {"name": "Ana", "email": "ana@chiaro.app", "password": PASSWORD}
LOGIN = {"email": ANA["email"], "password": PASSWORD}


@pytest.fixture()
def phone(api_client: TestClient) -> dict[str, Any]:
    """An account with one phone connected and no site cookie."""
    api_client.post("/auth/register", json=ANA)
    api_client.cookies.clear()
    res = api_client.post("/auth/device-sessions", json=LOGIN)
    assert res.status_code == 201
    assert "set-cookie" not in res.headers
    found: dict[str, Any] = res.json()
    return found


def bearer(device: dict[str, Any]) -> dict[str, str]:
    return {"Authorization": f"Bearer {device['access_token']}"}


def renew(client: TestClient, device: dict[str, Any]) -> Any:
    return client.post("/auth/device-sessions/renew", json={"key": device["key"]})


def works(client: TestClient, device: dict[str, Any]) -> bool:
    return bool(client.get("/auth/me", headers=bearer(device)).status_code == 200)


def test_phone_uses_the_api_without_a_cookie(
    api_client: TestClient, phone: dict[str, Any], pg_session: Session
) -> None:
    assert phone["user"]["email"] == ANA["email"]
    assert works(api_client, phone)
    assert api_client.get("/auth/me").status_code == 401
    stored = pg_session.scalars(select(DeviceSessionModel)).one()
    assert stored.key_hash not in phone["key"]
    assert stored.expires_at - stored.renewed_at == timedelta(days=90)


def test_wrong_password_and_the_login_limit(api_client: TestClient) -> None:
    api_client.post("/auth/register", json=ANA)
    wrong = {**LOGIN, "password": "errada-123"}
    codes = [api_client.post("/auth/device-sessions", json=wrong).status_code for _ in range(6)]
    assert codes == [401] * 5 + [429]
    # The site shares the count, so the phone route is not a way around it.
    assert api_client.post("/auth/login", json=LOGIN).status_code == 429


def test_renewing_swaps_access_and_key(api_client: TestClient, phone: dict[str, Any]) -> None:
    res = renew(api_client, phone)
    assert res.status_code == 200
    fresh = res.json()
    assert fresh["key"] != phone["key"]
    assert works(api_client, fresh)
    assert not works(api_client, phone)


def test_lost_answer_does_not_disconnect(api_client: TestClient, phone: dict[str, Any]) -> None:
    assert renew(api_client, phone).status_code == 200  # The phone never saw this answer.
    again = renew(api_client, phone)
    assert again.status_code == 200
    assert works(api_client, again.json())


def test_copied_key_ends_the_device(api_client: TestClient, phone: dict[str, Any]) -> None:
    fresh = renew(api_client, phone).json()
    assert works(api_client, fresh)  # From here on the old key can only be a copy.
    refused = renew(api_client, phone)
    assert refused.status_code == 401
    assert refused.json()["error"] == "device_key_invalid"
    assert not works(api_client, fresh)
    assert renew(api_client, fresh).status_code == 401


@pytest.mark.parametrize("key", ["x", "not-a-uuid.abc", f"{uuid4()}.abc"])
def test_unknown_keys_are_refused(api_client: TestClient, key: str) -> None:
    res = api_client.post("/auth/device-sessions/renew", json={"key": key})
    assert res.status_code == 401


def test_key_expires_after_90_days_unused(
    api_client: TestClient, phone: dict[str, Any], pg_session: Session
) -> None:
    pg_session.execute(update(DeviceSessionModel).values(expires_at=utc_now()))
    pg_session.commit()
    assert renew(api_client, phone).status_code == 401


def test_access_ends_in_one_day_and_the_key_outlives_it(
    api_client: TestClient, phone: dict[str, Any], pg_session: Session
) -> None:
    access = pg_session.scalar(select(DeviceSessionModel.session_id))
    stored = pg_session.get(SessionModel, access)
    assert stored is not None
    assert stored.expires_at - stored.created_at == timedelta(days=1)
    pg_session.execute(update(SessionModel).values(expires_at=utc_now()))
    pg_session.commit()
    assert not works(api_client, phone)
    assert works(api_client, renew(api_client, phone).json())


def test_signing_out_ends_only_this_phone(
    api_client: TestClient, phone: dict[str, Any], pg_session: Session
) -> None:
    other = api_client.post("/auth/device-sessions", json=LOGIN).json()
    res = api_client.delete("/auth/device-sessions", headers=bearer(phone))
    assert res.status_code == 204
    assert not works(api_client, phone)
    assert renew(api_client, phone).status_code == 401
    assert works(api_client, other)
    assert pg_session.scalar(select(func.count()).select_from(DeviceSessionModel)) == 1
    assert api_client.delete("/auth/device-sessions").status_code == 401


def test_new_password_disconnects_phones(
    api_client: TestClient, phone: dict[str, Any], pg_session: Session
) -> None:
    user_id = pg_session.scalar(select(UserModel.id))
    assert user_id is not None
    SqlAlchemyPasswordResetRepository(pg_session).add(
        user_id=user_id,
        token_hash=sha256(b"link").hexdigest(),
        expires_at=utc_now() + timedelta(minutes=5),
    )
    body = {"token": "link", "password": "outra-senha-2"}
    assert api_client.post("/auth/password/reset", json=body).status_code == 204
    assert not works(api_client, phone)
    assert renew(api_client, phone).status_code == 401


def test_phone_downloads_the_data_and_deletes_the_account(
    api_client: TestClient, phone: dict[str, Any]
) -> None:
    exported = api_client.get("/auth/me/export", headers=bearer(phone))
    assert exported.status_code == 200
    assert exported.json()["profile"]["email"] == phone["user"]["email"]

    def erase(password: str) -> Any:
        return api_client.request(
            "DELETE", "/auth/me", headers=bearer(phone), json={"password": password}
        )

    refused = erase("outra-senha-1")
    assert refused.status_code == 422
    assert refused.json()["error"] == "wrong_password"
    assert works(api_client, phone)

    assert erase(PASSWORD).status_code == 204
    assert not works(api_client, phone)
    renewal = api_client.post("/auth/device-sessions/renew", json={"key": phone["key"]})
    assert renewal.status_code == 401


def test_old_app_versions_are_told_to_update(api_client: TestClient) -> None:
    settings = api_client.app.state.settings  # type: ignore[attr-defined]
    settings.min_app_version = "1.10.0"

    def status(version: str) -> int:
        return int(api_client.get("/health", headers={"X-App-Version": version}).status_code)

    assert [status(v) for v in ("1.9.9", "weird", "1.10.0", "2.0")] == [426, 426, 200, 200]
    assert api_client.get("/health").status_code == 200
