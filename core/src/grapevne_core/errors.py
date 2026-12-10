"""Stable error types for the core and CLI."""

from __future__ import annotations

from typing import Any


class GrapevneError(Exception):
    """Base class for expected core errors."""

    code = "GRAPEVNE_ERROR"
    exit_code = 3

    def __init__(self, message: str, *, detail: Any = None) -> None:
        super().__init__(message)
        self.message = message
        self.detail = detail

    def as_dict(self) -> dict[str, Any]:
        data: dict[str, Any] = {"code": self.code, "message": self.message}
        if self.detail is not None:
            data["detail"] = self.detail
        return data


class SchemaValidationError(GrapevneError):
    code = "SCHEMA_INVALID"
    exit_code = 2

    def __init__(self, message: str, *, errors: list[str] | None = None) -> None:
        super().__init__(message, detail=errors or [])
        self.errors = errors or []


class NotFoundError(GrapevneError):
    code = "MODULE_NOT_FOUND"
    exit_code = 2


class UnsupportedFormatError(GrapevneError):
    code = "UNSUPPORTED_FORMAT"
    exit_code = 2


class UnsupportedFeature(GrapevneError):
    code = "UNSUPPORTED_FEATURE"
    exit_code = 4
