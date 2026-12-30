from __future__ import annotations


class DomainError(Exception):
    """Base error for domain rule violations."""

    code: str = "domain_error"

    def __init__(self, message: str, *, code: str | None = None) -> None:
        super().__init__(message)
        self.message = message
        if code is not None:
            self.code = code


class ValidationError(DomainError):
    code = "validation_error"


class ConflictError(DomainError):
    code = "conflict"


class UnauthorizedError(DomainError):
    code = "unauthorized"


class NotFoundError(DomainError):
    code = "not_found"


class TooManyAttemptsError(DomainError):
    """Raised when a client exceeds the allowed number of attempts."""


class AppOutdatedError(DomainError):
    """Raised when the phone app is too old to talk to this API."""


class ForbiddenError(DomainError):
    """Raised when an action is not allowed right now."""


class MfaRequiredError(UnauthorizedError):
    """The password was right and a code is still missing. The challenge only sends that code."""

    code = "mfa_required"

    def __init__(self, challenge: str) -> None:
        super().__init__("Enter the code from your authenticator app.")
        self.challenge = challenge
