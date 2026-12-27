from __future__ import annotations

import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Request
from sqlalchemy import delete

from chiaro.application.auth_use_cases import PurgeInactiveAccounts
from chiaro.domain.entities import utc_now
from chiaro.domain.errors import UnauthorizedError
from chiaro.http.dependencies import get_app_settings, get_user_repository
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.models import AuthAttemptModel
from chiaro.infrastructure.repositories import SqlAlchemyUserRepository

router = APIRouter(prefix="/maintenance", tags=["maintenance"])


@router.get("/purge")
def purge(
    request: Request,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
) -> dict[str, int]:
    """Daily clean-up: inactive accounts and old sign-in attempts."""
    expected = f"Bearer {settings.cron_secret}"
    given = request.headers.get("authorization", "")
    if not settings.cron_secret or not secrets.compare_digest(given.encode(), expected.encode()):
        raise UnauthorizedError("Authentication required.", code="auth_required")

    with request.app.state.session_factory.begin() as session:
        session.execute(
            delete(AuthAttemptModel).where(
                AuthAttemptModel.created_at < utc_now() - timedelta(hours=1)
            )
        )
    removed = PurgeInactiveAccounts(users, inactive_days=settings.inactive_account_days).execute()
    return {"removed_accounts": removed}
