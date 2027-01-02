from __future__ import annotations

import pytest
from tests.fakes import InMemoryUserRepository
from tests.unit.test_use_cases import FakeHasher, FakeSessions

from chiaro.application.signup import ConfirmSignup, Message, RequestSignup
from chiaro.domain.entities import User
from chiaro.domain.errors import ConflictError, ForbiddenError
from chiaro.infrastructure.security import JwtTokenService

APP_URL = "https://chiaro.example"


@pytest.fixture()
def users() -> InMemoryUserRepository:
    return InMemoryUserRepository()


@pytest.fixture()
def tokens() -> JwtTokenService:
    return JwtTokenService(secret="s" * 32, expires_minutes=60)


def _ask(
    users: InMemoryUserRepository, tokens: JwtTokenService, email: str, max_users: int = 50
) -> Message:
    use_case = RequestSignup(users, tokens, app_url=APP_URL + "/", max_users=max_users)
    return use_case.execute(email=email, language="pt-BR")


def _link_token(text: str) -> str:
    return text.split("#confirm=")[1].split()[0]


def test_a_new_address_gets_a_link_that_names_it(
    users: InMemoryUserRepository, tokens: JwtTokenService
) -> None:
    message = _ask(users, tokens, " Ana@Chiaro.app ")
    assert message.to == "ana@chiaro.app"
    assert f"{APP_URL}/#confirm=" in message.text
    assert tokens.read_signup_email(_link_token(message.text)) == "ana@chiaro.app"


def test_an_address_with_an_account_gets_a_notice_without_a_link(
    users: InMemoryUserRepository, tokens: JwtTokenService
) -> None:
    users.add(User.create(name="Ana", email="ana@chiaro.app", password_hash="x"))
    message = _ask(users, tokens, "ana@chiaro.app")
    assert message.to == "ana@chiaro.app"
    assert "#confirm=" not in message.text
    assert "Esqueci minha senha" in message.text


def test_when_full_every_address_gets_the_same_refusal(
    users: InMemoryUserRepository, tokens: JwtTokenService
) -> None:
    users.add(User.create(name="Ana", email="ana@chiaro.app", password_hash="x"))
    for email in ("ana@chiaro.app", "nova@chiaro.app"):
        with pytest.raises(ForbiddenError, match="closed"):
            _ask(users, tokens, email, max_users=1)


def test_the_link_creates_the_account_once(
    users: InMemoryUserRepository, tokens: JwtTokenService
) -> None:
    token = _link_token(_ask(users, tokens, "ana@chiaro.app").text)
    confirm = ConfirmSignup(users, FakeHasher(), tokens, FakeSessions(), max_users=50)

    result = confirm.execute(token=token, name="Ana", password="senha-forte-1")

    assert result.user.email == "ana@chiaro.app"
    assert users.get_by_email("ana@chiaro.app") is not None
    with pytest.raises(ConflictError):
        confirm.execute(token=token, name="Outra", password="senha-forte-2")
