"""Helpers for the tests that need two-step verification on."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

import pyotp
from fastapi.testclient import TestClient

from chiaro.domain.entities import utc_now


class Clock:
    """The time the codes are checked against. Each code works once, so tests move it."""

    def __init__(self) -> None:
        # The middle of a step: a few real seconds cannot change which code is right.
        self.now = datetime.fromtimestamp(
            utc_now().timestamp() // 30 * 30 + 15, tz=utc_now().tzinfo
        )

    def __call__(self) -> datetime:
        return self.now


class Authenticator:
    def __init__(self, clock: Clock, secret: str, recovery: list[str]) -> None:
        self.clock = clock
        self.secret = secret
        self.recovery = recovery

    def code(self, seconds: int = 0) -> str:
        return pyotp.TOTP(self.secret).at(self.clock.now + timedelta(seconds=seconds))

    def next_code(self) -> str:
        self.clock.now += timedelta(seconds=30)
        return self.code()

    def wrong_code(self) -> str:
        near = {self.code(seconds) for seconds in (-60, -30, 0, 30, 60)}
        return next(
            code
            for code in ("000000", "111111", "222222", *map(str, range(300000, 300009)))
            if code not in near
        )


def turn_on(client: TestClient, password: str, clock: Clock) -> Authenticator:
    setup: dict[str, Any] = client.post("/auth/mfa/setup", json={"password": password}).json()
    app = Authenticator(clock, setup["secret"], [])
    res = client.post("/auth/mfa/enable", json={"code": app.code()})
    assert res.status_code == 200, res.text
    app.recovery = res.json()["recovery_codes"]
    return app
