from __future__ import annotations

import io
import logging
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from tests.accounts import sign_up

from chiaro.infrastructure.email import BrevoEmailSender

ANA = {"name": "Ana", "email": "ana@chiaro.app", "password": "senha-secreta-1"}


class Outbox:
    def __init__(self) -> None:
        self.sent: list[dict[str, str]] = []

    def send(self, *, to: str, subject: str, text: str) -> None:
        self.sent.append({"to": to, "subject": subject, "text": text})

    def token(self) -> str:
        return self.sent[-1]["text"].split("#confirm=")[1].split()[0]


@pytest.fixture()
def outbox(api_client: TestClient) -> Outbox:
    box = Outbox()
    api_client.app.state.email_sender = box  # type: ignore[attr-defined]
    return box


def ask(client: TestClient, email: str = "ana@chiaro.app", **extra: str) -> tuple[int, bytes]:
    res = client.post("/auth/register", json={"email": email, **extra})
    return res.status_code, res.content


def confirm(client: TestClient, token: str, password: str = "senha-secreta-1") -> int:
    body = {"token": token, "name": "Ana", "password": password}
    return int(client.post("/auth/register/confirm", json=body).status_code)


def test_the_link_in_the_email_creates_the_account_and_signs_in(
    api_client: TestClient, outbox: Outbox
) -> None:
    assert ask(api_client, "Ana@Chiaro.app", language="it-IT")[0] == 202
    assert outbox.sent[0]["to"] == "ana@chiaro.app"
    assert "Chiaro: conferma" in outbox.sent[0]["subject"]
    # Nothing exists, and nobody is signed in, until the link is opened.
    assert api_client.get("/auth/me").status_code == 401
    assert api_client.post("/auth/login", json=ANA).status_code == 401

    assert confirm(api_client, outbox.token()) == 201
    assert api_client.get("/auth/me").json()["email"] == "ana@chiaro.app"
    # The account is there: the same link makes no second one.
    assert confirm(api_client, outbox.token()) == 409


def test_an_address_with_an_account_gets_the_same_answer_and_no_link(
    api_client: TestClient, outbox: Outbox
) -> None:
    new = ask(api_client, "nova@chiaro.app")
    sign_up(api_client, ANA)
    outbox.sent.clear()
    api_client.cookies.clear()

    assert ask(api_client, "ana@chiaro.app") == new
    assert outbox.sent[0]["to"] == "ana@chiaro.app"
    assert "#confirm=" not in outbox.sent[0]["text"]


def test_a_link_that_is_not_one_is_refused(api_client: TestClient, outbox: Outbox) -> None:
    assert confirm(api_client, "made-up") == 422
    sign_up(api_client, ANA)
    session_token = api_client.cookies["chiaro_session"]
    api_client.cookies.clear()
    assert confirm(api_client, session_token) == 422


def test_asking_again_and_again_for_one_address_is_limited_but_recovery_is_not(
    api_client: TestClient, outbox: Outbox
) -> None:
    sign_up(api_client, ANA)  # the first of three
    for _ in range(2):
        assert ask(api_client)[0] == 202
    status_code, body = ask(api_client)
    assert status_code == 429
    assert b"too_many_attempts" in body
    res = api_client.post("/auth/password/forgot", json={"email": "ana@chiaro.app"})
    assert res.status_code == 202


@pytest.fixture()
def logs() -> Generator[io.StringIO, None, None]:
    handler = logging.getLogger("chiaro").handlers[0]
    assert isinstance(handler, logging.StreamHandler)
    output = io.StringIO()
    previous = handler.setStream(output)
    yield output
    if previous is not None:
        handler.setStream(previous)


def test_without_a_key_the_link_is_written_to_the_log_only_off_a_server(
    logs: io.StringIO,
) -> None:
    text = "Abra o link https://chiaro.example/#confirm=abc"
    BrevoEmailSender(api_key=None, sender="s@chiaro.app", log_unsent=True).send(
        to="ana@chiaro.app", subject="Chiaro", text=text
    )
    assert "#confirm=abc" in logs.getvalue()

    logs.truncate(0)
    logs.seek(0)
    BrevoEmailSender(api_key=None, sender="s@chiaro.app").send(
        to="ana@chiaro.app", subject="Chiaro", text=text
    )
    assert "BREVO_KEY is not set" in logs.getvalue()
    assert "confirm" not in logs.getvalue()
    assert "ana@" not in logs.getvalue()


def test_on_vercel_the_app_never_writes_e_mails_to_the_log(
    capsys: pytest.CaptureFixture[str],
) -> None:
    from chiaro.http.app import create_app
    from chiaro.infrastructure.config import Settings

    for vercel, written in ((True, False), (False, True)):
        settings = Settings(
            database_url="postgresql+psycopg://u:p@localhost/db", jwt_secret="x" * 32, vercel=vercel
        )
        # Building the app sends its log to the standard output, read here.
        sender = create_app(settings=settings).state.email_sender
        capsys.readouterr()
        sender.send(to="ana@chiaro.app", subject="Chiaro", text="#confirm=abc")
        assert ("#confirm=abc" in capsys.readouterr().out) is written


def test_confirming_again_and_again_from_one_address_is_limited(api_client: TestClient) -> None:
    for _ in range(20):
        assert confirm(api_client, "made-up") == 422
    assert confirm(api_client, "made-up") == 429
