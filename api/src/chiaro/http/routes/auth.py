from __future__ import annotations

from collections.abc import Generator
from contextlib import contextmanager
from time import monotonic, sleep
from typing import Annotated, Literal, cast
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response, status

from chiaro.application.auth_use_cases import (
    DeleteAccount,
    GetProfile,
    LoginUser,
    LogoutUser,
    PurgeInactiveAccounts,
    RegisterUser,
    UpdateProfile,
)
from chiaro.application.password_reset import RequestPasswordReset, ResetPassword
from chiaro.domain.entities import utc_now
from chiaro.http.dependencies import (
    get_activity_repository,
    get_app_settings,
    get_current_user_id,
    get_device_repository,
    get_email_sender,
    get_note_repository,
    get_password_hasher,
    get_password_reset_repository,
    get_project_repository,
    get_session_repository,
    get_task_repository,
    get_token_service,
    get_user_repository,
)
from chiaro.http.schemas import (
    DeleteAccountRequest,
    DeviceResponse,
    ExportedProfile,
    ExportResponse,
    FocusSessionResponse,
    ForgotPasswordRequest,
    LoginRequest,
    NoteResponse,
    ProjectResponse,
    RegisterRequest,
    ResetPasswordRequest,
    SessionResponse,
    TaskCompletionResponse,
    TaskResponse,
    UpdateProfileRequest,
    UserResponse,
)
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

router = APIRouter(prefix="/auth", tags=["auth"])


def client_ip(request: Request, settings: Settings) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if settings.vercel and forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@contextmanager
def limited_login(request: Request, settings: Settings, email: str) -> Generator[None, None, None]:
    """The same limits for the site and the phone app."""
    ip = client_ip(request, settings)
    account = f"{ip}|{email.strip().lower()}"
    # Count before checking the password so parallel requests cannot slip past the limit.
    request.app.state.login_ip_limiter.hit(ip)
    request.app.state.login_account_limiter.hit(account)
    yield
    # Only reached when the password was right.
    request.app.state.login_account_limiter.reset(account)
    request.app.state.login_ip_limiter.forgive(ip)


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
    request: Request,
    response: Response,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    sessions: Annotated[SqlAlchemySessionRepository, Depends(get_session_repository)],
) -> UserResponse:
    request.app.state.register_limiter.hit(client_ip(request, settings))
    # Frees places held by abandoned accounts before checking the cap.
    PurgeInactiveAccounts(users, inactive_days=settings.inactive_account_days).execute()
    use_case = RegisterUser(
        users=users,
        hasher=hasher,
        tokens=tokens,
        sessions=sessions,
        max_users=settings.max_users,
    )
    result = use_case.execute(name=body.name, email=str(body.email), password=body.password)
    _set_session_cookie(response, result.token, settings)
    return UserResponse.from_domain(result.user)


@router.post("/login", response_model=UserResponse)
def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    sessions: Annotated[SqlAlchemySessionRepository, Depends(get_session_repository)],
) -> UserResponse:
    use_case = LoginUser(users=users, hasher=hasher, tokens=tokens, sessions=sessions)
    with limited_login(request, settings, str(body.email)):
        result = use_case.execute(email=str(body.email), password=body.password)
    _set_session_cookie(response, result.token, settings)
    return UserResponse.from_domain(result.user)


@router.post("/password/forgot", status_code=status.HTTP_202_ACCEPTED)
def forgot_password(
    body: ForgotPasswordRequest,
    request: Request,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    resets: Annotated[SqlAlchemyPasswordResetRepository, Depends(get_password_reset_repository)],
    email: Annotated[BrevoEmailSender, Depends(get_email_sender)],
) -> None:
    started = monotonic()
    # Counted before looking the account up, so the limit is the same for any address.
    request.app.state.forgot_ip_limiter.hit(client_ip(request, settings))
    request.app.state.forgot_account_limiter.hit(str(body.email).strip().lower())
    use_case = RequestPasswordReset(users, resets, email, app_url=settings.app_url)
    use_case.execute(email=str(body.email), language=body.language)
    # Sending is slow; without this the response time would reveal who has an account.
    sleep(max(0.0, settings.password_reset_min_seconds - (monotonic() - started)))


@router.post("/password/reset", status_code=status.HTTP_204_NO_CONTENT)
def reset_password(
    body: ResetPasswordRequest,
    request: Request,
    settings: Annotated[Settings, Depends(get_app_settings)],
    resets: Annotated[SqlAlchemyPasswordResetRepository, Depends(get_password_reset_repository)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
) -> None:
    ip = client_ip(request, settings)
    request.app.state.reset_limiter.hit(ip)
    email = ResetPassword(resets, hasher).execute(token=body.token, password=body.password)
    # Whoever was locked out for guessing the old password can sign in right away.
    request.app.state.login_account_limiter.reset(f"{ip}|{email}")


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    response: Response,
    settings: Annotated[Settings, Depends(get_app_settings)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    sessions: Annotated[SqlAlchemySessionRepository, Depends(get_session_repository)],
) -> None:
    token = request.cookies.get(settings.cookie_name)
    if token:
        LogoutUser(tokens=tokens, sessions=sessions).execute(token=token)
    response.delete_cookie(key=settings.cookie_name, path="/")


@router.get("/me", response_model=UserResponse)
def me(
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
) -> UserResponse:
    user = GetProfile(users=users).execute(user_id=user_id)
    users.mark_seen(user_id, utc_now())
    return UserResponse.from_domain(user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    body: UpdateProfileRequest,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
) -> UserResponse:
    user = UpdateProfile(users=users).execute(
        user_id=user_id, name=body.name, reminders=body.reminders
    )
    return UserResponse.from_domain(user)


@router.get("/me/export", response_model=ExportResponse)
def export_me(
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    tasks: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
    projects: Annotated[SqlAlchemyProjectRepository, Depends(get_project_repository)],
    notes: Annotated[SqlAlchemyNoteRepository, Depends(get_note_repository)],
    activity: Annotated[SqlAlchemyActivityRepository, Depends(get_activity_repository)],
    sessions: Annotated[SqlAlchemySessionRepository, Depends(get_session_repository)],
    devices: Annotated[SqlAlchemyDeviceSessionRepository, Depends(get_device_repository)],
) -> ExportResponse:
    user = GetProfile(users=users).execute(user_id=user_id)
    return ExportResponse(
        profile=ExportedProfile.from_domain(user),
        sessions=[SessionResponse.from_domain(s) for s in sessions.list_active(user_id)],
        devices=[DeviceResponse.from_domain(d) for d in devices.list_active(user_id)],
        projects=[ProjectResponse.from_domain(p) for p in projects.list_projects(owner_id=user_id)],
        tasks=[TaskResponse.from_domain(task) for task in tasks.list_all(owner_id=user_id)],
        notes=[NoteResponse.from_domain(note) for note in notes.list_all(owner_id=user_id)],
        focus_sessions=[
            FocusSessionResponse.from_domain(s) for s in activity.list_focus(owner_id=user_id)
        ],
        task_completions=[
            TaskCompletionResponse.from_domain(c)
            for c in activity.list_completions(owner_id=user_id)
        ],
    )


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_me(
    body: DeleteAccountRequest,
    request: Request,
    response: Response,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
) -> None:
    key = f"delete|{user_id}"
    request.app.state.login_account_limiter.hit(key)
    DeleteAccount(users=users, hasher=hasher).execute(user_id=user_id, password=body.password)
    request.app.state.login_account_limiter.reset(key)
    response.delete_cookie(key=settings.cookie_name, path="/")
