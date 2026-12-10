# GRAPEVNE Architecture

> Characterises the repository at commit `c5ba14b` (2026-01-15). For build
> commands and maintenance rules see [`AGENTS.md`](AGENTS.md); for known
> defects see [`TECH_DEBT.md`](TECH_DEBT.md); for the modernisation sequence see
> [`REFRESH_PLAN.md`](REFRESH_PLAN.md).

## 1. Purpose and scope

GRAPEVNE is a desktop authoring environment for **hierarchical Snakemake
workflows**. It lets a user:

1. Discover reusable modules from remote GitHub repositories or local folders.
2. Drag modules onto a graph, connect output namespaces to input ports, and
   group modules into sub-workflows.
3. Validate connections and parameter links, and inspect/override module
   configuration.
4. Build the graph into a standalone Snakemake workflow (zip download or write
   into a module repository).
5. Build and run a workflow locally, either via an embedded Snakemake call or
   the user's system shell/terminal.
6. Create new modules from a form (ports, parameters, scripts, resources, conda
   environment, command template).
7. Perform basic Git operations (status, pull/push, stage/unstage, commit,
   clone) on module repositories.

Out of scope: executing workflows on remote compute; user accounts; a hosted
service. Everything runs locally; GitHub is used only for module distribution.

### 1.1 Strategic context (2026-12-10)

- The maintainer reports **no active user base**. Compatibility is a product
  choice; a 1.0-style reset is viable. Existing modules and scenes get a
  best-effort one-way import path, not indefinite dual support.
- **Chosen direction: Node-first core reset.** The application core (schema,
  build, validate, repo, Git) moves to TypeScript/Node; the Electron/React app
  becomes one client. Python is limited to the Snakemake/conda execution runtime
  and invoked via the CLI; PyInstaller/pyrunner is removed (ADR-0007).
- **Schema/scene v2 is the only supported format.** Module repositories may be
  redesigned for v2; the old `workflows/<org>/<type>/<module>` layout is not a
  permanent contract.
- **Snakemake v9 is the target** through an execution adapter; v8 is the
  temporary fallback and v7 is unsupported. v9 is default only after parity.
- The external `grapevne` package is **dormant/unmaintained for planning**.
  Recent work is expected to refresh it, but the architecture must not depend on
  upstream releases. The recommended hedge is to own the schema and keep
  `grapevne` behind an adapter/vendored compatibility layer.
- The Node-first layout keeps the platform open to a **new or adjacent
  direction** (CLI, CI, notebook, other UI shell) without committing to one
  desktop shell.
- **Development and testing run on `origin` (`jsbrittain/GRAPEVNE`).** Upstream
  `kraemer-lab/GRAPEVNE` is read-only/frozen; it is merged only after the
  complete reset is accepted (see `AGENTS.md` §8 and `MIGRATION_PATH.md` §0.1).

## 2. System context

```mermaid
flowchart LR
  user([User]) -->|drag/drop, configure| grapevne[GRAPEVNE desktop app]
  grapevne -->|build/zip| artifacts[Snakemake workflow]
  grapevne -->|HTTPS raw + REST| github[(GitHub module repos)]
  grapevne -->|git CLI via GitPython| localrepos[(Local module repos)]
  grapevne -->|in-process or subprocess| snakemake[Snakemake v8/v9 adapter]
  snakemake -->|--use-conda| conda[(Miniforge / conda envs)]
  artifacts -->|run outside app| snakemake
  grapevne -->|pip runtime fallback| pypi[(PyPI: grapevne)]
```

Key external contracts:

