from __future__ import annotations

import hashlib
import secrets
from datetime import timedelta

from chiaro.application.auth_use_cases import _validate_password
from chiaro.application.ports import (
    EmailSender,
    PasswordHasher,
    PasswordResetRepository,
    UserRepository,
)
from chiaro.domain.entities import utc_now
from chiaro.domain.errors import ValidationError

LINK_MINUTES = 30

_MESSAGES = {
    "pt-BR": (
        "Chiaro: criar uma senha nova",
        "Para criar uma senha nova, abra o link abaixo. Ele vale {minutes} minutos "
        "e funciona uma vez só.\n\n{link}\n\n"
        "Se não foi você quem pediu, ignore este e-mail: sua senha continua a mesma.",
    ),
    "en-US": (
        "Chiaro: set a new password",
        "To set a new password, open the link below. It lasts {minutes} minutes "
        "and works only once.\n\n{link}\n\n"
        "If you did not ask for this, ignore this e-mail: your password stays the same.",
    ),
    "it-IT": (
        "Chiaro: crea una nuova password",
        "Per creare una nuova password, apri il link qui sotto. Vale {minutes} minuti "
        "e funziona una volta sola.\n\n{link}\n\n"
        "Se non l'hai richiesto tu, ignora questa e-mail: la password resta la stessa.",
    ),
}


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class RequestPasswordReset:
    def __init__(
        self,
        users: UserRepository,
        resets: PasswordResetRepository,
        email: EmailSender,
        *,
        app_url: str,
    ) -> None:
        self._users = users
        self._resets = resets
        self._email = email
        self._app_url = app_url.rstrip("/")

    def execute(self, *, email: str, language: str) -> None:
        """Says nothing back: the answer must not reveal who has an account."""
        user = self._users.get_by_email(email.strip().lower())
        if user is None:
            return
        token = secrets.token_urlsafe(32)
        self._resets.add(
            user_id=user.id,
            token_hash=_digest(token),
            expires_at=utc_now() + timedelta(minutes=LINK_MINUTES),
        )
        subject, body = _MESSAGES[language]
        # After "#" the token is never sent to a server, so it stays out of access logs.
        link = f"{self._app_url}/#reset={token}"
        self._email.send(
            to=user.email, subject=subject, text=body.format(minutes=LINK_MINUTES, link=link)
        )


class ResetPassword:
    def __init__(self, resets: PasswordResetRepository, hasher: PasswordHasher) -> None:
        self._resets = resets
        self._hasher = hasher

    def execute(self, *, token: str, password: str) -> str:
        """Returns the account's e-mail."""
        # Checked first, so a refused password does not use up the link.
        _validate_password(password)
        email = self._resets.redeem(
            token_hash=_digest(token), password_hash=self._hasher.hash(password)
        )
        if email is None:
            raise ValidationError("This link is no longer valid.", code="reset_link_invalid")
        return email
