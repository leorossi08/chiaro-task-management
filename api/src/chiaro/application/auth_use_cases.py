from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID

from chiaro.application.ports import PasswordHasher, TokenService, UserRepository
from chiaro.domain.entities import User, normalize_email
from chiaro.domain.errors import ConflictError, NotFoundError, UnauthorizedError, ValidationError


def _validate_password(password: str) -> None:
    if len(password) < 8 or len(password) > 128:
        raise ValidationError("A senha deve ter entre 8 e 128 caracteres.")


@dataclass(frozen=True)
class AuthResult:
    user: User
    token: str


class RegisterUser:
    def __init__(
        self,
        users: UserRepository,
        hasher: PasswordHasher,
        tokens: TokenService,
    ) -> None:
        self._users = users
        self._hasher = hasher
        self._tokens = tokens

    def execute(self, *, name: str, email: str, password: str) -> AuthResult:
        normalized_email = normalize_email(email)
        _validate_password(password)
        if self._users.get_by_email(normalized_email) is not None:
            raise ConflictError("Já existe uma conta cadastrada com este e-mail.")
        user = User.create(
            name=name,
            email=normalized_email,
            password_hash=self._hasher.hash(password),
        )
        saved = self._users.add(user)
        return AuthResult(user=saved, token=self._tokens.create_token(saved.id))


class LoginUser:
    def __init__(
        self,
        users: UserRepository,
        hasher: PasswordHasher,
        tokens: TokenService,
    ) -> None:
        self._users = users
        self._hasher = hasher
        self._tokens = tokens

    def execute(self, *, email: str, password: str) -> AuthResult:
        normalized_email = email.strip().lower()
        user = self._users.get_by_email(normalized_email)
        if user is None or not self._hasher.verify(password, user.password_hash):
            raise UnauthorizedError("E-mail ou senha inválidos.")
        return AuthResult(user=user, token=self._tokens.create_token(user.id))


class GetProfile:
    def __init__(self, users: UserRepository) -> None:
        self._users = users

    def execute(self, *, user_id: UUID) -> User:
        user = self._users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("Usuário não encontrado.")
        return user


class UpdateProfile:
    def __init__(self, users: UserRepository) -> None:
        self._users = users

    def execute(self, *, user_id: UUID, name: str) -> User:
        user = self._users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("Usuário não encontrado.")
        user.rename(name)
        return self._users.save(user)