| Dependency | Used for | Coupling |
| --- | --- | --- |
| `grapevne` PyPI package | `Module`, `Port`, `Snakefile` definitions; `get_port_spec`, `get_port_namespace`; helper injected into generated workflows | **Semantic contract, currently dormant.** Version `0.2.5` pinned in `uv.lock`. Treat as unmaintained for planning; vendor or adapt locally. Recent work is expected to refresh it. |
| Snakemake v8/v9 | DAG generation, linting, execution, `--list`, `--delete-all-output` | CLI plus **private internals** (`snakemake.deployment.conda.Conda`). Target v9; v8 fallback; v7 unsupported. |
| GitHub raw content / REST | Module listing, config/docstring fetch, module packaging | Unauthenticated; rate-limited; `main` assumed in several places. |
| `manifest.json` in module repos | Optional fast directory listing (avoids GitHub API) | Schema is implicit; only `children/name/type` are used. |
| `electron-store` | Local settings persistence | Unversioned JSON blob under key `config`. |
| Miniforge | Conda/mamba runtime bundled for workflow execution | Installed via download scripts at build/test time; not pinned. |

## 3. Component inventory

| Component | Entry point | Approx. source size | Responsibilities |
| --- | --- | --- | --- |
| `nodemapper` | `src/index.tsx` → `gui/App.tsx` | ~10.8k lines TS/TSX (excluding stories) | UI, graph editing, settings, module editor, terminal view, build orchestration via Redux middleware. |
| `electron-app` | `src/main.ts` | ~2.4k lines TS + Python sidecar | Electron window, IPC, module discovery, module generator, Git/HTTP bridging, process management. |
| `builder` | `builder/builder/builder.py` | ~1.1k lines | Workflow model, namespace/port linking, config/Snakefile serialisation, local/remote module packaging. |
| `runner` | `runner/runner/runner.py` | ~1.6k lines | Snakemake build/lint/DAG/run/tokenize, Git operations, output deletion. |
| `core` | `core/src/` | ~2.2k lines | TypeScript/Node v2 schema/model/repository validation, remote fetch/cache, flat/composite build, lockfile, Node Git, Snakemake CLI adapter and `gvne` CLI. |
| `schema` | `schema/*.schema.json` | 4 schemas | v2 module, scene, repository and lockfile contracts. |
| `pyrunner` (inside `electron-app`) | `src/pyrunner/__main__.py`, `pyrunner.py` | ~0.5k lines | JSON query dispatcher; PyInstaller target bundled into the app. |
| `docs` | `docs/index.md` | ~85 files | Sphinx/MyST user guide and tutorials. |

There is no shared Python package metadata file at the root, no Yarn workspace,
and no root task runner. Each component is installed and tested independently.
`core` is the new TypeScript/Node core for the v2 contract. `builder`/`runner`
remain the legacy path until the Node core build/Git and Snakemake CLI adapter
reach parity.

## 4. Process and deployment model

### 4.1 Development topology

```mermaid
sequenceDiagram
  participant Dev
  participant NM as nodemapper webpack
  participant EA as Electron main
  participant PY as pyrunner
  Dev->>NM: yarn start
  Dev->>EA: yarn start
  EA->>NM: loadURL(http://localhost:5001)
  NM->>EA: IPC invoke (contextBridge)
  EA->>PY: spawn(pyrunner, [JSON])
  PY-->>EA: stdout JSON
  EA-->>NM: Promise result
```

### 4.2 Production topology

`yarn package` / `electron-forge make`:

1. `build_deps.sh` builds `builder` and `runner` wheels, creates the
   `electron-app` virtualenv, runs PyInstaller to produce
   `dist/pyrunner/pyrunner`, copies `api.ts`/`types.ts` into `nodemapper`, then
   builds the webpack bundle into `nodemapper/dist`.
2. `electron-forge` packages `electron-app`, copying `nodemapper/dist` into the
   app bundle via the `packageAfterCopy` hook.
3. The Python sidecar and bundled Miniforge live under Electron's
   `resources/app/dist/`.
4. `pyrunner.ts` launches `process.resourcesPath/app/dist/pyrunner/pyrunner`.
5. `node-pty` provides the integrated terminal, with a single shell process
   created at Electron startup.

### 4.3 Query/response protocol

Renderer → preload → `ipcMain.handle(channel, handler)` → `handles.ts` →
`ProcessQuery` (or a direct Node handler) → Python `post(request)`.

