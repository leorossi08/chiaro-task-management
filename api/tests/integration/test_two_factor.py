from __future__ import annotations

import io
import logging
from collections.abc import Generator
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session
from tests.integration.two_step import Authenticator, Clock, turn_on

from chiaro.application import two_factor
from chiaro.domain.entities import utc_now
from chiaro.domain.two_factor import browser_name
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.models import (
    LoginChallengeModel,
    RecoveryCodeModel,
    SessionModel,
    TrustedBrowserModel,
    TwoFactorModel,
    UserModel,
)
from chiaro.infrastructure.repositories import SqlAlchemyPasswordResetRepository
from chiaro.infrastructure.totp import TotpService

PASSWORD = "senha-secreta-1"
ANA = {"name": "Ana", "email": "ana@chiaro.app", "password": PASSWORD}
LOGIN = {"email": ANA["email"], "password": PASSWORD}


@pytest.fixture()
def clock(monkeypatch: pytest.MonkeyPatch) -> Clock:
    clock = Clock()
    monkeypatch.setattr(two_factor, "utc_now", clock)
    return clock


@pytest.fixture()
def app(api_client: TestClient, clock: Clock) -> Authenticator:
    """An account with two-step verification on, and nobody signed in."""
    api_client.post("/auth/register", json=ANA)
    app = turn_on(api_client, PASSWORD, clock)
    api_client.post("/auth/logout")
    api_client.cookies.clear()
    return app


def ask(client: TestClient, path: str = "/auth/login") -> str:
    """Types the right password and gets the challenge."""
    res = client.post(path, json=LOGIN)
    assert (res.status_code, res.json()["error"]) == (401, "mfa_required")
    challenge: str = res.json()["challenge"]
    return challenge


def verify(client: TestClient, challenge: str, code: str, *, trust: bool = False) -> Any:
    body = {"challenge": challenge, "code": code, "trust_browser": trust}
    return client.post("/auth/login/verify", json=body)


def sign_in(client: TestClient, code: str, *, trust: bool = False) -> None:
    assert verify(client, ask(client), code, trust=trust).status_code == 200


def error(res: Any) -> tuple[int, str]:
    return res.status_code, res.json()["error"]


WRONG = (422, "mfa_code_invalid")


def test_password_alone_opens_nothing(
    api_client: TestClient, app: Authenticator, pg_session: Session
) -> None:
    for path in ("/auth/login", "/auth/device-sessions"):
        res = api_client.post(path, json=LOGIN)
        assert error(res) == (401, "mfa_required")
        assert "set-cookie" not in res.headers
        assert set(res.json()) == {"error", "detail", "request_id", "challenge"}
    assert pg_session.scalar(select(func.count()).select_from(SessionModel)) == 0
    # The challenge is not a session.
    challenge = ask(api_client)
    headers = {"Authorization": f"Bearer {challenge}"}
    assert api_client.get("/auth/me", headers=headers).status_code == 401

    res = verify(api_client, challenge, app.next_code())
    assert res.json()["email"] == ANA["email"]
    assert api_client.get("/auth/me").status_code == 200


def test_wrong_password_never_tells_that_the_code_is_on(
    api_client: TestClient, app: Authenticator
) -> None:
    del app
    res = api_client.post("/auth/login", json={**LOGIN, "password": "errada-123"})
    assert error(res) == (401, "invalid_credentials")
    assert "challenge" not in res.json()


def test_the_right_password_is_not_a_failed_attempt(
    api_client: TestClient, app: Authenticator
) -> None:
    for _ in range(12):
        ask(api_client)
    sign_in(api_client, app.next_code())


def test_seen_only_after_the_code(
    api_client: TestClient, app: Authenticator, pg_session: Session
) -> None:
    long_ago = utc_now() - timedelta(days=90)
    pg_session.execute(update(UserModel).values(last_seen_at=long_ago))
    pg_session.commit()
    ask(api_client)
    assert pg_session.scalar(select(UserModel.last_seen_at)) == long_ago
    pg_session.commit()
    sign_in(api_client, app.next_code())
    seen = pg_session.scalar(select(UserModel.last_seen_at))
    assert seen is not None
    assert seen > long_ago


