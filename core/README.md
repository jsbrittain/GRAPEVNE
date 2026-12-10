# grapevne-core (temporary Python reference)

Headless v2 reference implementation for the GRAPEVNE reset. This package owns
the v2 schema loading, module model, repository discovery and validation. It is
**not the target shipped core**: ADR-0007/RFC-0004 move the application core to
TypeScript/Node, with Python limited to the Snakemake execution runtime. This
package exists to validate the contract and provide parity fixtures for the
TypeScript port; it will be removed from the shipped app after parity.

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