```jsonc
{
  "query": "<domain>/<action>",   // e.g. "builder/build-as-workflow"
  "data": {                       // free-form, usually { format, content, ... }
    "format": "Snakefile",
    "content": "<JSON string or object>"
  }
}
```

Python dispatches in one large `if/elif` chain (`pyrunner.py`). Successful
responses are JSON on stdout; errors are mostly reported through stderr and a
non-zero `returncode`. Some handlers serialise `body` to a JSON **string**,
others return objects; some omit `returncode`. `ProcessQuery` treats any empty
stdout as an error and parses stdout with `JSON.parse`.

The `runner/snakemake-run` query is special: `RunWorkflow` spawns the sidecar
through the user's shell and streams stdout/stderr to the renderer terminal
instead of returning a single JSON result.

## 5. Data flows

### 5.1 Load modules

```mermaid
sequenceDiagram
  participant UI
  participant H as handles.ts
  participant W as web.ts
  participant GH as GitHub
  participant FS as Local FS
  UI->>H: builder/get-remote-modules
  H->>W: GetModulesList(active repositories)
  alt repo.type == github
    W->>GH: GET contents/workflows (manifest first)
    W->>GH: GET commits/main (pins workflow commit)
    W->>GH: traverse org/type/module directories
  else repo.type == local
    W->>FS: traverse <repo>/workflows/<org>/<type>/<module>
  end
  W-->>UI: [{name, type, org, repo, config:{snakefile, config}}]
```

Module metadata is deliberately lazy: the listing returns an empty `config`;
`builder/get-remote-module-config` fetches `config/config.yaml` and the
Snakefile docstring when a module is dropped/opened.

### 5.2 Build a workflow

1. UI serialises the React Flow graph via `BuilderEngine.GetModuleListJSON`:
   modules (`{name, type, config:{snakefile, config}}`) plus generated
   "Join [module]" connector nodes (`{type: "connector", config: {map: [...]}}`).
2. `pyrunner` calls `builder.BuildFromJSON`.
3. `Model.AddModule` creates `Module` objects, wrangles unique rule names
   (sanitising spaces/slashes/builtins), and records ports/namespaces.
4. `Model.AddConnector` maps upstream namespaces onto downstream ports.
5. `ExpandAllModules` recursively replaces hierarchical modules by reading their
   Snakefile/config (local or GitHub raw) and inlining sub-modules.
6. `ConstructSnakefileConfig` resolves parameter links, exposes orphan ports
   and outputs, and emits one config entry per module.
7. `BuildSnakefile` emits `module ... use rule * from ...` stanzas.
8. `SaveWorkflow` writes `config/config.yaml`, `workflow/Snakefile`,
   `workflow/grapevne_helper.py` (and `sendmail.py` when alerts are enabled),
   optionally packages module sources under `workflow/modules/`.
9. `BuildFromJSON` zips the build directory (`tempfile.gettempdir()/build.zip`)
   unless building in place.

### 5.3 Run a workflow

- **Build & Run**: `builder/build-and-run` builds into the temporary test-build
  directory without zipping, asks Snakemake for `--list`, maps target module
  names to concrete rules (`<name>_all`, `<name>_target`, or first prefix
  match), then returns a command + working directory.
- **Backend `builtin`**: the sidecar calls `snakemake.cli.main(...)` in-process;
  output is captured or streamed depending on `capture_output`.
- **Backend `system`**: command is joined into a shell string and executed with
  `shell=True` (or wrapped for the platform terminal).
- **Download/package**: the zip is returned as base64 to the renderer, which
  triggers a browser-style download. Optionally a `run.sh`, `Dockerfile`,
  `build_container.sh` and `launch_container.sh` are appended.

### 5.4 New module wizard

`electron-app/src/newmodule.ts` is a direct filesystem generator:

1. Validate destination repo, project and module folder.
2. Create `config/`, `workflow/`, optional `workflow/scripts`, `resources`,
   `workflow/envs`.
