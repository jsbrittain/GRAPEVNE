#!/usr/bin/env bash

set -euo pipefail
cd "$(dirname "$0")"

uv sync
uv run ruff check src tests
uv run ruff format --check src tests
uv run pytest
