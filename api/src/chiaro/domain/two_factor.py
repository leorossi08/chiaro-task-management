from __future__ import annotations

import secrets
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

RECOVERY_CODES = 10
# After this many wrong codes in a row, only a recovery code opens the account.
MAX_FAILURES = 100

_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
_RECOVERY_LENGTH = 16  # 80 random bits.


@dataclass(frozen=True)
class TwoFactor:
    user_id: UUID
    secret: bytes
    """Encrypted. The key is not in the database."""
    created_at: datetime
    enabled_at: datetime | None
    failures: int


@dataclass(frozen=True)
class TrustedBrowser:
    id: UUID
    name: str
    created_at: datetime
    expires_at: datetime


def new_recovery_code() -> str:
    code = "".join(secrets.choice(_ALPHABET) for _ in range(_RECOVERY_LENGTH))
    return "-".join(code[i : i + 4] for i in range(0, _RECOVERY_LENGTH, 4))


def clean_code(typed: str) -> str:
    """People type spaces and dashes, and copy codes in lower case."""
    return "".join(ch for ch in typed if ch.isalnum()).upper()


def is_app_code(code: str) -> bool:
    return len(code) == 6 and code.isascii() and code.isdigit()


def is_recovery_code(code: str) -> bool:
    return len(code) == _RECOVERY_LENGTH


# In this order: Edge and Opera also say Chrome, and Chrome also says Safari.
_BROWSERS = (
    ("Edg", "Edge"),
    ("OPR/", "Opera"),
    ("Firefox", "Firefox"),
    ("FxiOS", "Firefox"),
    ("CriOS", "Chrome"),
    ("Chrome", "Chrome"),
    ("Safari", "Safari"),
)
_SYSTEMS = (
    ("Android", "Android"),
    ("iPhone", "iPhone"),
    ("iPad", "iPad"),
    ("Windows", "Windows"),
    ("Mac OS X", "Mac"),
    ("CrOS", "ChromeOS"),
    ("Linux", "Linux"),
)


def browser_name(user_agent: str) -> str:
    """Only enough to tell one browser from another in the list."""
    browser = next((name for mark, name in _BROWSERS if mark in user_agent), "")
    system = next((name for mark, name in _SYSTEMS if mark in user_agent), "")
    return " · ".join(part for part in (browser, system) if part)