3. Copy payload files, write `config/config.yaml` and `workflow/Snakefile`.
4. Convert `{params["..."]}` references into parameter aliases and generate a
   `rule all` with input/output/log/conda.
5. Optionally zip the module in memory (JSZip).

It does **not** call the Python builder; the generated Snakefile is a template.

### 5.5 Git operations

`runner/runner/github/github.py` wraps GitPython. The renderer calls
`settings/github-*` channels. Status checks fetch `origin`, compare local and
remote commits, and inspect working-tree/index diffs. Pull/push refuse dirty
trees. Commit/stage/unstage are exposed for the repository settings screen.

## 6. Workflow data model

### 6.1 Builder input (module/connector list)

```jsonc
[
  {
    "name": "Copy run",
    "type": "module",              // module | source | terminal | connector
    "config": {
      "snakefile": "workflows/.../workflow/Snakefile",  // string or GitHub descriptor
      "config": {                                       // module config.yaml contents
        "namespace": "out",
        "ports": [
          { "ref": "in", "label": "In", "namespace": "upstream_namespace" }
        ],
        "params": { "param1": "value1" }
      }
    }
  },
  {
    "name": "Join [Copy run]",
    "type": "connector",
    "config": { "map": ["Source", "Copy run"] }        // or [{"port": "Source"}, "Copy run"]
  }
]
```

Remote `snakefile` descriptor:

```jsonc
{
  "function": "github",
  "args": ["owner/repo"],
  "kwargs": {
    "path": "workflows/<org>/<types>/<module>/workflow/Snakefile",
    "commit": "<sha>"        // or "branch" or "tag"
  }
}
```

### 6.2 Namespace/port linking

- Every module has an output `namespace` (usually its wrangled rule name).
- Input ports have a `ref`, `label`, and a `namespace` pointing at the upstream
  producer. Equal namespaces mean "connected".
- A connector with a **string** first element means "connect this module's whole
  output to all inputs of the target" (the builder replaces `node_to.ports`
  with `get_port_spec(namespace)`).
- A connector with a **dict** first element maps named target ports to source
  modules.
- A build with `partial_build=True` silently drops connectors whose endpoints
  are missing; otherwise it raises.
- Orphan inputs are exposed as new ports on a composite module; orphan outputs
  determine the composite module's namespace.

### 6.3 Generated artifacts

```text
build/
├── config/config.yaml
└── workflow/
    ├── Snakefile
    ├── grapevne_helper.py
    ├── sendmail.py                 # only when workflow alerts are configured
    └── modules/                    # only when package_modules=True
        ├── local/<repo>/workflows/<project>/<types>/<module>/
        └── <owner>/<repo>/workflows/<project>/<types>/<module>/
```

`grapevne_helper.py` imports `grapevne`, bootstraps `pip` and installs it at
workflow runtime if missing, then calls `grapevne.install(version)` and
`helpers.init(workflow)`. Generated workflows therefore depend on PyPI/network
availability on first run unless the environment already has `grapevne`. With
`grapevne` dormant, this is both a reproducibility and supply-chain risk
(`TD-070`); the migration plan removes the runtime install and vendors or
replaces the minimal API.

### 6.4 Parameter links

A config key prefixed with `:` denotes a link:

```yaml
params:
  param2: value2
  ":param2":
    link: ["module1", "config", "params", "param1"]
```

`ResolveParameterLinks` walks the path through the referenced module's config
and substitutes the value. Links can chain; lookup falls back from module name to
rule name. Cycles are not detected.

## 7. Security and trust boundaries

