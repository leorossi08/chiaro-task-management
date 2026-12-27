from __future__ import annotations

from typing import Annotated, Literal, cast
from uuid import UUID

from fastapi import APIRouter, Depends, Response, status

from chiaro.application.auth_use_cases import GetProfile, LoginUser, RegisterUser, UpdateProfile
from chiaro.http.dependencies import (
    get_app_settings,
    get_current_user_id,
    get_password_hasher,
    get_token_service,
    get_user_repository,
)
from chiaro.http.schemas import LoginRequest, RegisterRequest, UpdateProfileRequest, UserResponse
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.repositories import SqlAlchemyUserRepository
from chiaro.infrastructure.security import Argon2PasswordHasher, JwtTokenService

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_session_cookie(response: Response, token: str, settings: Settings) -> None:
    samesite = cast(Literal["lax", "strict", "none"], settings.cookie_samesite.lower())
    response.set_cookie(
        key=settings.cookie_name,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=samesite,
        max_age=settings.jwt_expires_minutes * 60,
        path="/",
    )


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(
    body: RegisterRequest,
    response: Response,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
) -> UserResponse:
    use_case = RegisterUser(users=users, hasher=hasher, tokens=tokens)
    result = use_case.execute(name=body.name, email=str(body.email), password=body.password)
    _set_session_cookie(response, result.token, settings)
    return UserResponse.from_domain(result.user)


@router.post("/login", response_model=UserResponse)
def login(
    body: LoginRequest,
    response: Response,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
) -> UserResponse:
    use_case = LoginUser(users=users, hasher=hasher, tokens=tokens)
    result = use_case.execute(email=str(body.email), password=body.password)
    _set_session_cookie(response, result.token, settings)
    return UserResponse.from_domain(result.user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> None:
    response.delete_cookie(key=settings.cookie_name, path="/")


@router.get("/me", response_model=UserResponse)
def me(
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
) -> UserResponse:
    user = GetProfile(users=users).execute(user_id=user_id)
    return UserResponse.from_domain(user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    body: UpdateProfileRequest,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
) -> UserResponse:
    user = UpdateProfile(users=users).execute(user_id=user_id, name=body.name)
    return UserResponse.from_domain(user)