def test_phone_connects_with_the_code(api_client: TestClient, app: Authenticator) -> None:
    challenge = ask(api_client, "/auth/device-sessions")
    body = {"challenge": challenge, "code": app.next_code()}
    res = api_client.post("/auth/device-sessions/verify", json=body)
    assert res.status_code == 201
    assert "set-cookie" not in res.headers
    # Renewing never asks for a code again.
    assert (
        api_client.post("/auth/device-sessions/renew", json={"key": res.json()["key"]}).status_code
        == 200
    )


def test_each_code_works_once(api_client: TestClient, app: Authenticator) -> None:
    # The code that turned it on was already used.
    assert error(verify(api_client, ask(api_client), app.code())) == WRONG
    code = app.next_code()
    sign_in(api_client, code)
    assert error(verify(api_client, ask(api_client), code)) == WRONG


def test_simultaneous_uses_of_one_code(
    api_client: TestClient, app: Authenticator, monkeypatch: pytest.MonkeyPatch
) -> None:
    code = app.next_code()
    challenges = [ask(api_client) for _ in range(4)]
    state = api_client.app.state  # type: ignore[attr-defined]
    monkeypatch.setattr(state.mfa_limiter, "hit", lambda key: None)
    with ThreadPoolExecutor(4) as pool:
        codes = list(pool.map(lambda c: verify(api_client, c, code).status_code, challenges))
    assert sorted(codes) == [200, 422, 422, 422]


def test_phone_clock_up_to_30_seconds_off(api_client: TestClient, app: Authenticator) -> None:
    app.clock.now += timedelta(minutes=5)
    challenge = ask(api_client)
    assert error(verify(api_client, challenge, app.code(-60))) == WRONG
    assert error(verify(api_client, challenge, app.code(60))) == WRONG
    sign_in(api_client, app.code(-30))
    sign_in(api_client, app.code(30))


def test_sixth_wrong_code_is_blocked_whatever_the_ip(
    api_client: TestClient, app: Authenticator
) -> None:
    challenge = ask(api_client)
    for i in range(5):
        headers = {"X-Forwarded-For": f"203.0.113.{i}"}
        body = {"challenge": challenge, "code": app.wrong_code()}
        res = api_client.post("/auth/login/verify", json=body, headers=headers)
        assert error(res) == WRONG
    # A new challenge does not start the count again, and not even a right code passes.
    res = verify(api_client, ask(api_client), app.next_code())
    assert error(res) == (429, "too_many_attempts")


def test_after_100_failures_only_a_recovery_code_works(
    api_client: TestClient, app: Authenticator, pg_session: Session
) -> None:
    pg_session.execute(update(TwoFactorModel).values(failures=100))
    pg_session.commit()
    assert error(verify(api_client, ask(api_client), app.next_code())) == (403, "mfa_locked")
    sign_in(api_client, app.recovery[0])
    sign_in(api_client, app.next_code())


def test_recovery_code_works_once(api_client: TestClient, app: Authenticator) -> None:
    assert len(set(app.recovery)) == 10
    # As people type it: small letters, spaces instead of dashes.
    typed = app.recovery[3].lower().replace("-", " ")
    sign_in(api_client, typed)
    assert api_client.get("/auth/mfa").json()["recovery_codes_left"] == 9
    assert error(verify(api_client, ask(api_client), typed)) == WRONG


def test_challenge_is_used_once_and_expires(
    api_client: TestClient, app: Authenticator, pg_session: Session
) -> None:
    challenge = ask(api_client)
    assert verify(api_client, challenge, app.next_code()).status_code == 200
    expired = (401, "mfa_expired")
    assert error(verify(api_client, challenge, app.next_code())) == expired

    challenge = ask(api_client)
    pg_session.execute(update(LoginChallengeModel).values(expires_at=utc_now()))
    pg_session.commit()
    assert error(verify(api_client, challenge, app.next_code())) == expired
    assert error(verify(api_client, "inventado", app.next_code())) == expired


