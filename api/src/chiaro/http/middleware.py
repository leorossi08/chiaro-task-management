from __future__ import annotations

import logging
import re
import time
from uuid import uuid4

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from chiaro.infrastructure.logging import request_id_ctx

logger = logging.getLogger("chiaro.http")

# Reject control chars, newlines (log forging), and oversized values in client-supplied IDs.
_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}$")

_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
}


def _safe_request_id(header_value: str | None) -> str:
    if header_value and _REQUEST_ID_RE.fullmatch(header_value):
        return header_value
    return str(uuid4())


class RequestContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        req_id = _safe_request_id(request.headers.get("X-Request-ID"))
        token = request_id_ctx.set(req_id)
        started = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            duration_ms = round((time.perf_counter() - started) * 1000, 2)
            logger.exception(
                "request_failed",
                extra={
                    "extra_fields": {
                        "method": request.method,
                        "path": request.url.path,
                        "duration_ms": duration_ms,
                    }
                },
            )
            # Not raised again: the server would log the message, which can quote personal data.
            return JSONResponse(
                status_code=500,
                content={
                    "error": "internal_error",
                    "detail": "Internal server error.",
                    "request_id": req_id,
                },
                headers={"X-Request-ID": req_id, **_SECURITY_HEADERS},
            )
        finally:
            request_id_ctx.reset(token)

        duration_ms = round((time.perf_counter() - started) * 1000, 2)
        response.headers["X-Request-ID"] = req_id
        for key, value in _SECURITY_HEADERS.items():
            response.headers.setdefault(key, value)
        logger.info(
            "request_completed",
            extra={
                "extra_fields": {
                    "method": request.method,
                    "path": request.url.path,
                    "status_code": response.status_code,
                    "duration_ms": duration_ms,
                    "request_id": req_id,
                }
            },
        )
        return response
