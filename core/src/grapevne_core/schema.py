"""JSON Schema loading and validation."""

from __future__ import annotations

import json
import os
from functools import cache
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator
from jsonschema.exceptions import ValidationError as JsonSchemaValidationError

from .errors import SchemaValidationError

SCHEMA_VERSION = 2

SCHEMA_FILES = {
    "module": "module.schema.json",
    "scene": "scene.schema.json",
    "repo": "repo.schema.json",
    "lock": "lock.schema.json",
}


def schema_dir() -> Path:
    """Return the directory containing the v2 schemas.

    In a source checkout this is ``<repo>/schema``. The environment variable
    ``GRAPEVNE_SCHEMA_DIR`` overrides it for tests or packaged layouts.
    """

    override = os.environ.get("GRAPEVNE_SCHEMA_DIR")
    if override:
        path = Path(override).expanduser().resolve()
        if not path.is_dir():
            raise SchemaValidationError(f"Schema directory not found: {path}")
        return path

    # core/src/grapevne_core/schema.py -> repo root
    path = Path(__file__).resolve().parents[3] / "schema"
    if not path.is_dir():
        raise SchemaValidationError(
            "Schema directory not found. Set GRAPEVNE_SCHEMA_DIR to override."
        )
    return path


@cache
def load_schema(name: str) -> dict[str, Any]:
    """Load a schema by logical name (module, scene, repo, lock)."""

    try:
        filename = SCHEMA_FILES[name]
    except KeyError as exc:
        raise SchemaValidationError(f"Unknown schema: {name}") from exc

    path = schema_dir() / filename
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise SchemaValidationError(f"Schema file not found: {path}") from exc
    except json.JSONDecodeError as exc:
        raise SchemaValidationError(f"Invalid schema JSON: {path}: {exc}") from exc


def _format_error(error: JsonSchemaValidationError) -> str:
    location = "$"
    for part in error.absolute_path:
        location += f"[{part}]" if isinstance(part, int) else f".{part}"
    return f"{location}: {error.message}"


def validate_document(
    document: Any,
    schema_name: str,
    *,
    source: str | Path | None = None,
) -> None:
    """Validate a document, raising a consolidated SchemaValidationError."""

    validator = Draft202012Validator(load_schema(schema_name))
    errors = sorted(
        validator.iter_errors(document), key=lambda e: list(e.absolute_path)
    )
    if errors:
        prefix = f"{source}: " if source else ""
        raise SchemaValidationError(
            f"{prefix}{len(errors)} schema validation error(s)",
            errors=[_format_error(error) for error in errors],
        )
