from __future__ import annotations

from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from chiaro.infrastructure.database_url import normalize_database_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    jwt_secret: str
    # One day at most: signing in again limits how long a stolen session is useful.
    jwt_expires_minutes: int = Field(default=60 * 24, gt=0, le=60 * 24)
    # A phone that stays this long without renewing has to sign in again.
    device_key_days: int = Field(default=90, gt=0)
    # App versions below this one are told to update.
    min_app_version: str = "0.0.0"
    # Encrypts the secrets of authenticator apps (`openssl rand -hex 32`). Without it nobody can
    # turn two-step verification on. Losing it leaves only recovery codes for who already has.
    mfa_encryption_key: str | None = None
    cookie_name: str = "chiaro_session"
    cookie_secure: bool = True
    cookie_samesite: str = "lax"
    cors_origins: str = "http://localhost:5173"
    log_level: str = "INFO"

    # Limits that keep the demo inside free hosting tiers.
    max_users: int = 50
    max_projects_per_user: int = 10
    max_tasks_per_user: int = 100
    max_notes_per_user: int = 50
    inactive_account_days: int = 90
    # Protects the scheduled clean-up endpoint. Vercel sends it in the Authorization header.
    cron_secret: str | None = None

    # Password recovery. Without the key no e-mail leaves; the rest of the app works.
    brevo_key: str | None = None
    email_from: str = "chiaro-tasks@protonmail.com"
    # Where the links in e-mails point. Never taken from the request headers.
    app_url: str = "https://chiaro-task-management.vercel.app"
    # Asking for a link always takes at least this long, with or without an account. More than
    # the e-mail provider's timeout, so a slow send does not reveal the account. Sending after the
    # answer was left out: Vercel's docs do not say a Python function keeps running after it.
    password_reset_min_seconds: float = 9.0

    # Only true behind a proxy that overwrites X-Forwarded-For. Vercel sets VERCEL=1.
    vercel: bool = False

    @field_validator("database_url")
    @classmethod
    def _use_psycopg(cls, value: str) -> str:
        return normalize_database_url(value)

    @field_validator("jwt_secret")
    @classmethod
    def _reject_weak_secret(cls, value: str) -> str:
        if len(value) < 32 or value.startswith("dev-only"):
            raise ValueError("JWT_SECRET must be a private random value with 32+ characters.")
        return value

    @field_validator("mfa_encryption_key")
    @classmethod
    def _require_a_whole_key(cls, value: str | None) -> str | None:
        if not value:
            return None
        if len(value) != 64 or any(ch not in "0123456789abcdefABCDEF" for ch in value):
            raise ValueError("MFA_ENCRYPTION_KEY must have 64 hexadecimal characters.")
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
