# grapevne-core

Headless core for the GRAPEVNE reset. The core owns the v2 schema, module
model, repository discovery and validation. Build/run adapters are added in
later phases.

```bash
uv sync
uv run gvne version
uv run gvne validate tests/fixtures/repo-v2
uv run gvne modules list tests/fixtures/repo-v2 --json
uv run pytest
```

Current skeleton scope:

- v2 JSON Schemas (`../schema/`)
- `module.yaml`, `grapevne.repo.yaml` and scene validation
- local repository discovery
- CLI: `version`, `validate`, `modules list`, `modules get`

`build`, `run`, `lock` and `migrate` are reserved for the next phase and
currently return a clear unsupported-feature error.

Schemas are loaded from `../schema/` in a source checkout. Packaging of the
schema files is a follow-up item in RFC-0003.
