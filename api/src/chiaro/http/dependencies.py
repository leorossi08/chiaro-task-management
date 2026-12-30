from __future__ import annotations

from collections.abc import Generator
from typing import Annotated
from uuid import UUID

from fastapi import Depends, Request
from sqlalchemy.orm import Session, sessionmaker

from chiaro.application.two_factor import SecondStep
from chiaro.domain.errors import AppOutdatedError, UnauthorizedError
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.email import BrevoEmailSender
from chiaro.infrastructure.repositories import (
    SqlAlchemyActivityRepository,
    SqlAlchemyDeviceSessionRepository,
    SqlAlchemyNoteRepository,
    SqlAlchemyPasswordResetRepository,
    SqlAlchemyProjectRepository,
    SqlAlchemySessionRepository,
    SqlAlchemyTaskRepository,
    SqlAlchemyUserRepository,
)
from chiaro.infrastructure.security import Argon2PasswordHasher, JwtTokenService
from chiaro.infrastructure.totp import TotpService
from chiaro.infrastructure.two_factor_repository import SqlAlchemyTwoFactorRepository


def get_app_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_db_session(request: Request) -> Generator[Session, None, None]:
    session_factory: sessionmaker[Session] = request.app.state.session_factory
    with session_factory() as session:
        yield session


def get_user_repository(
    session: Annotated[Session, Depends(get_db_session)],
) -> SqlAlchemyUserRepository:
    return SqlAlchemyUserRepository(session)


def get_task_repository(
    session: Annotated[Session, Depends(get_db_session)],
) -> SqlAlchemyTaskRepository:
    return SqlAlchemyTaskRepository(session)


def get_project_repository(
    session: Annotated[Session, Depends(get_db_session)],
) -> SqlAlchemyProjectRepository:
    return SqlAlchemyProjectRepository(session)


def get_activity_repository(
    session: Annotated[Session, Depends(get_db_session)],
) -> SqlAlchemyActivityRepository:
    return SqlAlchemyActivityRepository(session)


def get_note_repository(
    session: Annotated[Session, Depends(get_db_session)],
) -> SqlAlchemyNoteRepository:
    return SqlAlchemyNoteRepository(session)


def get_password_reset_repository(
    session: Annotated[Session, Depends(get_db_session)],
) -> SqlAlchemyPasswordResetRepository:
    return SqlAlchemyPasswordResetRepository(session)


def get_email_sender(request: Request) -> BrevoEmailSender:
    sender: BrevoEmailSender = request.app.state.email_sender
    return sender


def get_password_hasher(request: Request) -> Argon2PasswordHasher:
    hasher: Argon2PasswordHasher = request.app.state.password_hasher
    return hasher


def get_token_service(request: Request) -> JwtTokenService:
    tokens: JwtTokenService = request.app.state.token_service
    return tokens


def get_session_repository(
    session: Annotated[Session, Depends(get_db_session)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> SqlAlchemySessionRepository:
    return SqlAlchemySessionRepository(session, minutes=settings.jwt_expires_minutes)


def get_device_repository(
    session: Annotated[Session, Depends(get_db_session)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> SqlAlchemyDeviceSessionRepository:
    return SqlAlchemyDeviceSessionRepository(
        session,
        access_minutes=settings.jwt_expires_minutes,
        key_days=settings.device_key_days,
    )


def get_two_factor_repository(
    session: Annotated[Session, Depends(get_db_session)],
) -> SqlAlchemyTwoFactorRepository:
    return SqlAlchemyTwoFactorRepository(session)


def get_totp_service(request: Request) -> TotpService:
    service: TotpService = request.app.state.totp_service
    return service


def get_second_step(
    factors: Annotated[SqlAlchemyTwoFactorRepository, Depends(get_two_factor_repository)],
    codes: Annotated[TotpService, Depends(get_totp_service)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
) -> SecondStep:
    return SecondStep(factors, codes, hasher)


def get_bearer_token(request: Request) -> str | None:
    """The phone app sends its access in this header; the site uses a cookie."""
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    return token.strip() or None if scheme.lower() == "bearer" else None


def _version(raw: str) -> tuple[int, ...]:
    parts = raw.split(".")
    return tuple(int(p) for p in parts) if all(p.isdecimal() for p in parts) else (0,)


def check_app_version(
    request: Request, settings: Annotated[Settings, Depends(get_app_settings)]
) -> None:
    """Phones do not update together with the server. The site does not send this header."""
    sent = request.headers.get("x-app-version")
    if sent is not None and _version(sent) < _version(settings.min_app_version):
        raise AppOutdatedError("Update the app to continue.", code="app_outdated")


def get_session_id(
    request: Request,
    settings: Annotated[Settings, Depends(get_app_settings)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
) -> UUID:
    """Only what the token says: get_current_user_id tells if the session is still open."""
    token = get_bearer_token(request) or request.cookies.get(settings.cookie_name)
    if not token:
        raise UnauthorizedError("Authentication required.", code="auth_required")
    return tokens.read_session_id(token)


def get_current_user_id(
    request: Request,
    session_id: Annotated[UUID, Depends(get_session_id)],
    sessions: Annotated[SqlAlchemySessionRepository, Depends(get_session_repository)],
    devices: Annotated[SqlAlchemyDeviceSessionRepository, Depends(get_device_repository)],
) -> UUID:
    # Signing out ends the session, and deleting the account ends all of them on every device.
    user_id = sessions.find_user(session_id)
    if user_id is None:
        raise UnauthorizedError("Session expired or invalid.", code="session_invalid")
    if get_bearer_token(request):
        devices.confirm(session_id)
    return user_id
