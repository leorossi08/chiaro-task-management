from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response, status

from chiaro.application.two_factor import ManageTwoFactor
from chiaro.domain.errors import NotFoundError
from chiaro.http.dependencies import (
    get_current_user_id,
    get_password_hasher,
    get_session_id,
    get_totp_service,
    get_two_factor_repository,
    get_user_repository,
)
from chiaro.http.routes.auth import TRUSTED_COOKIE, limited_code
from chiaro.http.schemas import (
    CodeRequest,
    PasswordAndCodeRequest,
    PasswordRequest,
    RecoveryCodesResponse,
    TrustedBrowserResponse,
    TwoFactorResponse,
    TwoFactorSetupResponse,
)
from chiaro.infrastructure.repositories import SqlAlchemyUserRepository
from chiaro.infrastructure.security import Argon2PasswordHasher
from chiaro.infrastructure.totp import TotpService
from chiaro.infrastructure.two_factor_repository import SqlAlchemyTwoFactorRepository

router = APIRouter(prefix="/auth/mfa", tags=["two-step verification"])


def _manager(
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    factors: Annotated[SqlAlchemyTwoFactorRepository, Depends(get_two_factor_repository)],
    codes: Annotated[TotpService, Depends(get_totp_service)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
) -> ManageTwoFactor:
    return ManageTwoFactor(users, factors, codes, hasher)


UserId = Annotated[UUID, Depends(get_current_user_id)]
Manager = Annotated[ManageTwoFactor, Depends(_manager)]
Factors = Annotated[SqlAlchemyTwoFactorRepository, Depends(get_two_factor_repository)]


@router.get("", response_model=TwoFactorResponse)
def read(
    user_id: UserId, factors: Factors, codes: Annotated[TotpService, Depends(get_totp_service)]
) -> TwoFactorResponse:
    factor = factors.get(user_id)
    return TwoFactorResponse(
        available=codes.available,
        enabled_at=None if factor is None else factor.enabled_at,
        recovery_codes_left=len(factors.list_recovery(user_id)),
        trusted_browsers=[
            TrustedBrowserResponse.from_domain(b) for b in factors.list_trusted(user_id)
        ],
    )


@router.post("/setup", response_model=TwoFactorSetupResponse)
def start(
    body: PasswordRequest, request: Request, user_id: UserId, manager: Manager
) -> TwoFactorSetupResponse:
    with limited_code(request, user_id):
        setup = manager.start(user_id=user_id, password=body.password)
    return TwoFactorSetupResponse(secret=setup.secret, uri=setup.uri)


@router.post("/enable", response_model=RecoveryCodesResponse)
def enable(
    body: CodeRequest,
    request: Request,
    user_id: UserId,
    session_id: Annotated[UUID, Depends(get_session_id)],
    manager: Manager,
) -> RecoveryCodesResponse:
    """The only time the recovery codes are shown. Ends every other session and phone."""
    with limited_code(request, user_id):
        codes = manager.enable(user_id=user_id, code=body.code, session_id=session_id)
    return RecoveryCodesResponse(recovery_codes=codes)


@router.post("/disable", status_code=status.HTTP_204_NO_CONTENT)
def disable(
    body: PasswordAndCodeRequest,
    request: Request,
    response: Response,
    user_id: UserId,
    manager: Manager,
) -> None:
    with limited_code(request, user_id):
        manager.disable(user_id=user_id, password=body.password, code=body.code)
    response.delete_cookie(key=TRUSTED_COOKIE, path="/")


@router.post("/recovery-codes", response_model=RecoveryCodesResponse)
def renew_recovery_codes(
    body: PasswordAndCodeRequest, request: Request, user_id: UserId, manager: Manager
) -> RecoveryCodesResponse:
    with limited_code(request, user_id):
        codes = manager.renew_recovery(user_id=user_id, password=body.password, code=body.code)
    return RecoveryCodesResponse(recovery_codes=codes)


@router.delete("/trusted-browsers/{browser_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_trusted_browser(browser_id: UUID, user_id: UserId, factors: Factors) -> None:
    if not factors.remove_trusted(user_id, browser_id):
        raise NotFoundError("Browser not found.")
