from __future__ import annotations

from collections.abc import Generator
from typing import Annotated
from uuid import UUID

from fastapi import Depends, Request
from sqlalchemy.orm import Session, sessionmaker

from chiaro.domain.errors import UnauthorizedError
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.email import BrevoEmailSender
from chiaro.infrastructure.repositories import (
    SqlAlchemyActivityRepository,
    SqlAlchemyPasswordResetRepository,
    SqlAlchemyProjectRepository,
    SqlAlchemySessionRepository,
    SqlAlchemyTaskRepository,
    SqlAlchemyUserRepository,
)
from chiaro.infrastructure.security import Argon2PasswordHasher, JwtTokenService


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


def get_current_user_id(
    request: Request,
    settings: Annotated[Settings, Depends(get_app_settings)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    sessions: Annotated[SqlAlchemySessionRepository, Depends(get_session_repository)],
) -> UUID:
    cookie_token = request.cookies.get(settings.cookie_name)
    if not cookie_token:
        raise UnauthorizedError("Authentication required.", code="auth_required")
    # Signing out ends the session, and deleting the account ends all of them on every device.
    user_id = sessions.find_user(tokens.read_session_id(cookie_token))
    if user_id is None:
        raise UnauthorizedError("Session expired or invalid.", code="session_invalid")
    return user_id
