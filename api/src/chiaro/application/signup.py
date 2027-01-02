"""Signing up in two steps: the address first, then the name and password from its link.

The password comes only after the link. Kept from the first step, it would let anyone create an
account on someone else's address with a password they know, waiting for its owner to click.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from chiaro.application.auth_use_cases import AuthResult, RegisterUser
from chiaro.application.ports import (
    PasswordHasher,
    SessionRepository,
    TokenService,
    UserRepository,
)
from chiaro.domain.entities import normalize_email
from chiaro.domain.errors import ForbiddenError

LINK_MINUTES = 30

# Subject, then the text with the link. The second one goes to an address that has an account:
# the answer to the sign-up is the same, and only the owner of the address learns the difference.
_MESSAGES = {
    "pt-BR": (
        "Chiaro: confirme seu e-mail",
        "Para criar sua conta no Chiaro, abra o link abaixo. Ele vale {minutes} minutos."
        "\n\n{link}\n\nSe não foi você quem pediu, ignore este e-mail.",
        "Chiaro: você já tem uma conta",
        "Alguém pediu para criar uma conta no Chiaro com este e-mail, mas ele já tem uma. "
        "Para entrar sem lembrar a senha, use “Esqueci minha senha” na tela de entrada."
        "\n\n{app}\n\n"
        "Se não foi você, ignore este e-mail: nada mudou na sua conta.",
    ),
    "en-US": (
        "Chiaro: confirm your e-mail",
        "To create your Chiaro account, open the link below. It lasts {minutes} minutes."
        "\n\n{link}\n\nIf you did not ask for this, ignore this e-mail.",
        "Chiaro: you already have an account",
        "Someone asked to create a Chiaro account with this e-mail, but it already has one. "
        "To sign in without your password, use “I forgot my password” on the sign-in screen."
        "\n\n{app}\n\nIf it was not you, ignore this e-mail: nothing changed in your account.",
    ),
    "it-IT": (
        "Chiaro: conferma la tua e-mail",
        "Per creare il tuo account Chiaro, apri il link qui sotto. Vale {minutes} minuti."
        "\n\n{link}\n\nSe non l'hai richiesto tu, ignora questa e-mail.",
        "Chiaro: hai già un account",
        "Qualcuno ha chiesto di creare un account Chiaro con questa e-mail, ma ne ha già uno. "
        "Per entrare senza la password, usa “Ho dimenticato la password” nella schermata "
        "di accesso."
        "\n\n{app}\n\nSe non sei stato tu, ignora questa e-mail: il tuo account non è cambiato.",
    ),
}


class SignupTokens(TokenService, Protocol):
    def create_signup_token(self, *, email: str, minutes: int = LINK_MINUTES) -> str: ...

    def read_signup_email(self, token: str) -> str:
        """Raises ValidationError when the link is expired or was not made here."""
        ...


@dataclass(frozen=True)
class Message:
    to: str
    subject: str
    text: str


def _closed() -> ForbiddenError:
    return ForbiddenError("Sign-ups are closed.", code="signups_closed")


class RequestSignup:
    """Returns the e-mail to send, so the caller can let go of the database first."""

    def __init__(
        self, users: UserRepository, tokens: SignupTokens, *, app_url: str, max_users: int
    ) -> None:
        self._users = users
        self._tokens = tokens
        self._app_url = app_url.rstrip("/")
        self._max_users = max_users

    def execute(self, *, email: str, language: str) -> Message:
        address = normalize_email(email)
        # Before looking the address up: "closed" must not tell who has an account.
        if self._users.count() >= self._max_users:
            raise _closed()
        subject, text, known_subject, known_text = _MESSAGES[language]
        if self._users.get_by_email(address) is not None:
            return Message(address, known_subject, known_text.format(app=self._app_url))
        token = self._tokens.create_signup_token(email=address, minutes=LINK_MINUTES)
        # After "#" the token is never sent to a server, so it stays out of access logs.
        link = f"{self._app_url}/#confirm={token}"
        return Message(address, subject, text.format(minutes=LINK_MINUTES, link=link))


class ConfirmSignup:
    """The link, the name and the password make the account and open its session."""

    def __init__(
        self,
        users: UserRepository,
        hasher: PasswordHasher,
        tokens: SignupTokens,
        sessions: SessionRepository,
        *,
        max_users: int,
    ) -> None:
        self._tokens = tokens
        self._register = RegisterUser(users, hasher, tokens, sessions, max_users=max_users)

    def execute(self, *, token: str, name: str, password: str) -> AuthResult:
        email = self._tokens.read_signup_email(token)
        return self._register.execute(name=name, email=email, password=password)
