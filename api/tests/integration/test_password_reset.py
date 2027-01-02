from __future__ import annotations

import io
import logging
import time
import urllib.error
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import anyio
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session
from tests.accounts import sign_up

from chiaro.domain.entities import utc_now
from chiaro.infrastructure.email import BrevoEmailSender
from chiaro.infrastructure.models import PasswordResetModel

ANA = {"name": "Ana", "email": "ana@chiaro.app", "password": "senha-antiga-1"}
NEW_PASSWORD = "senha-nova-22"


class Outbox:
    def __init__(self) -> None:
        self.sent: list[dict[str, str]] = []

    def send(self, *, to: str, subject: str, text: str) -> None:
        self.sent.append({"to": to, "subject": subject, "text": text})

    def token(self) -> str:
        return self.sent[-1]["text"].split("#reset=")[1].split()[0]


@pytest.fixture()
def outbox(api_client: TestClient) -> Outbox:
    box = Outbox()
    state = api_client.app.state  # type: ignore[attr-defined]
    state.email_sender = box
    state.settings.password_reset_min_seconds = 0
    sign_up(api_client, ANA)
    box.sent.clear()  # the sign-up link
    return box


def ask(client: TestClient, email: str = "ana@chiaro.app") -> int:
    return int(client.post("/auth/password/forgot", json={"email": email}).status_code)


def reset(client: TestClient, token: str, password: str = NEW_PASSWORD) -> int:
    body = {"token": token, "password": password}
    return int(client.post("/auth/password/reset", json=body).status_code)


def login(client: TestClient, password: str) -> int:
    body = {"email": ANA["email"], "password": password}
    return int(client.post("/auth/login", json=body).status_code)


def test_link_sets_a_new_password_once_and_ends_sessions(
    api_client: TestClient, outbox: Outbox
) -> None:
    assert ask(api_client, "ANA@chiaro.app") == 202
    assert outbox.sent[0]["to"] == "ana@chiaro.app"
    token = outbox.token()

    assert reset(api_client, token) == 204
    assert api_client.get("/auth/me").status_code == 401
    assert login(api_client, ANA["password"]) == 401
    assert login(api_client, NEW_PASSWORD) == 200
    assert reset(api_client, token, "outra-senha-333") == 422


def test_unknown_address_gets_the_same_answer_and_no_email(
    api_client: TestClient, outbox: Outbox
) -> None:
    known = api_client.post("/auth/password/forgot", json={"email": ANA["email"]})
    unknown = api_client.post("/auth/password/forgot", json={"email": "bia@chiaro.app"})
    assert (known.status_code, known.content) == (unknown.status_code, unknown.content)
    assert [mail["to"] for mail in outbox.sent] == ["ana@chiaro.app"]


def test_expired_link_is_refused(
    api_client: TestClient, outbox: Outbox, pg_session: Session
) -> None:
    ask(api_client)
    pg_session.execute(update(PasswordResetModel).values(expires_at=utc_now() - timedelta(1)))
    pg_session.commit()
    assert reset(api_client, outbox.token()) == 422
    assert login(api_client, ANA["password"]) == 200


def test_using_one_link_cancels_the_others(
    api_client: TestClient, outbox: Outbox, pg_session: Session
) -> None:
    ask(api_client)
    first = outbox.token()
    ask(api_client)
    assert reset(api_client, outbox.token()) == 204
    assert reset(api_client, first) == 422
    assert pg_session.scalar(select(func.count()).select_from(PasswordResetModel)) == 0


def test_requests_for_one_address_are_limited(api_client: TestClient, outbox: Outbox) -> None:
    assert [ask(api_client) for _ in range(4)] == [202, 202, 202, 429]
    assert len(outbox.sent) == 3


def test_provider_failure_is_logged_without_personal_data(
    api_client: TestClient, outbox: Outbox, monkeypatch: pytest.MonkeyPatch
) -> None:
    def refuse(*_args: object, **_kwargs: object) -> None:
        raise urllib.error.URLError("ana@chiaro.app")

    monkeypatch.setattr("urllib.request.urlopen", refuse)
    api_client.app.state.email_sender = BrevoEmailSender(  # type: ignore[attr-defined]
        api_key="test-key", sender="sender@chiaro.app"
    )
    handler = logging.getLogger("chiaro").handlers[0]
    assert isinstance(handler, logging.StreamHandler)
    written = io.StringIO()
    previous = handler.setStream(written)
    try:
        assert ask(api_client) == 202
    finally:
        if previous is not None:
            handler.setStream(previous)
    assert "e-mail not sent" in written.getvalue()
    assert "ana@" not in written.getvalue()
    assert "test-key" not in written.getvalue()


def test_the_answer_waits_the_minimum_with_or_without_an_account(
    api_client: TestClient, outbox: Outbox
) -> None:
    api_client.app.state.settings.password_reset_min_seconds = 0.3  # type: ignore[attr-defined]
    for email in ("ana@chiaro.app", "ninguem@chiaro.app"):
        started = time.monotonic()
        assert ask(api_client, email) == 202
        assert time.monotonic() - started >= 0.3


def test_the_wait_holds_no_thread_other_requests_need(
    api_client: TestClient, outbox: Outbox
) -> None:
    """Sync routes share a small pool of threads: a sleeping one would keep them waiting."""
    api_client.app.state.settings.password_reset_min_seconds = 1.5  # type: ignore[attr-defined]
    limiter = api_client.portal.call(anyio.to_thread.current_default_thread_limiter)  # type: ignore[union-attr]
    tokens = limiter.total_tokens
    limiter.total_tokens = 1
    try:
        with ThreadPoolExecutor(1) as pool:
            asked = pool.submit(ask, api_client)
            time.sleep(0.3)  # the request for a link is now waiting
            started = time.monotonic()
            assert api_client.get("/health").status_code == 200
            assert time.monotonic() - started < 0.8
            assert asked.result() == 202
    finally:
        limiter.total_tokens = tokens