def test_trusted_browser_skips_the_code_until_removed(
    api_client: TestClient, app: Authenticator, pg_session: Session
) -> None:
    api_client.headers["user-agent"] = "Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0 Safari/537.36"
    res = verify(api_client, ask(api_client), app.next_code(), trust=True)
    cookie = next(c for c in res.headers.get_list("set-cookie") if c.startswith("chiaro_trusted="))
    assert "Max-Age=2592000" in cookie
    assert "HttpOnly" in cookie
    api_client.post("/auth/logout")
    assert api_client.post("/auth/login", json=LOGIN).status_code == 200
    # Only with the password, and never for a phone.
    wrong = api_client.post("/auth/login", json={**LOGIN, "password": "errada-123"})
    assert error(wrong) == (401, "invalid_credentials")
    ask(api_client, "/auth/device-sessions")

    (browser,) = api_client.get("/auth/mfa").json()["trusted_browsers"]
    assert browser["name"] == "Chrome · Linux"
    path = f"/auth/mfa/trusted-browsers/{browser['id']}"
    assert api_client.delete(path).status_code == 204
    assert api_client.delete(path).status_code == 404
    ask(api_client)

    sign_in(api_client, app.next_code(), trust=True)
    pg_session.execute(update(TrustedBrowserModel).values(expires_at=utc_now()))
    pg_session.commit()
    ask(api_client)


def test_trust_of_one_account_does_not_serve_another(
    api_client: TestClient, app: Authenticator, clock: Clock
) -> None:
    sign_in(api_client, app.next_code(), trust=True)
    trusted = api_client.cookies["chiaro_trusted"]
    (browser,) = api_client.get("/auth/mfa").json()["trusted_browsers"]
    api_client.cookies.clear()
    bia = {**ANA, "email": "bia@chiaro.app"}
    api_client.post("/auth/register", json=bia)
    turn_on(api_client, PASSWORD, clock)
    assert api_client.delete(f"/auth/mfa/trusted-browsers/{browser['id']}").status_code == 404
    api_client.cookies.clear()
    api_client.cookies.set("chiaro_trusted", trusted)
    res = api_client.post("/auth/login", json={"email": bia["email"], "password": PASSWORD})
    assert error(res) == (401, "mfa_required")


def test_turning_on_needs_the_password_and_a_right_code(
    api_client: TestClient, clock: Clock
) -> None:
    api_client.post("/auth/register", json=ANA)
    assert api_client.get("/auth/mfa").json() == {
        "available": True,
        "enabled_at": None,
        "recovery_codes_left": 0,
        "trusted_browsers": [],
    }
    assert error(api_client.post("/auth/mfa/enable", json={"code": "123456"})) == (
        409,
        "mfa_not_started",
    )
    wrong = api_client.post("/auth/mfa/setup", json={"password": "errada-123"})
    assert error(wrong) == (422, "wrong_password")

    setup = api_client.post("/auth/mfa/setup", json={"password": PASSWORD}).json()
    assert setup["uri"].startswith("otpauth://totp/Chiaro:ana%40chiaro.app?secret=")
    pending = Authenticator(clock, setup["secret"], [])
    assert error(api_client.post("/auth/mfa/enable", json={"code": pending.wrong_code()})) == WRONG
    # A set-up left halfway changes nothing.
    assert api_client.post("/auth/login", json=LOGIN).status_code == 200

    # Starting again gives another secret, and the first one stops working.
    app = turn_on(api_client, PASSWORD, clock)
    assert app.secret != setup["secret"]
    again = api_client.post("/auth/mfa/setup", json={"password": PASSWORD})
    assert error(again) == (409, "mfa_on")


def test_turning_on_ends_every_other_session(
    api_client: TestClient, clock: Clock, pg_session: Session
) -> None:
    api_client.post("/auth/register", json=ANA)
    other = api_client.cookies["chiaro_session"]
    phone = api_client.post("/auth/device-sessions", json=LOGIN).json()
    api_client.post("/auth/login", json=LOGIN)
    turn_on(api_client, PASSWORD, clock)

    assert api_client.get("/auth/me").status_code == 200
    assert pg_session.scalar(select(func.count()).select_from(SessionModel)) == 1
    renewal = api_client.post("/auth/device-sessions/renew", json={"key": phone["key"]})
    assert renewal.status_code == 401
    api_client.cookies.clear()
    api_client.cookies.set("chiaro_session", other)
    assert api_client.get("/auth/me").status_code == 401


def test_turning_on_from_the_phone_keeps_the_phone(api_client: TestClient, clock: Clock) -> None:
    api_client.post("/auth/register", json=ANA)
    api_client.cookies.clear()
    phone = api_client.post("/auth/device-sessions", json=LOGIN).json()
    api_client.headers["Authorization"] = f"Bearer {phone['access_token']}"
    turn_on(api_client, PASSWORD, clock)
    assert api_client.get("/auth/me").status_code == 200
    renewal = api_client.post("/auth/device-sessions/renew", json={"key": phone["key"]})
    assert renewal.status_code == 200


