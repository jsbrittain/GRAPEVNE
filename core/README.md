# grapevne-core (TypeScript)

Node/TypeScript application core for the GRAPEVNE reset. This package owns the
v2 schema, module/scene/repository models and validation. It replaces the
temporary Python reference; Python remains only as the Snakemake/conda execution
runtime.

```bash
yarn install
yarn typecheck
yarn test
```

Current skeleton scope:

- v2 JSON Schema loading/validation (`../schema/`)
- `module.yaml`, `grapevne.repo.yaml` and scene validation
- local repository discovery
- fixtures for the v2 repository and scene

Build/serialisation, Git, lockfiles, the Snakemake CLI adapter and the v1
converter are next-phase.
