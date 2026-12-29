from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Request, status

from chiaro.application.auth_use_cases import ConnectDevice, DeviceAuthResult, RenewDevice
from chiaro.domain.errors import UnauthorizedError
from chiaro.http.dependencies import (
    get_app_settings,
    get_bearer_token,
    get_device_repository,
    get_password_hasher,
    get_token_service,
    get_user_repository,
)
from chiaro.http.routes.auth import limited_login
from chiaro.http.schemas import (
    DeviceSessionResponse,
    LoginRequest,
    RenewDeviceRequest,
    UserResponse,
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
) -> DeviceSessionResponse:
    use_case = ConnectDevice(users=users, hasher=hasher, tokens=tokens, devices=devices)
    with limited_login(request, settings, str(body.email)):
        result = use_case.execute(email=str(body.email), password=body.password)
    return _response(result)


@router.post("/renew", response_model=DeviceSessionResponse)
def renew_device(
    body: RenewDeviceRequest,
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    devices: Annotated[SqlAlchemyDeviceSessionRepository, Depends(get_device_repository)],
) -> DeviceSessionResponse:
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
