from __future__ import annotations

import asyncio
from collections.abc import Generator
from contextlib import contextmanager, nullcontext
from time import monotonic
from typing import Annotated, Literal, cast
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from chiaro.application.auth_use_cases import (
    DeleteAccount,
    GetProfile,
    LoginUser,
    LogoutUser,
    PurgeInactiveAccounts,
    UpdateProfile,
)
from chiaro.application.password_reset import RequestPasswordReset, ResetPassword
from chiaro.application.signup import ConfirmSignup, RequestSignup
from chiaro.application.two_factor import TRUST_DAYS, SecondStep
from chiaro.domain.entities import utc_now
from chiaro.domain.errors import MfaRequiredError
from chiaro.domain.two_factor import browser_name
from chiaro.http.dependencies import (
    get_activity_repository,
    get_app_settings,
    get_current_user_id,
    get_db_session,
    get_device_repository,
    get_email_sender,
    get_note_repository,
    get_password_hasher,
    get_password_reset_repository,
    get_project_repository,
    get_second_step,
    get_session_repository,
    get_task_repository,
    get_token_service,
    get_two_factor_repository,
    get_user_repository,
)
from chiaro.http.schemas import (
    ConfirmSignupRequest,
    DeleteAccountRequest,
    DeviceResponse,
    ExportedProfile,
    ExportedTrustedBrowser,
    ExportedTwoFactor,
    ExportResponse,
    FocusSessionResponse,
    ForgotPasswordRequest,
    LoginRequest,
    NoteHeadResponse,
    NoteResponse,
    ProjectResponse,
    RegisterRequest,
    ResetPasswordRequest,
    SessionResponse,
    TaskCompletionResponse,
    TaskResponse,
    UpdateProfileRequest,
    UserResponse,
    VerifyLoginRequest,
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
from chiaro.infrastructure.two_factor_repository import SqlAlchemyTwoFactorRepository

router = APIRouter(prefix="/auth", tags=["auth"])

TRUSTED_COOKIE = "chiaro_trusted"


def client_ip(request: Request, settings: Settings) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if settings.vercel and forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@contextmanager
def limited_login(request: Request, settings: Settings, email: str) -> Generator[None, None, None]:
    """The same limits for the site and the phone app."""
    ip = client_ip(request, settings)
    address = email.strip().lower()
    account = f"{ip}|{address}"
    # Count before checking the password so parallel requests cannot slip past the limit.
    request.app.state.login_ip_limiter.hit(ip)
    request.app.state.login_account_limiter.hit(account)
    # Last: what the limits above already stopped does not count against the owner.
    request.app.state.login_email_limiter.hit(address)
    missing_code: MfaRequiredError | None = None
    try:
        yield
    except MfaRequiredError as exc:
        missing_code = exc
    # Only reached when the password was right.
    request.app.state.login_account_limiter.reset(account)
    request.app.state.login_ip_limiter.forgive(ip)
    # Only this attempt: clearing the count would let an attack start again after each sign-in.
    request.app.state.login_email_limiter.forgive(address)
    if missing_code is not None:
        raise missing_code


@contextmanager
def limited_code(request: Request, user_id: UUID) -> Generator[None, None, None]:
    """Counts wrong codes, and wrong passwords typed together with one."""
    request.app.state.mfa_limiter.hit(str(user_id))
    yield
    request.app.state.mfa_limiter.reset(str(user_id))


def _set_cookie(
    response: Response, settings: Settings, *, key: str, value: str, seconds: int
) -> None:
    samesite = cast(Literal["lax", "strict", "none"], settings.cookie_samesite.lower())
    response.set_cookie(
        key=key,
        value=value,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=samesite,
        max_age=seconds,
        path="/",
    )


def _set_session_cookie(response: Response, token: str, settings: Settings) -> None:
    seconds = settings.jwt_expires_minutes * 60
    _set_cookie(response, settings, key=settings.cookie_name, value=token, seconds=seconds)


@router.post("/register", status_code=status.HTTP_202_ACCEPTED)
def register(
    body: RegisterRequest,
    request: Request,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    email: Annotated[BrevoEmailSender, Depends(get_email_sender)],
    session: Annotated[Session, Depends(get_db_session)],
) -> None:
    """Sends a link to the address, or word that it has an account: the answer is the same."""
    request.app.state.register_limiter.hit(client_ip(request, settings))
    # Before looking it up, so the limit says nothing about the address either.
    request.app.state.signup_email_limiter.hit(str(body.email).strip().lower())
    # Frees places held by abandoned accounts before checking the cap.
    PurgeInactiveAccounts(users, inactive_days=settings.inactive_account_days).execute()
    use_case = RequestSignup(users, tokens, app_url=settings.app_url, max_users=settings.max_users)
    message = use_case.execute(email=str(body.email), language=body.language)
    # Sending is slow: it holds no database connection.
    session.rollback()
    email.send(to=message.to, subject=message.subject, text=message.text)


@router.post("/register/confirm", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def confirm_signup(
    body: ConfirmSignupRequest,
    request: Request,
    response: Response,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    sessions: Annotated[SqlAlchemySessionRepository, Depends(get_session_repository)],
) -> UserResponse:
    """The link from the e-mail, with the name and password, makes the account and signs in."""
    request.app.state.signup_confirm_limiter.hit(client_ip(request, settings))
    use_case = ConfirmSignup(users, hasher, tokens, sessions, max_users=settings.max_users)
    result = use_case.execute(token=body.token, name=body.name, password=body.password)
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
    second_step: Annotated[SecondStep, Depends(get_second_step)],
) -> UserResponse:
    """With two-step verification on, answers 401 `mfa_required` and a challenge."""
    use_case = LoginUser(users, hasher, tokens, sessions, second_step)
    with limited_login(request, settings, str(body.email)):
        result = use_case.execute(
            email=str(body.email),
            password=body.password,
            trusted_token=request.cookies.get(TRUSTED_COOKIE),
        )
    _set_session_cookie(response, result.token, settings)
    return UserResponse.from_domain(result.user)


@router.post("/login/verify", response_model=UserResponse)
def verify_login(
    body: VerifyLoginRequest,
    request: Request,
    response: Response,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    hasher: Annotated[Argon2PasswordHasher, Depends(get_password_hasher)],
    tokens: Annotated[JwtTokenService, Depends(get_token_service)],
    sessions: Annotated[SqlAlchemySessionRepository, Depends(get_session_repository)],
    second_step: Annotated[SecondStep, Depends(get_second_step)],
) -> UserResponse:
    use_case = LoginUser(users, hasher, tokens, sessions, second_step)
    with limited_code(request, second_step.owner_of(body.challenge)):
        result = use_case.verify(challenge=body.challenge, code=body.code)
    if body.trust_browser:
        name = browser_name(request.headers.get("user-agent", ""))
        token = second_step.trust_browser(result.user.id, name)
        seconds = TRUST_DAYS * 24 * 60 * 60
        _set_cookie(response, settings, key=TRUSTED_COOKIE, value=token, seconds=seconds)
    _set_session_cookie(response, result.token, settings)
    return UserResponse.from_domain(result.user)


@router.post("/password/forgot", status_code=status.HTTP_202_ACCEPTED)
async def forgot_password(
    body: ForgotPasswordRequest,
    request: Request,
    settings: Annotated[Settings, Depends(get_app_settings)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    resets: Annotated[SqlAlchemyPasswordResetRepository, Depends(get_password_reset_repository)],
    email: Annotated[BrevoEmailSender, Depends(get_email_sender)],
    session: Annotated[Session, Depends(get_db_session)],
) -> None:
    started = monotonic()

    def ask() -> None:
        # Counted before looking the account up, so the limit is the same for any address.
        request.app.state.forgot_ip_limiter.hit(client_ip(request, settings))
        request.app.state.forgot_account_limiter.hit(str(body.email).strip().lower())
        use_case = RequestPasswordReset(users, resets, email, app_url=settings.app_url)
        use_case.execute(email=str(body.email), language=body.language)
        # The wait holds no database connection: without an account the lookup left one open.
        session.rollback()

    # The database and the e-mail block, so they run on a thread; the wait holds none.
    await run_in_threadpool(ask)
    # Sending is slow; without this the response time would reveal who has an account.
    await asyncio.sleep(max(0.0, settings.password_reset_min_seconds - (monotonic() - started)))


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
    request.app.state.login_email_limiter.reset(email)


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
    request: Request,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    tasks: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
    projects: Annotated[SqlAlchemyProjectRepository, Depends(get_project_repository)],
    notes: Annotated[SqlAlchemyNoteRepository, Depends(get_note_repository)],
    activity: Annotated[SqlAlchemyActivityRepository, Depends(get_activity_repository)],
    sessions: Annotated[SqlAlchemySessionRepository, Depends(get_session_repository)],
    devices: Annotated[SqlAlchemyDeviceSessionRepository, Depends(get_device_repository)],
    factors: Annotated[SqlAlchemyTwoFactorRepository, Depends(get_two_factor_repository)],
    notes_as: Annotated[Literal["full", "heads"], Query(alias="notes")] = "full",
) -> ExportResponse:
    """With `notes=heads` the strokes stay out, and each note comes from `GET /notes/{id}`.

    Many full notes pass the largest answer the host sends.
    """
    request.app.state.export_limiter.hit(str(user_id))
    user = GetProfile(users=users).execute(user_id=user_id)
    factor = factors.get(user_id)
    return ExportResponse(
        profile=ExportedProfile.from_domain(user),
        sessions=[SessionResponse.from_domain(s) for s in sessions.list_active(user_id)],
        devices=[DeviceResponse.from_domain(d) for d in devices.list_active(user_id)],
        two_factor=None if factor is None else ExportedTwoFactor.from_domain(factor),
        trusted_browsers=[
            ExportedTrustedBrowser.from_domain(b) for b in factors.list_trusted(user_id)
        ],
        projects=[ProjectResponse.from_domain(p) for p in projects.list_projects(owner_id=user_id)],
        tasks=[TaskResponse.from_domain(task) for task in tasks.list_all(owner_id=user_id)],
        notes=(
            [NoteHeadResponse.from_domain(head) for head in notes.list_heads(owner_id=user_id)]
            if notes_as == "heads"
            else [NoteResponse.from_domain(note) for note in notes.list_all(owner_id=user_id)]
        ),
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
    second_step: Annotated[SecondStep, Depends(get_second_step)],
) -> None:
    key = f"delete|{user_id}"
    request.app.state.login_account_limiter.hit(key)
    # The same count as the sign-in: this is not a way to try more codes.
    with limited_code(request, user_id) if body.code else nullcontext():
        DeleteAccount(users, hasher, second_step).execute(
            user_id=user_id, password=body.password, code=body.code
        )
    request.app.state.login_account_limiter.reset(key)
    response.delete_cookie(key=settings.cookie_name, path="/")
