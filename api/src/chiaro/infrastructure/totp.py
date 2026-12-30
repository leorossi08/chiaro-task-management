from __future__ import annotations

import os
from datetime import datetime
from uuid import UUID

import pyotp
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

_ISSUER = "Chiaro"
_NONCE = 12


class TotpService:
    """Codes from authenticator apps. Secrets are encrypted with a key kept out of the database."""

    def __init__(self, key: str | None) -> None:
        self._cipher = AESGCM(bytes.fromhex(key)) if key else None

    @property
    def available(self) -> bool:
        return self._cipher is not None

    def new_secret(self) -> str:
        return pyotp.random_base32()

    def uri(self, secret: str, account: str) -> str:
        """What the QR code says. The defaults are used because some apps ignore the rest."""
        return pyotp.TOTP(secret).provisioning_uri(name=account, issuer_name=_ISSUER)

    def encrypt(self, secret: str, user_id: UUID) -> bytes:
        assert self._cipher is not None
        nonce = os.urandom(_NONCE)
        # Bound to the account: a secret copied to another row does not open.
        return nonce + self._cipher.encrypt(nonce, secret.encode(), user_id.bytes)

    def match(self, encrypted: bytes, user_id: UUID, code: str, now: datetime) -> int | None:
        """The 30-second step the code belongs to, or None. One step of clock error is fine."""
        assert self._cipher is not None
        secret = self._cipher.decrypt(encrypted[:_NONCE], encrypted[_NONCE:], user_id.bytes)
        try:
            return pyotp.TOTP(secret.decode()).verify_and_get_timecode(
                code, for_time=now, valid_window=1
            )
        except pyotp.OTPVerificationError:
            return None