def test_turning_off_needs_password_and_code(
    api_client: TestClient, app: Authenticator, pg_session: Session
) -> None:
    sign_in(api_client, app.next_code(), trust=True)

    def turn_off(password: str, code: str) -> Any:
        body = {"password": password, "code": code}
        return api_client.post("/auth/mfa/disable", json=body)

    assert error(turn_off("errada-123", app.next_code())) == (422, "wrong_password")
    assert error(turn_off(PASSWORD, app.wrong_code())) == WRONG
    assert turn_off(PASSWORD, app.next_code()).status_code == 204
    assert api_client.post("/auth/login", json=LOGIN).status_code == 200
    for model in (TwoFactorModel, RecoveryCodeModel, TrustedBrowserModel, LoginChallengeModel):
        assert pg_session.scalar(select(func.count()).select_from(model)) == 0
    assert error(turn_off(PASSWORD, app.recovery[0])) == (409, "mfa_off")


def test_new_recovery_codes_replace_the_old_ones(
    api_client: TestClient, app: Authenticator
) -> None:
    sign_in(api_client, app.next_code())
    body = {"password": PASSWORD, "code": app.wrong_code()}
    assert error(api_client.post("/auth/mfa/recovery-codes", json=body)) == WRONG
    body["code"] = app.next_code()
    fresh = api_client.post("/auth/mfa/recovery-codes", json=body).json()["recovery_codes"]
    assert not set(fresh) & set(app.recovery)
    assert error(verify(api_client, ask(api_client), app.recovery[0])) == WRONG
    sign_in(api_client, fresh[0])


def test_deleting_the_account_needs_the_code(api_client: TestClient, app: Authenticator) -> None:
    sign_in(api_client, app.next_code())

    def delete(**body: str) -> Any:
        return api_client.request("DELETE", "/auth/me", json=body)

    assert error(delete(password="errada-123")) == (422, "wrong_password")
    assert error(delete(password=PASSWORD)) == (422, "mfa_code_required")
    assert error(delete(password=PASSWORD, code=app.wrong_code())) == WRONG
    assert api_client.get("/auth/me").status_code == 200
    assert delete(password=PASSWORD, code=app.next_code()).status_code == 204
    res = api_client.post("/auth/login", json=LOGIN)
    assert error(res) == (401, "invalid_credentials")


def test_password_reset_does_not_turn_it_off(
    api_client: TestClient, app: Authenticator, pg_session: Session
) -> None:
    sign_in(api_client, app.next_code(), trust=True)
    challenge = ask_without_trust(api_client)
    user_id = pg_session.scalars(select(UserModel.id)).one()
    resets = SqlAlchemyPasswordResetRepository(pg_session)
    resets.add(
        user_id=user_id, token_hash="hash-do-link", expires_at=utc_now() + timedelta(minutes=5)
    )
    new_hash = pg_session.scalars(select(UserModel.password_hash)).one()
    assert resets.redeem(token_hash="hash-do-link", password_hash=new_hash)

    # Neither the trusted browser nor a challenge from before it survives.
    ask(api_client)
    assert error(verify(api_client, challenge, app.next_code())) == (401, "mfa_expired")
    sign_in(api_client, app.next_code())


def ask_without_trust(client: TestClient) -> str:
    trusted = client.cookies["chiaro_trusted"]
    client.cookies.delete("chiaro_trusted")
    challenge = ask(client)
    client.cookies.set("chiaro_trusted", trusted)
    return challenge


@pytest.fixture()
def logs(api_client: TestClient) -> Generator[io.StringIO, None, None]:
    del api_client  # The application configures the handler this fixture reads.
    handler = logging.getLogger("chiaro").handlers[0]
    assert isinstance(handler, logging.StreamHandler)
    output = io.StringIO()
    previous = handler.setStream(output)
    yield output
    if previous is not None:
        handler.setStream(previous)


