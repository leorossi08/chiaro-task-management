from __future__ import annotations

from fastapi import Depends, FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import Engine
from sqlalchemy.exc import DataError

from chiaro.domain.errors import (
    AppOutdatedError,
    ConflictError,
    DomainError,
    ForbiddenError,
    MfaRequiredError,
    NotFoundError,
    TooManyAttemptsError,
    UnauthorizedError,
    ValidationError,
)
from chiaro.http.dependencies import check_app_version
from chiaro.http.middleware import RequestContextMiddleware
from chiaro.http.routes import (
    activity,
    auth,
    devices,
    health,
    maintenance,
    notes,
    projects,
    sync,
    tasks,
    two_factor,
)
from chiaro.infrastructure.config import Settings, get_settings
from chiaro.infrastructure.db import create_db_engine, create_session_factory
from chiaro.infrastructure.email import BrevoEmailSender
from chiaro.infrastructure.logging import configure_logging, request_id_ctx
from chiaro.infrastructure.rate_limit import RateLimiter
from chiaro.infrastructure.security import Argon2PasswordHasher, JwtTokenService
from chiaro.infrastructure.totp import TotpService

_STATUS_BY_ERROR: dict[type[DomainError], int] = {
    ValidationError: status.HTTP_422_UNPROCESSABLE_ENTITY,
    UnauthorizedError: status.HTTP_401_UNAUTHORIZED,
    NotFoundError: status.HTTP_404_NOT_FOUND,
    ConflictError: status.HTTP_409_CONFLICT,
    ForbiddenError: status.HTTP_403_FORBIDDEN,
    MfaRequiredError: status.HTTP_401_UNAUTHORIZED,
    TooManyAttemptsError: status.HTTP_429_TOO_MANY_REQUESTS,
    AppOutdatedError: status.HTTP_426_UPGRADE_REQUIRED,
}


def create_app(
    *,
    settings: Settings | None = None,
    engine: Engine | None = None,
) -> FastAPI:
    resolved_settings = settings or get_settings()
    configure_logging(resolved_settings.log_level)

    resolved_engine = engine or create_db_engine(resolved_settings.database_url)
    session_factory = create_session_factory(resolved_engine)

    expose_docs = not resolved_settings.vercel
    app = FastAPI(
        title="Chiaro API",
        version="0.1.0",
        dependencies=[Depends(check_app_version)],
        docs_url="/docs" if expose_docs else None,
        redoc_url="/redoc" if expose_docs else None,
        openapi_url="/openapi.json" if expose_docs else None,
    )
    app.state.settings = resolved_settings
    app.state.engine = resolved_engine
    app.state.session_factory = session_factory
    app.state.password_hasher = Argon2PasswordHasher()
    app.state.token_service = JwtTokenService(
        secret=resolved_settings.jwt_secret,
        expires_minutes=resolved_settings.jwt_expires_minutes,
    )

    app.state.totp_service = TotpService(resolved_settings.mfa_encryption_key)

    app.state.email_sender = BrevoEmailSender(
        api_key=resolved_settings.brevo_key,
        sender=resolved_settings.email_from,
        log_unsent=not resolved_settings.vercel,
    )

    # 5 wrong passwords per account and IP, 20 per IP, 10 sign-ups per IP.
    app.state.login_account_limiter = RateLimiter(
        session_factory, name="login-account", limit=5, window_seconds=15 * 60
    )
    # A ceiling per account that changing IP does not escape. Whoever has many IPs can lock the
    # owner out for up to 15 minutes, never for good: open sessions and password recovery stay.
    app.state.login_email_limiter = RateLimiter(
        session_factory, name="login-email", limit=50, window_seconds=15 * 60
    )
    app.state.login_ip_limiter = RateLimiter(
        session_factory, name="login-ip", limit=20, window_seconds=15 * 60
    )
    # By account and not by IP: whoever gets this far already has the password.
    app.state.mfa_limiter = RateLimiter(
        session_factory, name="mfa", limit=5, window_seconds=15 * 60
    )
    app.state.register_limiter = RateLimiter(
        session_factory, name="register", limit=10, window_seconds=60 * 60
    )
    # Sign-up e-mails to one address. Apart from the password ones, so that asking for sign-ups
    # on someone's address does not keep them from recovering their password.
    # Opening sign-up links, per IP: each one that passes costs a password hash.
    app.state.signup_confirm_limiter = RateLimiter(
        session_factory, name="signup-confirm", limit=20, window_seconds=15 * 60
    )
    app.state.signup_email_limiter = RateLimiter(
        session_factory, name="signup-email", limit=3, window_seconds=60 * 60
    )

    # Each request for a link may send an e-mail: 3 per address, 10 per IP.
    app.state.forgot_account_limiter = RateLimiter(
        session_factory, name="forgot-account", limit=3, window_seconds=60 * 60
    )
    app.state.forgot_ip_limiter = RateLimiter(
        session_factory, name="forgot-ip", limit=10, window_seconds=60 * 60
    )
    app.state.reset_limiter = RateLimiter(
        session_factory, name="reset", limit=10, window_seconds=15 * 60
    )
    # Limits bursts against device renewal and full-account data exports.
    app.state.device_renew_limiter = RateLimiter(
        session_factory, name="device-renew", limit=20, window_seconds=15 * 60
    )
    app.state.export_limiter = RateLimiter(
        session_factory, name="export", limit=5, window_seconds=60 * 60
    )

    # The last one added runs first. CORS goes outside, so that the 500 made by the request
    # context below also reaches a site on another origin.
    app.add_middleware(RequestContextMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "If-None-Match",
            "X-App-Version",
            "X-Request-ID",
        ],
        expose_headers=["X-Request-ID", "ETag"],
    )

    @app.exception_handler(DomainError)
    async def handle_domain_error(_request: Request, exc: Exception) -> JSONResponse:
        if not isinstance(exc, DomainError):
            raise exc
        status_code = _STATUS_BY_ERROR.get(type(exc), status.HTTP_400_BAD_REQUEST)
        return JSONResponse(
            status_code=status_code,
            content={
                "error": exc.code,
                "detail": exc.message,
                "request_id": request_id_ctx.get(),
                **({"challenge": exc.challenge} if isinstance(exc, MfaRequiredError) else {}),
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_request_validation_error(_request: Request, exc: Exception) -> JSONResponse:
        if not isinstance(exc, RequestValidationError):
            raise exc
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "error": "validation_error",
                # Only these keys: "input" would send back what was typed, passwords included.
                "detail": [
                    {"type": error["type"], "loc": error["loc"], "msg": error["msg"]}
                    for error in exc.errors()
                ],
                "request_id": request_id_ctx.get(),
            },
        )

    @app.exception_handler(DataError)
    async def handle_data_error(_request: Request, _exc: Exception) -> JSONResponse:
        # Text that PostgreSQL cannot store, such as the NUL character.
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "error": "validation_error",
                "detail": "Some value cannot be stored.",
                "request_id": request_id_ctx.get(),
            },
        )

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(two_factor.router)
    app.include_router(devices.router)
    app.include_router(sync.router)
    app.include_router(projects.router)
    app.include_router(tasks.router)
    app.include_router(notes.router)
    app.include_router(activity.router)
    app.include_router(maintenance.router)
    return app