| Boundary | Current posture | Risk |
| --- | --- | --- |
| Remote module code | Any GitHub repo can be configured; Snakefiles/scripts are downloaded and executed as part of workflows | Expected for the product, but there is no provenance/signature or warning. |
| Electron renderer | `nodeIntegration: true`; no explicit `contextIsolation`/`sandbox`; no CSP in `index.html` | Renderer compromise would have Node privileges. See `TD-042`. |
| Generated workflow | Values from settings are interpolated into Python source | Quote/newline injection and malformed Snakefiles. See `TD-002`/`TD-003`. |
| Secrets | SMTP credentials stored in plaintext `electron-store` and optionally emitted into the Snakefile | Secret leakage into zips/logs. See `TD-002`. |
| Process execution | `shell=True` with concatenated arguments in `system` mode and terminal wrappers | Command injection / breakage on spaces and metacharacters. See `TD-023`. |
| Filesystem | Build path comes from the UI and is recursively deleted before writing | Accidental data loss. See `TD-001`. |
| HTTP | `requests`/axios calls have no explicit timeouts; GitHub unauthenticated | Hangs and rate limiting. See `TD-028`. |

## 8. Build and packaging pipeline

```mermaid
flowchart LR
  subgraph Python
    B[builder wheel] --> V[electron-app .venv]
    R[runner wheel] --> V
    V --> P[PyInstaller pyrunner]
    P --> D[dist/pyrunner]
  end
  subgraph JS
    A[electron-app tsc] --> E[Electron bundle]
    N[nodemapper webpack] --> W[dist/bundle.js]
    D --> E
    W --> E
    E --> F[electron-forge package/make]
    F --> M[zip / dmg / deb / rpm / exe]
  end
```

- `electron-app/forge.config.ts` ignores source/tests, adds
  `resources/grapevne_helper.py`, copies `nodemapper/dist`, strips node-pty
  `node_gyp_bins`, and configures GitHub draft publishing.
- `build_deps.sh` uses `collect_stdlibs.py` to ask PyInstaller to collect **all**
  stdlib modules, which inflates the sidecar and can pull in platform-specific
  modules unnecessarily.
- Miniforge is downloaded from `latest` URLs by `install_miniforge.sh` for local
  post-build testing; releases bundle the resulting install.
- macOS signing/notarisation is conditional on repository secrets.

## 9. Testing strategy (as found)

| Layer | Location | Coverage / characteristics |
| --- | --- | --- |
| Builder unit/integration | `builder/builder/tests/` | 34 tests: model, connectors, imports, packaging (remote mocked), YAML quoting. |
| Runner unit/integration | `runner/runner/**/*_test.py` | 33 tests + 1 skipped: tokenizer, Snakefile build/lint/run, Git (mocked/network?). |
| Electron unit | `electron-app/src/*.test.ts` | 10 tests: docstring/config parsing, new-module generation. One placeholder `index.test.ts`. |
| Renderer unit | `nodemapper/src/**/*.test.tsx` | 3 smoke tests: app renders, dropdown interaction. |
| End-to-end | `electron-app/postbuild_tests/` | Selenium + chromedriver against a packaged app; stateful and ordered; includes container tests. |
| Lint/quality | Ruff, ESLint, Prettier, madge | Ruff is real; electron-app ESLint is a no-op; madge is a no-op. |
| CI | `.github/workflows/` | Component jobs on PRs; post-build checks on PRs; nightly multi-OS builds; publish on `v*` tags. |

There are no coverage thresholds, no contract tests for the IPC protocol, and no
Python type checking (`mypy` is present only as commented-out commands).

## 10. Architectural assessment

### Strengths

- Clear separation of concerns at the package level: UI, shell, build logic, run
  logic. The generated-workflow concept is simple and inspectable.
- The module/namespace/port model is expressive enough for hierarchical
  composition and has meaningful unit tests.
- Strong end-to-end coverage on the packaged app, including multiple operating
  systems and container workflows.
- Build and release automation is comprehensive (native installers, signing,
  notarisation, nightly builds).

### Weaknesses

1. **Implicit contracts.** The IPC protocol, manifest schema, generated config
   schema and the `grapevne` API are not versioned or validated. `grapevne` is
   also effectively unmaintained, so the semantic contract currently has no
   upstream owner.
2. **Leaky abstractions.** Python build logic is reached through a one-shot
   CLI-like sidecar; UI logic duplicates parts of the model (`NodeMapEngine`
   versus `builder.Model`).
