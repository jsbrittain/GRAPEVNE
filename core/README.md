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
- v2 scene build: copy modules, generate `config.yaml` and `Snakefile`
- fixtures for the v2 repository and scene

Git, lockfiles, the Snakemake CLI adapter and the v1 converter are next-phase.

The generated flat fixture workflow is manually verified with
`snakemake --lint` (Snakemake 8.30.0); warnings are expected for the fixture's
minimal rules.
