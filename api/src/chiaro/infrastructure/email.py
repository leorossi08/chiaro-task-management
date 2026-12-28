from __future__ import annotations

import http.client
import json
import logging
import urllib.error
import urllib.request

logger = logging.getLogger("chiaro.email")

_BREVO_URL = "https://api.brevo.com/v3/smtp/email"


class BrevoEmailSender:
    """Never raises: a failure the caller could see would reveal that the account exists."""

    def __init__(self, *, api_key: str | None, sender: str) -> None:
        self._api_key = api_key
        self._sender = sender

    def send(self, *, to: str, subject: str, text: str) -> None:
        if not self._api_key:
            logger.error("BREVO_KEY is not set: e-mail not sent")
            return
        payload = {
            "sender": {"name": "Chiaro", "email": self._sender},
            "to": [{"email": to}],
            "subject": subject,
            "textContent": text,
        }
        request = urllib.request.Request(
            _BREVO_URL,
            data=json.dumps(payload).encode(),
            headers={"api-key": self._api_key, "content-type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=8):
                pass
        except (OSError, ValueError, http.client.HTTPException) as exc:
            # Status or type only: the answer may quote the address or the link.
            reason = exc.code if isinstance(exc, urllib.error.HTTPError) else type(exc).__name__
            logger.error("e-mail not sent", extra={"extra_fields": {"reason": reason}})