3. **Global side effects.** Logging, YAML representers, and Snakemake monkey
   patches execute at import time.
4. **String-built code and commands.** Snakefile fragments, alert templates,
   shell commands and terminal wrappers are assembled by interpolation.
5. **Duplicated/generated sources.** `api.ts`/`types.ts` are copied between
   packages; `GetModuleListJSON` and `getModuleListJSONFromNodes` overlap;
   `docs/CONTRIBUTING.md` duplicates the root file.
6. **Weak quality gates.** ESLint and madge are effectively disabled; nodemapper
   has no strict typecheck; Python lacks types and coverage enforcement.
7. **Destructive operations lack containment.** Build paths are deleted
   recursively; secrets are stored in plaintext.
8. **Version/release drift.** Last tag `v0.3.1`, package versions `0.4.2`
   (electron-app Python package still `0.4.1`), inconsistent licences.
9. **Operational assumptions.** Unauthenticated GitHub access, unpinned Miniforge
   downloads, no HTTP timeouts, private Snakemake API use.
10. **Bug concentration in workflow alerts and group handling** (see
    `TECH_DEBT.md`): features that are untested and break generated output.
11. **Legacy policy recorded but partly implemented.** The Node-first/v2-only
    direction is decided (TD-071/072); the TypeScript core exists for validation,
    but the legacy Python build/run paths and old module layout remain until
    porting completes.

### Planned architectural direction

The upstream issue backlog (#421 JSON Schema, #399 Snakemake 7/8/9, #388 module
versioning, #111/#255 monitoring, #290 foreign WMS) cannot be addressed cleanly
inside the current seams. The proposed response is: a versioned JSON Schema
contract, a **TypeScript/Node core** instead of the Python/PyInstaller sidecar,
a Snakemake **CLI adapter**, and a project lockfile for reproducible module
revisions. The reset targets **Snakemake v9** with v8 as a temporary fallback;
v7 is unsupported.

Because there is no active user base and `grapevne` is dormant, the migration
**adopts a Node-first core reset**: port the application core to TypeScript,
make the desktop UI one client, and keep Python only as the Snakemake/conda
execution runtime. v2 is the only supported format, and module repositories may
be redesigned for it. That keeps the option of an adjacent direction
(CI/notebook/web) open and removes the dependency on a single unmaintained
Python package and on PyInstaller. See [`MIGRATION_PATH.md`](MIGRATION_PATH.md)
for the target layout, compatibility rules and phased path.

**Implementation status (2026-12-10):** the v2 JSON Schemas and the initial
TypeScript/Node `core/` are in place: schema/model/repository validation, flat
and composite scene build, lockfile, Node Git, Snakemake CLI adapter and `gvne`
CLI (22 tests). The Electron main process now discovers local and remote v2 repositories,
serialises the builder graph to a v2 scene, builds it through the core, runs it
through the Snakemake CLI adapter, and saves/loads v2 scenes; Git settings use
Node Git. Remote v2 discovery/fetch/cache uses `jsbrittain/grapevne-modules`;
finish-up v2-native module editing remains.

## 11. Glossary

| Term | Meaning |
| --- | --- |
| **Module** | A reusable Snakemake workflow fragment with config, workflow (Snakefile), optional envs/scripts/resources. |
| **Source** | A module with no input ports. |
| **Terminal module** | A module with no output connections (leaf). |
| **Composite module** | A module built from other modules, exposing orphan ports. |
| **Namespace** | Name of a producer's output; inputs point at it. |
| **Port** | Named input with `ref`, `label`, `namespace` and optional `mapping`. |
| **Connector** | Builder-only node that maps upstream outputs to downstream inputs. |
| **Wrangling** | Sanitising/unique-ifying rule names. |
| **Pyrunner** | PyInstaller-compiled Python sidecar that executes builder/runner queries. |
| **Vneyard** | Legacy GitHub module repository (`kraemer-lab/vneyard`, v1). |
| **GRAPEVNE modules** | Default v2 GitHub module repository (`jsbrittain/grapevne-modules`). |
