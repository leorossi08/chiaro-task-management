from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Request, status

from chiaro.application.auth_use_cases import ConnectDevice, DeviceAuthResult, RenewDevice
from chiaro.application.two_factor import SecondStep
from chiaro.domain.errors import UnauthorizedError
from chiaro.http.dependencies import (
    get_app_settings,
    get_bearer_token,
    get_device_repository,
    get_password_hasher,
    get_second_step,
    get_token_service,
    get_user_repository,
)
from chiaro.http.routes.auth import client_ip, limited_code, limited_login
from chiaro.http.schemas import (
    DeviceSessionResponse,
    LoginRequest,
    RenewDeviceRequest,
    UserResponse,
    VerifyDeviceRequest,
)
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.repositories import (
    SqlAlchemyDeviceSessionRepository,
    SqlAlchemyUserRepository,
)
from chiaro.infrastructure.security import Argon2PasswordHasher, JwtTokenService

router = APIRouter(prefix="/auth/device-sessions", tags=["devices"])


def _response(result: DeviceAuthResult) -> DeviceSessionResponse:
    return DeviceSessionResponse(
        user=UserResponse.from_domain(result.user), access_token=result.token, key=result.key
    )


@router.post("", response_model=DeviceSessionResponse, status_code=status.HTTP_201_CREATED)
def connect_device(
    body: LoginRequest,
    request: Request,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    devices: Annotated[SqlAlchemyDeviceSessionRepository, Depends(get_device_repository)],
    second_step: Annotated[SecondStep, Depends(get_second_step)],
) -> DeviceSessionResponse:
    """With two-step verification on, answers 401 `mfa_required` and a challenge."""
    use_case = ConnectDevice(users, hasher, tokens, devices, second_step)
    with limited_login(request, settings, str(body.email)):
        result = use_case.execute(email=str(body.email), password=body.password)
    return _response(result)


@router.post("/verify", response_model=DeviceSessionResponse, status_code=status.HTTP_201_CREATED)
def verify_device(
    body: VerifyDeviceRequest,
    request: Request,
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    devices: Annotated[SqlAlchemyDeviceSessionRepository, Depends(get_device_repository)],
    second_step: Annotated[SecondStep, Depends(get_second_step)],
) -> DeviceSessionResponse:
    use_case = ConnectDevice(users, hasher, tokens, devices, second_step)
    with limited_code(request, second_step.owner_of(body.challenge)):
        result = use_case.verify(challenge=body.challenge, code=body.code)
    return _response(result)


@router.post("/renew", response_model=DeviceSessionResponse)
def renew_device(
    body: RenewDeviceRequest,
    request: Request,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    devices: Annotated[SqlAlchemyDeviceSessionRepository, Depends(get_device_repository)],
) -> DeviceSessionResponse:
    request.app.state.device_renew_limiter.hit(client_ip(request, settings))
    return _response(RenewDevice(users=users, tokens=tokens, devices=devices).execute(key=body.key))


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def disconnect_device(
    request: Request,
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    devices: Annotated[SqlAlchemyDeviceSessionRepository, Depends(get_device_repository)],
) -> None:
    token = get_bearer_token(request)
    if token is None:
        raise UnauthorizedError("Authentication required.", code="auth_required")
    devices.disconnect(tokens.read_session_id(token))
