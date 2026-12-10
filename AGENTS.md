# AGENTS.md — Working in the GRAPEVNE repository

> Review baseline: commit `c5ba14b` (`v0.3.1-160-gc5ba14b`, 2026-01-15).
> Review date: 2026-12-10.
> This file is the entry point for maintainers and coding agents. Read it before
> changing code. Detailed records live in:
>
> - [`ARCHITECTURE.md`](ARCHITECTURE.md) — how the system is put together.
> - [`TECH_DEBT.md`](TECH_DEBT.md) — known bugs, risks and quality issues (IDs `TD-xxx`).
> - [`REFRESH_PLAN.md`](REFRESH_PLAN.md) — staged plan for modernising the repository.
> - [`MIGRATION_PATH.md`](MIGRATION_PATH.md) — broader architectural changes and compatibility-aware migration path.
> - [`rfc/`](rfc/README.md) — contract v2, module repository v2 and core/CLI RFCs.
> - [`adr/`](adr/README.md) — accepted architecture decision records.

## 1. What this repository is

GRAPEVNE (**Gr**aphical **A**nalytical **P**ipelin**e** De*v*elopme*n*t
*E*nvironment) is a desktop application for composing, validating and running
[Snakemake](https://snakemake.github.io/) workflows from reusable **modules**.
Users drag modules onto a canvas, connect output/input namespaces, and export a
runnable workflow (or a new composite module) as a zip archive.

The repository currently contains the legacy application and the new headless
core. It is **not** managed by a root workspace.

| Path | Language | Role |
| --- | --- | --- |
| `nodemapper/` | TypeScript / React 19 / Redux Toolkit / React Flow | The renderer UI (builder canvas, settings, module editor, terminal). |
| `electron-app/` | TypeScript / Electron 37 | Desktop shell, IPC handlers, GitHub/local module discovery, new-module generator, Python sidecar launcher. |
| `builder/` | Python 3.12+ | Legacy converter from the UI's module graph into a Snakemake workflow and packaged modules. |
| `runner/` | Python 3.12+ | Legacy Snakemake invocation/DAG/lint/run wrapper and Git operations. |
| `core/` | TypeScript / Node | Node-first v2 core: schema/model/repository validation, build, lockfile, Git, Snakemake CLI adapter and `gvne` CLI. |
| `schema/` | JSON Schema | v2 contract sources for modules, scenes, repositories and lockfiles. |
| `runtime/` | Python helper | Tiny generated-workflow boundary helper; no runtime package installs. |
| `examples/v2-repo/` | YAML / Snakemake | In-repo v2 reference modules and scenes for development/tests. |
| `docs/` | Markdown / Sphinx | User and developer documentation, published on Read the Docs. |

Runtime dependencies that are **not** in this repository:

- [`grapevne`](https://pypi.org/project/grapevne/) (pinned to `0.2.5` in
  `uv.lock`) supplies the shared `Module`, `Port`, `Snakefile` definitions and
  the helper library injected into generated workflows.
  **Status (2026-12-10): treated as dormant/unmaintained for planning.** Do not
  assume upstream fixes or releases. Recent work is expected to refresh it;
  keep any local adaptation behind a small adapter so a refreshed package can
  be adopted later. See `MIGRATION_PATH.md` for the vendoring/replacement
  options. (`grapevne` lowercase is the PyPI helper; **GRAPEVNE** uppercase is
  this application.)
- `snakemake` (currently `8.30.0` in the lock file) is the execution engine and
  is also used through private/internal APIs. The reset targets **Snakemake v9**
  through an execution adapter; **v8 is the temporary fallback** and **v7 is
  unsupported**. v9 becomes the default only after the parity gate passes.
- `conda`/`mamba` (Miniforge) is bundled into releases and is required for
  `--use-conda` workflow runs.
- GitHub's raw-content and REST APIs, plus the default v2 module repository
  [`jsbrittain/grapevne-modules`](https://github.com/jsbrittain/grapevne-modules).
  The legacy `kraemer-lab/vneyard` repository remains a v1 fallback.

### Upstream and backlog status (2026-12-10)

- Upstream: `kraemer-lab/GRAPEVNE`; origin: `jsbrittain/GRAPEVNE` (fork).
- Both `main` branches are at `c5ba14b` (2026-01-15). Upstream `main` has not
  moved since then; recent repository activity is dominated by bot PRs (the
  pre-commit PR was last updated 2026-11-23).
- **Development and testing happen on `origin`.** `upstream` is read-only and
  frozen until the complete reset is accepted; do not open or merge upstream
  PRs during the refresh.
- Upstream has **22 open issues and 15 open PRs**, mostly unlabelled and
  unreviewed. The V1 Launch EPIC (`#291`) is still open with unchecked P0 items
  (#16, #103, #164, #308).
- Origin has two open issues (#6, #13) and one stale, conflicting PR (#19).
- The release tag is still `v0.3.1` while package metadata says `0.4.2`.
- See `TECH_DEBT.md` §“Upstream backlog alignment” for the item-by-item map,
  and `MIGRATION_PATH.md` for the architectural response.

### Product and compatibility context

As of this review the maintainer reports **no active user base** for the
platform. Compatibility is therefore a product choice rather than a technical
constraint: breaking changes are allowed if they are documented and accompanied
by a one-way importer for existing modules/scenes. There is no need to maintain
two live formats or two execution paths indefinitely.

**Chosen direction (2026-12-10):** a **Node-first core reset** — the
application core (schema/build/validate/repo/Git) moves to TypeScript/Node, with
the Electron/React app as one client. **Python is limited to the Snakemake/conda
execution runtime** and is invoked via the CLI; PyInstaller and the Python
application sidecar are removed (ADR-0007). **Schema/scene v2 is the only
supported format**; v1 is import-only. **Module repositories may be redesigned**
for v2; the old layout is not a permanent contract.

The `grapevne` PyPI dependency is dormant in parallel. Recent work is expected
to refresh it, but the repository must not depend on that. The recommended hedge
is a headless, schema-first core with `grapevne` behind an optional adapter; see
`MIGRATION_PATH.md` §3–§5.

## 2. Repository map

```
.
├── build.sh                  # full build (delegates to electron-app/build.sh)
├── run.sh                    # launch packaged app via electron-app/run.sh
├── builder/                  # Python package + pytest suite
│   └── builder/builder.py    # core workflow model/serializer (~1,040 lines)
├── runner/                   # legacy Python package + pytest suite
│   └── runner/
│       ├── snakemake_runner/snakefile.py  # Snakemake wrapper (~671 lines)
│       ├── github/github.py               # GitPython wrapper (~466 lines)
│       └── TokenizeFile.py                # Snakefile tokenizer
├── core/                     # TypeScript/Node v2 core + tests
│   └── src/                  # schema/model/repositories/build/git/execute/cli
├── runtime/                  # generated-workflow helper (gvne_helper.py)
├── examples/v2-repo/         # tracked v2 reference modules/scenes
├── schema/                   # v2 JSON Schema sources
├── adr/                      # accepted architecture decisions
├── rfc/                      # accepted design proposals
├── electron-app/
│   ├── src/main.ts           # Electron main process / IPC registration
│   ├── src/handles.ts        # IPC handler implementations
│   ├── src/web.ts            # repo/module discovery (GitHub + local FS)
│   ├── src/newmodule.ts      # module wizard generator
│   ├── src/pyrunner*.ts      # sidecar process launcher
│   ├── src/pyrunner/         # PyInstaller entry point + Python backend dispatch
│   └── forge.config.ts       # electron-forge packaging/publishing
├── nodemapper/
│   └── src/
│       ├── gui/              # screens, builder, settings, module editor
│       ├── redux/            # store, actions, reducers, middleware
│       ├── NodeMap/scene/    # graph engine (expand, connect, serialise)
│       └── api.ts, types.ts  # GENERATED COPIES from electron-app
├── docs/                     # Sphinx sources
└── .github/workflows/        # reusable CI + nightly/publish pipelines
```

## 3. Runtime architecture in one page

```text
┌──────────────────────────── Renderer (nodemapper, React) ───────────────────────────┐
│ Redux store + middleware          window.builderAPI / runnerAPI / settingsAPI ...    │
└──────────────────────────────────────────┬──────────────────────────────────────────┘
                                           │ contextBridge (preload.ts)
                                           ▼
┌──────────────────────────── Electron main (electron-app) ───────────────────────────┐
│ main.ts  ──► handles.ts ──► web.ts (GitHub/local repos)                             │
│                        └──► newmodule.ts (module wizard)                            │
│                        └──► pyrunner.ts ──► PyInstaller binary (pyrunner)            │
│                        └──► node-pty terminal (shared shell)                         │
└──────────────────────────────────────────┬──────────────────────────────────────────┘
                                           │ one process per JSON query (stdout JSON)
                                           ▼
┌──────────────────────────── Python sidecar (PyInstaller) ───────────────────────────┐
│ electron-app/src/pyrunner/pyrunner.py  ──► builder.* / runner.*                      │
│                                            ├── builder.py: model → Snakefile/config   │
│                                            └── runner: snakemake wrapper + GitPython  │
└──────────────────────────────────────────┬──────────────────────────────────────────┘
                                           ▼
                              Snakemake (v9 target; v8 fallback) + conda/mamba + shell
```

**Dual path during the reset.** Local and remote v2 repositories use the
TypeScript `core/` for discovery, build, remote fetch/cache and scene handling;
v2 build-and-run uses the Snakemake CLI adapter. Legacy v1 remote repositories
still use the Python sidecar/builder/runner until removal.

**Query protocol.** The renderer invokes an IPC channel. Most handlers call
`ProcessQuery`, which spawns the `pyrunner` executable with a single JSON
argument and reads a JSON response from stdout:

```jsonc
// request
{ "query": "builder/build-as-workflow", "data": { "format": "Snakefile", "content": [...] } }
// response
{ "query": "builder/build-as-workflow", "body": { ... }, "returncode": 0 }
```

The protocol is **not formalised or validated**: `returncode` is optional,
`body` is sometimes JSON-encoded again (e.g. `display/folderinfo`,
`runner/loadworkflow`), and error shapes vary. Treat the existing behaviour as
the contract until `TD-021` is addressed.

**Two Snakemake launch modes.**

- `builtin` (default): imports `snakemake.cli.main` in-process in the sidecar.
- `system`: spawns `snakemake` through the user's shell (`Popen(..., shell=True)`)
  or a platform terminal (Terminal.app / `cmd.exe` / `x-terminal-emulator`).

**Workflow export.** `builder.Model` serialises a flat list of modules and
connectors into `config/config.yaml` plus `workflow/Snakefile`, optionally
packages module sources into `workflow/modules/...`, and (in the sidecar) zips
the result to a temporary file for the renderer to download.

## 4. Build, run and test

### Prerequisites

- Node.js 22 and Yarn 4.3.1 (managed by `corepack`; version pinned in
  `.yarnrc.yml` / `.yarn/releases`).
- Python 3.13 and [`uv`](https://github.com/astral-sh/uv) for the sidecar.
  Package metadata says `>=3.12`; CI and the installation guide use 3.13, while
  Read the Docs builds documentation with 3.11.
- `conda`/`mamba` (Miniforge) for `--use-conda` runs and post-build tests.
- macOS M-series builds additionally need `pkg-config pixman cairo glib pango`
  for `canvas`/`node-pty` native builds.

### Commands

```bash
# Full application build → electron-app/out/
./build.sh

# Launch the packaged build
./run.sh

# Development with hot reload (two terminals)
cd nodemapper   && yarn start     # webpack dev server on :5001
cd electron-app && yarn start     # Electron connects to :5001

# Local v2 development repository (appended to the repository list on startup)
export GRAPEVNE_DEV_REPO="$PWD/examples/v2-repo"
cd electron-app && yarn start

# Python components (from each component directory)
cd builder && ./run_tests.sh      # uv sync, install, ruff, pytest
cd runner  && ./run_tests.sh      # same; installs ../builder editable

# TypeScript components (from each component directory)
cd core         && ./run_tests.sh   # yarn install, typecheck, node:test
cd nodemapper   && yarn lint && yarn test && yarn build
cd electron-app && yarn lint && yarn test && yarn build   # see caveat below

# End-to-end (packaged app + webdriver; heavy)
cd electron-app && ./run_postbuild_tests.sh
```

### Verified baseline (2026-12-10)

| Check | Result |
| --- | --- |
| `builder`: `pytest` | 34 passed |
| `builder`: `ruff check builder` | passed |
| `runner`: `pytest` | 33 passed, 1 skipped |
| `runner`: `ruff check runner` | passed |
| `core`: `yarn typecheck` | passed |
| `core`: `yarn test` | 22 passed |
| `nodemapper`: `yarn lint` | 0 errors, 41 warnings |
| `nodemapper`: `yarn test` | 4 passed (3 suites) |
| `nodemapper`: `yarn build` | webpack compiled successfully |
| `nodemapper`: `tsc --noEmit` | **fails** on `node_modules` typings (no `skipLibCheck`) |
| `nodemapper`: `yarn madge` | **no-op**: “Processed 0 files” |
| `electron-app`: `yarn test` | 12 passed |
| `electron-app`: `yarn build` | passed |
| `electron-app`: `yarn lint` | **no-op**: every file is ignored by the config |
| `electron-app`: post-build E2E | not run in this review (needs packaged app + chromedriver) |

Do not treat a green `electron-app` lint as meaningful until `TD-011` is fixed.

### Test-layout gotchas

- Python tests assume the **component directory is the CWD** (they use relative
  paths such as `builder/tests/...`, which resolves to
  `builder/builder/tests/...`). Run them via `run_tests.sh` or from the component
  root.
- `builder/builder/tests/test_local.py` is entirely commented out.
- `electron-app/postbuild_tests` are Selenium end-to-end tests against a
  packaged app; they are ordered and stateful, run with `--runInBand`, and are
  not part of normal unit-test runs.
- `electron-app` Jest emits `TS151002` warnings because `tsconfig.json` uses
  Node16 module resolution without `isolatedModules`.

## 5. Where to change what

| Change | Start here |
| --- | --- |
| v2 contract/schema | `schema/` |
| TypeScript core model/validation | `core/src/` |
| Legacy workflow graph → Snakefile/config | `builder/builder/builder.py` (`Model`, `Module`) |
| Ports/namespaces/link resolution | `builder/builder/builder.py`, external `grapevne.defs` |
| Remote module download/packaging | `builder/builder/builder.py` (`PackageModule_*`) |
| Snakemake invocation / DAG / lint / tokenize | `runner/runner/snakemake_runner/snakefile.py` |
| Git pull/push/stage/commit UI | `runner/runner/github/github.py` + `settings` handlers |
| IPC channel list and process launching | `electron-app/src/main.ts`, `pyrunner.ts`, `handles.ts` |
| Module discovery / manifests / GitHub API | `electron-app/src/web.ts` |
| New module wizard / conda search | `electron-app/src/newmodule.ts` |
| Builder canvas, node info, settings UI | `nodemapper/src/gui/` |
| Graph expansion/serialisation logic | `nodemapper/src/NodeMap/scene/NodeMapEngine.tsx` |
| Middleware side effects / build orchestration | `nodemapper/src/redux/middleware/` |

### Generated / duplicated files

`electron-app/build_deps.sh` copies `src/api.ts` and `src/types.ts` into
`nodemapper/src/` on every build. **Edit the `electron-app` versions**, not the
`nodemapper` copies. The copies are currently tracked in git and are byte-for-byte
identical (`TD-019`).

## 6. Conventions

- **Python**: Ruff is the source of truth (default rules, `ruff format` via
  pre-commit). Code currently uses C#-style `PascalCase`/`camelCase` method
  names (`AddModule`, `WrangleName`); follow the local file style rather than
  renaming wholesale. Do not add new import-time side effects (see below).
- **TypeScript/React**: Prettier (100 cols, single quotes, trailing commas,
  organize imports). Functional React components + hooks. Redux actions are
  `domain/verb` strings; middleware performs side effects.
- **Commits/PRs**: Conventional-ish commit subjects are used; feature branches
  are merged via PR into `main`. Keep version bumps in a dedicated PR.
- **Compatibility**: no active user base means breaking changes are acceptable,
  but they must be recorded in `MIGRATION_PATH.md`/`TECH_DEBT.md` and come with a
  one-way legacy importer where file formats change. **v2 is the only supported
  write format.** Do not add new indefinite dual-format or dual-runtime paths.
- **Python boundary**: do not add new application logic to `builder` or `runner`.
  The application core is TypeScript/Node; Python is limited to the
  Snakemake/conda execution runtime and is invoked via the CLI. Do not add new
  PyInstaller/pyrunner code.
- **Docs**: MyST Markdown under `docs/`, Sphinx book theme. Update user docs
  when UI behaviour changes.
- **Pre-commit** (`.pre-commit-config.yaml`): whitespace/EOF/YAML checks, Ruff,
  Ruff format, reorder-python-imports. It does **not** cover TypeScript.
- **No root workspace**: run installs and tests inside each component directory.
  If you add automation, prefer a root script that delegates rather than a new
  package manager workspace without a migration plan.

## 7. Known traps (read before editing)

1. **Import-time side effects in Python.** `builder/builder/builder.py`,
   `runner/.../snakefile.py` and `pyrunner.py` configure global logging at
   import, and `quoted_yaml.py` registers a global YAML representer. Importing
   these modules changes process-wide behaviour. Do not add more of this; move
   it behind explicit initialisation.
2. **Snakemake private API is monkey-patched.**
   `runner/runner/snakemake_runner/snakefile.py` replaces
   `snakemake.deployment.conda.Conda._check_version` at import time to skip a
   conda version check. The reset targets v9 and keeps v8 as a fallback; any
   Snakemake upgrade can break this silently. Keep version-specific code inside
   the execution adapter and require parity tests before changing the default.
3. **Workflow builds can delete data.** `Model.SaveWorkflow(clean_build=True)`
   calls `shutil.rmtree(build_path)`. The UI can pass a user-chosen module
   directory as `build_path`. See `TD-001`; do not weaken existing guards
   without adding a safer replacement.
4. **Alert templates are emitted as Python source.** Subject/body/recipients and
   SMTP credentials are interpolated into the generated Snakefile with bare
   f-strings. Quotes/newlines break the file; credentials can leak into shared
   zips. See `TD-002`/`TD-003`.
5. **Generated workflows may install `grapevne` from the network.** The injected
   `grapevne_helper.py` bootstraps `pip` and runs `pip install --upgrade
   grapevne` when the package is missing. Treat this as both a reproducibility
   and supply-chain risk; see `TD-070`. Do not rely on the dormant package being
   available or unchanged.
6. **The sidecar is being removed.** Currently every `ProcessQuery` starts a
   fresh PyInstaller binary; startup latency is significant and stdout is the
   only response channel. ADR-0007 replaces this with a TypeScript core and
   `snakemake` CLI execution. Do not extend the sidecar or stdout protocol.
7. **The UI is a web bundle inside Electron.** `index.html` is built by webpack
   and copied into the Electron app by an electron-forge hook. If you change
   `nodemapper` output paths, update `forge.config.ts`.
8. **Platform-sensitive code is everywhere** (PowerShell, Git Bash, AppleScript,
   `x-terminal-emulator`, path separators, `osascript`). Test macOS, Linux and
   Windows changes explicitly; post-build tests are the real gate.
9. **Manifest vs GitHub API.** `web.ts` prefers a `manifest.json` in the module
   repo and falls back to the GitHub contents API (rate-limited). Module
   metadata may be fetched from `main` even when the workflow is pinned to a
   commit (`TD-015`/`TD-016`).
10. **`docs/` contains tracked `.DS_Store` files** and both yarn projects track
    `.yarn/install-state.gz`. Do not add more generated files.
11. **No `arm64`/Windows CI coverage for Python unit tests**; only post-build
    workflows exercise Windows/macOS end-to-end.
12. **The module-repository layout is being redesigned.** Do not add new
    features that hard-code `workflows/<org>/<type>/<module>` or assume
    `config/config.yaml`; the v2 manifest/`module.yaml` layout is specified in
    `MIGRATION_PATH.md` §3.6.

## 8. Safe change protocol

1. Reproduce the issue and identify the owning component from §5.
2. Add a failing regression test where feasible (Python pytest, or JS unit test;
   E2E only for cross-process behaviour).
3. Make the smallest change consistent with surrounding style.
4. Run the component checks in §4. For builder/runner, run both suites if you
   touched shared model code.
5. Update `TECH_DEBT.md` (status/ID) and user docs if behaviour changed.
6. Do not commit `dist/`, `out/`, `node_modules/`, `.venv/`, coverage output or
   `.yarn/install-state.gz`.

### Git and branch policy (2026-12-10)

- **`upstream` (`kraemer-lab/GRAPEVNE`) is read-only/frozen.** Do not push or
  open/merge upstream PRs until the complete reset is accepted.
- **`origin` (`jsbrittain/GRAPEVNE`) is the development and testing fork.**
  Feature branches live there and merge into `origin/main`; nothing touches
  `upstream`.
- Use `origin/main` as the single integration branch. Do not use a long-lived
  `next` branch unless the team explicitly agrees; feature branches merge to
  `origin/main`.
- Before the first reset merge, tag `c5ba14b` as `legacy-pre-reset` (or similar)
  and keep the old release artifacts/tags recoverable.
- Upstream bot PRs are not merged during the reset. Cherry-pick a security fix
  only if the reset needs it.
- At cutover: freeze origin, sync `upstream/main`, resolve on a clean cutover
  branch, run the full multi-OS suite, then open the upstream PR(s) from the
  accepted origin state. Do not replay the whole fork history.
- Release/publish tags during the reset are cut from `origin`, not upstream.

## 9. Release process (current)

1. Bump versions **consistently** in:
   - `electron-app/package.json`
   - `nodemapper/package.json`
   - `builder/pyproject.toml`
   - `runner/pyproject.toml`
   - `electron-app/pyproject.toml` (currently lags at 0.4.1)
2. Merge a PR such as “Make version 0.5.0” into `main`. `0.5.0` is the reset
   pre-release; do not use `1.0.0` until the reset has been validated.
3. Tag the exact commit and push tags:
   ```bash
   git tag v0.5.0
   git push --tags
   ```
4. The `Publish` workflow (`v*` tags) builds Ubuntu/Windows/macOS, runs
   post-build tests, signs/notarises macOS and creates a **draft** GitHub
   release. Publish it manually after smoke-testing the artifacts.

During the reset, cut release/publish tags from `origin`; do not create upstream
releases. The upstream release/cutover happens only after the full reset is
accepted and merged upstream.

The latest tag is `v0.3.1`; package metadata already says `0.4.2`, so the
repository is 160 commits past the last release with no matching tag (`TD-024`).
Upstream `main` is also static as of this review; if the fork must carry fixes,
record the divergence in the release notes and keep patches small enough to
upstream later.

## 10. Useful facts

- Default module repository: `jsbrittain/grapevne-modules` (set in
  `nodemapper/src/redux/reducers/settings.ts`). It uses the v2 repository layout;
  `kraemer-lab/vneyard` is the legacy v1 fallback.
- Default Snakemake args: `--cores 1 --use-conda` (same file).
- Remote v2 modules are cached under `~/.cache/grapevne/repos` (override with
  `GRAPEVNE_CACHE_DIR`); branch/tag refs resolve to a commit before download.
  Set `GRAPEVNE_GITHUB_TOKEN` for higher GitHub API limits.
- User settings are persisted with `electron-store` under the key `config`
  (`electron-app/src/handles.ts`).
- Logs are written to `~/.GRAPEVNE.log` (builder) and `~/GRAPEVNE.log`
  (runner/pyrunner). The path inconsistency itself is minor debt.
- Release artifacts are produced by electron-forge makers (zip, Squirrel, deb,
  rpm, dmg).
- User docs: <https://grapevne.readthedocs.io>.

## 11. First steps for a new maintainer

1. Read `ARCHITECTURE.md` §4–§8 (data flow and contracts).
2. Run the Python test suites and the nodemapper checks from §4.
3. Build the app (`./build.sh`) and run the quickstart workflow from the user
   docs against the packaged build.
4. Work from `origin`, not upstream; read §8 “Git and branch policy” before
   opening a PR.
5. Pick up `REFRESH_PLAN.md` Stage 0 tasks before attempting feature work.
6. Read `MIGRATION_PATH.md` before proposing any change to the config schema,
   IPC protocol, execution backend or module versioning.
7. When in doubt, prefer adding a regression test and a `TECH_DEBT.md` entry
   over a speculative refactor.