def test_secrets_stay_out_of_logs_database_and_download(
    api_client: TestClient, logs: io.StringIO, app: Authenticator, pg_session: Session
) -> None:
    code = app.next_code()
    challenge = ask(api_client)
    verify(api_client, challenge, app.wrong_code())
    verify(api_client, challenge, code, trust=True)
    trusted = api_client.cookies["chiaro_trusted"]
    download = api_client.get("/auth/me/export").text
    factor = pg_session.scalars(select(TwoFactorModel)).one()
    stored = [row.code_hash for row in pg_session.scalars(select(RecoveryCodeModel))]
    stored += [row.token_hash for row in pg_session.scalars(select(TrustedBrowserModel))]
    everything = logs.getvalue() + download + "".join(stored)
    assert logs.getvalue()
    for secret in (app.secret, code, challenge, trusted, *app.recovery):
        assert secret not in everything
        assert secret.encode() not in factor.secret
        assert secret.replace("-", "") not in everything


def test_secret_of_one_account_does_not_open_in_another(
    api_client: TestClient, app: Authenticator, pg_session: Session
) -> None:
    factor = pg_session.scalars(select(TwoFactorModel)).one()
    service = TotpService("ab" * 32)
    now = app.clock.now
    assert service.match(factor.secret, factor.user_id, app.code(), now) is not None
    with pytest.raises(Exception) as exc:
        service.match(factor.secret, type(factor.user_id)(int=1), app.code(), now)
    assert type(exc.value).__name__ == "InvalidTag"


def test_without_a_key_only_the_authenticator_stops(
    api_client: TestClient, app: Authenticator
) -> None:
    api_client.app.state.totp_service = TotpService(None)  # type: ignore[attr-defined]
    unavailable = (403, "mfa_unavailable")
    assert error(verify(api_client, ask(api_client), app.next_code())) == unavailable
    sign_in(api_client, app.recovery[0])
    assert api_client.get("/auth/mfa").json()["available"] is False
    bia = {**ANA, "email": "bia@chiaro.app"}
    assert api_client.post("/auth/register", json=bia).status_code == 201
    setup = api_client.post("/auth/mfa/setup", json={"password": PASSWORD})
    assert error(setup) == unavailable


def test_key_must_be_whole() -> None:
    base: dict[str, Any] = {"database_url": "postgresql://x/y", "jwt_secret": "x" * 40}
    assert Settings(**base, mfa_encryption_key="").mfa_encryption_key is None
    for bad in ("ab" * 31, "zz" * 32):
        with pytest.raises(ValidationError):
            Settings(**base, mfa_encryption_key=bad)


def test_purge_clears_what_expired(
    api_client: TestClient, app: Authenticator, clock: Clock, pg_session: Session
) -> None:
    sign_in(api_client, app.next_code(), trust=True)
    api_client.cookies.clear()
    ask(api_client)
    api_client.post("/auth/register", json={**ANA, "email": "bia@chiaro.app"})
    api_client.post("/auth/mfa/setup", json={"password": PASSWORD})
    api_client.post("/auth/register", json={**ANA, "email": "caio@chiaro.app"})
    api_client.post("/auth/mfa/setup", json={"password": PASSWORD})
    old = utc_now() - timedelta(days=2)
    bia = select(UserModel.id).where(UserModel.email == "bia@chiaro.app").scalar_subquery()
    pg_session.execute(update(LoginChallengeModel).values(expires_at=old))
    pg_session.execute(update(TrustedBrowserModel).values(expires_at=old))
    pg_session.execute(
        update(TwoFactorModel)
        .where(TwoFactorModel.enabled_at.is_not(None) | (TwoFactorModel.user_id == bia))
        .values(created_at=old)
        .execution_options(synchronize_session=False)
    )
    pg_session.commit()
    api_client.app.state.settings.cron_secret = "cron"  # type: ignore[attr-defined]
    res = api_client.get("/maintenance/purge", headers={"authorization": "Bearer cron"})
    assert res.status_code < 300
    assert pg_session.scalar(select(func.count()).select_from(LoginChallengeModel)) == 0
    assert pg_session.scalar(select(func.count()).select_from(TrustedBrowserModel)) == 0
    # Ana's is on and Caio's is from today.
    assert pg_session.scalar(select(func.count()).select_from(TwoFactorModel)) == 2


@pytest.mark.parametrize(
    ("agent", "name"),
    [
        ("Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537 Edg/140", "Edge · Windows"),
        ("Mozilla/5.0 (iPhone; CPU iPhone OS 18 like Mac OS X) CriOS/140", "Chrome · iPhone"),
        ("Mozilla/5.0 (Linux; Android 16) Gecko Firefox/140", "Firefox · Android"),
        ("curl/8", ""),
    ],
)
def test_browser_name(agent: str, name: str) -> None:
    assert browser_name(agent) == name
