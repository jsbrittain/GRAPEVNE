# GRAPEVNE Migration Path — Broader Architectural Change

> **Design proposal only.** No application code is changed by this document.
> Baseline: `c5ba14b` (2026-01-15). Cross-check date: 2026-12-10.
>
> This document covers changes that are too large for `REFRESH_PLAN.md`’s
> maintenance stages. It links the upstream issue backlog and the dormant
> `grapevne` dependency to a target architecture and a compatibility-aware
> migration sequence. See [`TECH_DEBT.md`](TECH_DEBT.md) for the defect register,
> [`ARCHITECTURE.md`](ARCHITECTURE.md) for the current system, and
> [`rfc/`](rfc/README.md) for the contract/repository/core design records.
> Accepted decisions are recorded in [`adr/`](adr/README.md).

## 0. Decision record

| Date | Decision | Status |
| --- | --- | --- |
| 2026-12-10 | Adopt a **core-first reset**: extract a headless schema/build/validate/run core; the desktop UI becomes one client. | Approved |
| 2026-12-10 | **Schema/scene v2 is the only supported format.** v1 is import-only via a best-effort one-way migration tool; no dual writer or indefinite dual runtime. | Approved |
| 2026-12-10 | **Module repositories may be redesigned** for v2. Existing repos can be migrated or replaced; the old layout is not a permanent contract. | Approved |
| 2026-12-10 | Treat `grapevne` as an optional/dormant dependency; own the contract locally and remove runtime installation. | Approved |
| 2026-12-10 | Develop and test on `origin` (`jsbrittain/GRAPEVNE`); keep `upstream` read-only and merge upstream only after the complete reset is accepted. | Approved |
| 2026-12-10 | First reset release is **0.5.0 (pre-release)**. Target **Snakemake v9** with **v8 as fallback**; v7 unsupported. v9 is default only after the parity gate. | Approved |

Implementation has not started; `TECH_DEBT.md` tracks the work. Each decision is
also recorded in [`adr/`](adr/README.md) (ADR-0001–0006).

### 0.1 Repository workflow

- **`upstream` (`kraemer-lab/GRAPEVNE`) is frozen/reference-only.** Do not push,
  open PRs, or merge upstream during the reset. Upstream bot PRs are not merged;
  cherry-pick a security fix only if it is needed for the reset.
- **`origin` (`jsbrittain/GRAPEVNE`) is the development and testing fork.**
  GitHub Actions, post-build tests and release candidates run there.
- **Integration branch:** use `origin/main` as the single integration branch.
  Feature branches are created on `origin` and merge back into `origin/main`;
  nothing merges to upstream.
- **Legacy baseline:** tag `c5ba14b` as `legacy-pre-reset` (or similar) before
  the first reset merge so the old application and fixtures remain recoverable.
- **Upstream cutover:** only after the final gate, sync upstream, resolve, run
  the full multi-OS suite, then open a single upstream PR (or a small curated
  series) from the accepted origin state.

## 1. Why a broader change is needed

The current architecture is sound for a single-user desktop tool, but several
open upstream items all point at the same structural limits:

| Driver | Issue(s) | Structural limitation |
| --- | --- | --- |
| Schema-driven configuration and UI widgets | #421 | The module/config model is bespoke YAML (`ports`, `namespace`, `params`) and duplicated between Python and TypeScript. |
| Snakemake 7/8/9 support | #399 (history: #146, #189) | The runner uses Snakemake 8 private APIs and unpinned plugins; there is no version adapter or capability contract. |
| Module versioning and reproducibility | #388 | Commit pinning is ad hoc; there is no lockfile, update flow or cache. |
| Dangling/optional ports | #308 | Ports and namespaces carry both graph connectivity and semantic metadata, with no explicit optionality. |
| Hierarchical validation/targets | #103, jsbrittain#13 | Expansion mutates the model and loses identity (target node, docstrings, original names). |
| Monitoring and dashboards | #111, #255 | Execution is a stdout stream; there are no structured run events or history. |
| Extensibility | #290, #306, #213, #278 | Execution is hard-wired to Snakemake; UI and config models are closed to new parameter types and file browsing. |
| Local reproducibility/robustness | #397, #16 | Repository/config state is path- and name-based, with implicit defaults rather than explicit contracts. |

These are not independent bugs. They are symptoms of three missing seams:

1. **A versioned contract** for module config, scenes and build artifacts.
2. **A stable service boundary** between the UI and the build/run core.
3. **An execution abstraction** that isolates Snakemake versions and allows
   other backends.

### 1.1 Decisions and assumptions (2026-12-10)

The direction is now decided; the remaining assumptions are implementation
constraints.

1. **Core-first reset (decided).** Extract a headless Python core (schema,
   module model, build/validate, execution adapters, CLI). The Electron app and
   React UI become one client. This is not a full language rewrite; it is a
   boundary and ownership change.
2. **v2 only (decided).** JSON Schema/scene v2 is the only supported format.
   v1 is handled by a best-effort, one-way migration tool. There is no dual
   writer and no indefinite dual runtime.
3. **Module repositories may be redesigned (decided).** The old
   `workflows/<org>/<type>/<module>` layout is not a permanent contract.
   Repositories can migrate to the v2 layout or be replaced. Keep an importer
   for demo/test fixtures and migration, not for permanent compatibility.
4. **No active user base (assumption).** The maintainer reports the platform is
   not in active use. Compatibility remains a product choice; breaking changes
   are acceptable when recorded and migrated.
5. **`grapevne` is dormant (assumption).** The PyPI package is unmaintained for
   planning, though recent work is expected to refresh it. GRAPEVNE must not
   block on upstream releases or runtime installation. Own the contract locally
   and keep an optional adapter.

*Terminology:* `grapevne` (lowercase) is the external PyPI helper package;
**GRAPEVNE** (uppercase) is this desktop application/repository. “Refresh”
below refers to refreshing the package, the application, or both; the decision
record above should be read accordingly.

## 2. Compatibility targets (not indefinite preservation)

The following are the compatibility rules for the reset. They are deliberately
narrower than “everything must keep working forever”.

- **New and supported:** schema/scene/v2 module repositories, the headless core,
  **Snakemake v9 (default after parity)**, and the declared OS matrix.
- **Import-only:** v1 modules/scenes and the old repository layout, via a
  best-effort one-way converter. No guarantee of round-trip editing.
- **Not supported:** Snakemake v7, old binary bundles, renamed app bundles,
  obsolete OS versions, and arbitrary third-party v1 repository layouts.
- Snakemake v8 remains a temporary fallback until v9 passes the parity gate;
  v9 is the intended default for the 0.5.0 reset release.
- Existing module repositories (e.g. `kraemer-lab/vneyard`) may be **migrated or
  replaced**; they are not a permanent schema constraint.
- The app remains local-first. A headless core may be usable in CI/notebooks,
  but this is not a move to a hosted service.
- The Python sidecar can remain in place during the transition; the core-first
  layout exposes the same functions through a CLI/library instead.

### 2.1 Legacy policy (decided)

| Tier | Examples | Promise |
| --- | --- | --- |
| **Supported** | Schema v2, scene v2, v2 module repositories, Snakemake v9 (default after parity), current OS matrix | Fully supported; tested in CI. |
| **Import-only** | v1 `config.yaml` with `ports`/`namespace`, old `scene.json`, old module descriptors and old repository layout | Best-effort one-way conversion; no guarantee of round-trip editing. |
| **Unsupported** | Snakemake v7, pre-0.4 scenes not covered by the converter, renamed/relocated app bundles, obsolete OS versions | Documentation only. |

This policy is recorded in TD-071 and the decision record above.

## 3. Target architecture

```mermaid
flowchart LR
  subgraph Renderer
    UI[React UI]
    Client[Typed IPC client]
  end

  subgraph Desktop[Electron main / local daemon]
    Router[Request router + schema validation]
    Registry[Module registry + cache]
    Lock[Project lockfile]
    Build[Build service]
    Exec[Execution service]
    Events[Run event bus + history]
    Settings[Settings/secrets]
  end

  subgraph Core[Python core]
    Model[Contract model]
    Serializer[Snakefile/config serializer]
    Adapter[Execution adapter]
    Git[Git/repository adapter]
    CLI[Headless CLI/library]
    Legacy[Legacy v1 importer]
  end

  UI --> Client --> Router
  Router --> Registry
  Router --> Build
  Router --> Exec
  Router --> Events
  Router --> Settings
  Registry --> Lock
  Build --> Model --> Serializer
  Exec --> Adapter
  CLI --> Model
  Legacy --> Model
  Adapter --> SM8[Snakemake 8]
  Adapter --> SM9[Snakemake 9]
  Adapter -. future .-> WMS[Foreign WMS handover]
  Git --> Registry
  Exec --> Events
  Events --> UI
```

### 3.1 Contract layer

A versioned JSON Schema becomes the single source of truth for:

- module configuration (`config.yaml` / `config.json`),
- ports, namespaces and optionality,
- parameter types and UI hints (`x-grapevne-ui`),
- scene/module descriptors,
- build/lock artifacts.

Generated TypeScript types and Python models are derived from the schema (or
validated against it) so the UI, builder and runner cannot drift. The schema
also **replaces the parts of `grapevne.defs` currently imported by the builder**
and becomes the local source of truth if the package stays dormant.

A headless core (library + CLI) exposes the same contract so the UI is one
client among possible adjacent surfaces. The legacy importer is a small,
isolated module that reads v1 config/scene/module descriptors and converts them
to v2; it is not a second runtime.

### 3.2 Service layer

Replace the one-shot “spawn PyInstaller per query” model with a **long-lived
local service** that speaks a typed, versioned protocol (JSON-RPC 2.0 over
stdio is a good fit). The protocol supports:

- request IDs, cancellation and timeouts,
- progress/event notifications,
- batch operations (e.g. load module list + metadata),
- a version handshake between Electron and the sidecar,
- a fallback one-shot mode for debugging.

This also removes the stdout-as-protocol fragility and amortises startup cost.

### 3.3 Execution layer

Define an execution adapter interface:

```text
probe() -> capabilities
build(model, options) -> build artifact + diagnostics
validate(artifact) -> result
run(artifact, options) -> run_id + event stream
cancel(run_id)
status(run_id)
```

Implement `SnakemakeAdapter` for v8 first, then v9 behind a capability probe.
Foreign workflow systems are handled later through Snakemake’s `handover`
directive rather than a second orchestrator.

### 3.4 State layer

Add explicit, versioned state:

- **Project lockfile** (`grapevne.lock.json`) recording module repo, resolved
  ref/commit, config hash and schema version.
- **Module cache** keyed by repo/commit/path.
- **Run history** (SQLite or JSONL) with structured events for the dashboard.
- **Settings schema** with migration and secret storage in the OS keychain.

### 3.5 Target repository layout (provisional)

The reset does not require a big-bang directory rename. The target shape is:

```text
GRAPEVNE/
├── schema/                 # JSON Schema sources + generated types (generated/ ignored)
│   ├── module.schema.json
│   ├── scene.schema.json
│   └── repo.schema.json
├── core/                   # headless Python package + CLI
│   └── src/grapevne_core/
│       ├── model/          # nodes, ports, optionality, links
│       ├── build/          # graph -> Snakefile/config
│       ├── validate/       # schema + graph validation
│       ├── execute/        # Snakemake adapter, run events
│       ├── repositories/   # GitHub/local repo + cache/lock
│       └── cli.py
├── apps/
│   ├── desktop/            # current electron-app (Electron main/preload/IPC)
│   └── ui/                 # current nodemapper (React shell)
├── tools/
│   └── migrate-v1/         # one-way v1 module/scene/repo converter
└── tests/
    └── fixtures/           # flat, multi-port, hierarchical, alerts, legacy
```

Names are provisional; preserve the existing directories until the core/CLI
parity tests pass. The important change is that `core/` and `schema/` own the
contract, and `apps/` are consumers.

### 3.6 Module repository v2 (redesignable)

The old `workflows/<org>/<type>/<module>/` layout is not a permanent contract.
A v2 repository separates **metadata**, **configuration values** and
**workflow code** so the UI and CLI can list, validate and build modules without
crawling or guessing paths.

```text
<repo>/
├── grapevne.repo.yaml       # repository manifest
└── modules/
    └── <namespace>/
        └── <module>/
            ├── module.yaml        # identity, version, ports, entrypoint, env
            ├── config/
            │   └── config.yaml    # default parameter values only
            ├── params.schema.json # optional JSON Schema for params
            ├── workflow/
            │   ├── Snakefile
            │   ├── envs/
            │   └── scripts/
            ├── resources/
            └── tests/
```

Illustrative `module.yaml`:

```yaml
schema_version: 2
name: copy_run
title: Copy run
version: 1.0.0
description: Copy an input file to a result namespace.
ports:
  - ref: in
    label: Input
    optional: false
    multiple: false
outputs:
  namespace: out
params:
  schema: params.schema.json
  defaults: config/config.yaml
entrypoint: workflow/Snakefile
environment: workflow/envs/env.yaml
```

Illustrative `grapevne.repo.yaml`:

```yaml
schema_version: 2
name: vneyard
modules:
  - path: modules/Tutorial/copy_run
    version: 1.0.0
```

Benefits:

- One place for ports/optionality/widget hints (resolves #308 and the custom
  metadata in config files).
- Config values remain plain Snakemake config; JSON Schema validates them
  (#421).
- The `entrypoint`/config path is explicit (#16), instead of assuming
  `workflow/Snakefile` and `config/config.yaml`.
- A manifest makes module listing fast and lockfile-friendly (#388).
- Repositories can be reorganised or replaced without being constrained by the
  legacy layout; `tools/migrate-v1` converts old repos best-effort.

## 4. Design decisions and options

### D1 — Configuration contract

| Option | Pros | Cons | Recommendation |
| --- | --- | --- | --- |
| Keep bespoke YAML | No migration | Duplicated logic, no validation/widgets, blocks #421 | Reject |
| JSON Schema + `x-grapevne` | Standard validation, generated types/forms, Snakemake-native, supports #421 | Schema design and migration effort | **Adopt (v2 only)** |
| Fully custom typed DSL | Flexible | Reinvents schema, tooling burden | Reject |

**Decision:** schema v2 with `schema_version` and `$schema`. Use
`x-grapevne-ports`, `x-grapevne-ui` and `x-grapevne-optional` extensions for
graph/UI semantics so the base config remains valid Snakemake JSON Schema. v2 is
the **only writable format**. v1 is supported by a one-way converter for
existing modules/scenes during migration; there is no dual writer.

### D2 — Process model

| Option | Pros | Cons | Recommendation |
| --- | --- | --- | --- |
| Keep one-shot sidecar | Simple, isolated crashes | High latency, no cancellation/events, stdout protocol | Keep as fallback |
| Long-lived Python daemon (JSON-RPC) | Fast, typed, cancellable, event stream; reuses builder/runner | Lifecycle/cleanup complexity | **Adopt** |
| Headless Python core + CLI, UI as a client | Reusable in CI/notebooks; decouples UI from core; supports adjacent direction; simplifies eventual shell replacement | Requires extracting a clean API and packaging a CLI | **Adopt in parallel** |
| Port all core logic to TypeScript | One runtime, no sidecar | Reimplements `grapevne`/Snakemake logic, high risk | Not now; reassess after D1/D3 |

**Decision (approved):** core-first reset. Extract the headless core and CLI,
daemonise it behind a typed JSON-RPC boundary, and route the existing UI through
it. Do not rewrite the core in TypeScript. Use a strangler pattern: the current
one-shot sidecar remains a fallback until the daemon/CLI parity tests pass.

### D2b — Product surface (decided)

| Direction | Description | Status |
| --- | --- | --- |
| In-place refresh | Keep the Electron app, modernise internals. | Rejected for this reset |
| **Core-first reset** | Extract the headless core; rebuild the desktop UI on it; allow CLI/CI/notebook clients. | **Chosen** |
| UI pivot | Replace Electron with Tauri or a web/local-server UI. | Deferred until the core/API is stable |
| Narrowing | Drop the GUI; ship schema/build/validate CLI and module tooling. | Remains possible; core-first preserves the option |

The migration phases below are written for the core-first reset. The UI pivot or
narrowing options reuse the same contract/service/execution work, so no effort
is wasted.

### D3 — Execution backend

**Decision:** adapter interface + capability probe. **Target Snakemake v9; keep
v8 as a temporary fallback; v7 is unsupported.** v9 becomes the default only
after the full build/run/lint/container and multi-OS parity suite passes. Pin
Snakemake and all storage plugins together. If v9 parity is not ready for
`0.5.0`, ship v8 default + v9 opt-in and finish in `0.5.x`. Foreign WMS only via
`handover` after the adapter is stable.

### D4 — Module identity and versioning

**Decision:** commit-pinned modules plus a project lockfile. Semver/tags in the
v2 `module.yaml`/repository manifest are metadata, not the source of truth. A
module update is an explicit operation with a diff/pinning UI. Cache by
`(repo, commit, subpath, content-hash)`. The v2 repository manifest enables
listing and locking without GitHub directory crawling.

### D5 — Security/trust

**Decision:** treat remote modules as untrusted code:

- explicit provenance (repo/commit) in the lockfile,
- a review/consent prompt before first execution of a remote module,
- no secrets in build artifacts,
- sandboxed renderer, argv-based process execution, path confinement,
- optional signature/allowlist for curated repositories.

### D6 — Observability

**Decision:** structured events from the execution adapter, not log scraping.
Start by emitting coarse events around Snakemake invocation; refine with
`--stats`/report data or a small Snakemake plugin if needed. Store run history
locally. Keep raw logs for debugging.

### D7 — Runtime packaging

**Decision:** do not change packaging in the same phase as the daemon. Evaluate
`uv`-managed CPython + `python-build-standalone` or `pixi`/`rattler` only after
the service boundary is stable. Keep Miniforge pinned and checksummed in the
meantime.

### D8 — Platform and ecosystem options considered

| Option | Assessment | Decision |
| --- | --- | --- |
| Keep Electron + React/MUI/React Flow | Existing investment, mature packaging, native terminal/PTY support. Security needs hardening (TD-042). | **Keep as the first client** after the core-first reset. |
| Headless core + CLI, UI as one client | Reuses the build/run logic; enables CI/notebook/adjacent products; makes the UI replaceable; removes dependency on one shell. | **Chosen** (see D2). |
| Move to Tauri (Rust shell) | Smaller bundles and a stricter security model, but a full shell rewrite and new native integrations. No user-facing blocker justifies it now. | Defer; revisit after the core/API and security work. |
| Web-only application | Loses local filesystem/terminal/conda integration unless a local agent is added; turns a desktop tool into a hosted product. | Reject for now. |
| Rewrite builder/runner in TypeScript | Removes the sidecar but reimplements `grapevne`/Snakemake semantics and module expansion; high regression risk. | Reject; keep Python core behind a service boundary. |
| GitHub repositories as module source | Simple, already supported, matches `vneyard`; no package registry required. | **Keep**; add optional index/cache, not a hard dependency. |
| OCI/conda-pack module registry | Better provenance/versioning but adds infrastructure and publishing workflow. | Optional later; lockfile works with GitHub first. |
| Local-only execution | Matches current product; HPC/cloud execution would need profiles, credentials, remote FS. | Keep local; add Snakemake profile support as an extension, not a rewrite. |
| SQLite for cache/history | Useful for module cache and run dashboard; not a source-of-truth for user projects. | **Adopt selectively** in Phase 3–5. |
| Replace PyInstaller/Miniforge with `uv`/`pixi` | Could simplify builds and pin runtimes, but packaging is orthogonal to the contract work. | Evaluate after Phase 3. |

### D9 — Ownership of the semantic contract

`grapevne` (PyPI) currently defines `Module`, `Port`, `Snakefile` and the helper
injected into workflows. It is effectively part of GRAPEVNE’s public schema but
is **dormant and versioned independently**. The migration should therefore:

- make the local JSON Schema the source of truth and stop importing
  `grapevne.defs` in new code;
- vendor the minimal definitions/helper needed for legacy modules, or move them
  into the core;
- remove the runtime `pip install --upgrade grapevne` from generated workflows;
- keep an optional adapter so a **refreshed** `grapevne` can be adopted if it
  provides value;
- avoid importing private `grapevne` internals;
- document the final policy (vendor, replace or adapter) in `AGENTS.md`.

If `grapevne` is revived with a new API, treat it as a new optional integration,
not a forced upgrade for existing artifacts.

## 5. Migration phases

Each phase is independently shippable and has a compatibility/rollback story.
Phases map onto `REFRESH_PLAN.md` stages but are larger.

### Phase 0 — Freeze and characterise (decision approved)

- Freeze the current application as a legacy baseline (tag/branch) and capture
  golden Snakefile/config output for representative workflows (flat, multi-port,
  hierarchical, remote, alerts).
- Add the decision record, issue/PR map, `grapevne` status and this migration
  plan to the repository.
- Establish Stage 0 quality gates from `REFRESH_PLAN.md`.
- Convert the approved direction into the support policy in §2.1/TD-071.
- Inventory the `grapevne` API surface actually used and pick vendor / replace /
  adapter (TD-070).

**Exit:** golden fixtures committed; baseline commands green; decision/support
policy recorded; no ambiguity about what is legacy.

### Phase 1 — Contract and module repository v2 (one-way import)

1. Stand up the `core/` and `schema/` packages and specify JSON Schema v2 with
   `schema_version`, `$schema`, ports/optionality, UI hints and
   module/repository metadata; make it the local replacement for the used
   `grapevne.defs` surface.
2. Specify the v2 module repository layout (`grapevne.repo.yaml` + `module.yaml`
   + config/schema separation).
3. Add a **one-way v1 converter** for old modules, scenes and repository
   layouts; it is best-effort and not a runtime path.
4. Generate TypeScript/Python types or validate with a shared schema; add
   golden tests for v1 conversion and v2 output.
5. Make the module wizard, builder and new modules emit v2 by default; convert
   the `vneyard` fixtures or replace them.
6. Remove the runtime `grapevne` install and add `schema_version` to scenes and
   build artifacts.

**Compatibility:** v1 is import-only; v2 is the only supported write format.
Rollback: keep the legacy tag and converter; do not restore a second live writer.

**Exit (Gate A):** all target tutorial modules import and build under v2;
schema validation rejects malformed configs; UI forms are generated for at least
strings, numbers, booleans, enums and files; generated workflows perform no
runtime package installation; at least one redesigned v2 module repository
works end-to-end.

### Phase 2 — Execution adapter (Snakemake v9 target, v8 fallback)

1. Introduce `ExecutionAdapter` around the current Snakemake calls.
2. Move private-API workarounds into a version-specific module.
3. Pin Snakemake and storage plugins as a set; add a capability probe.
4. Add a **v9 CI lane** running build/lint/DAG/run, container tests and the
   multi-OS post-build suite; v8 runs the same suite as the fallback.
5. Surface adapter/version in logs and build metadata.
6. Make v9 the default only when the parity gate passes; otherwise ship v8
   default + v9 opt-in for `0.5.0` and finish in `0.5.x`.

**Compatibility:** v9 is the target default; v8 remains selectable as a fallback
for the transition. v7 is unsupported. Rollback: force the v8 adapter.

**Exit (Gate B):** v9 adapter passes the same E2E suite on all supported OSes;
plugin conflicts are eliminated by a single lockfile; no private API is called
outside the adapter. If the gate is not met, the fallback path is explicitly
released and documented.

### Phase 3 — Headless core, CLI and long-lived service (protocol v2)

1. Complete the headless core library/CLI started in Phase 1: load/validate
   modules, build/validate workflows, run/status, convert legacy artifacts.
2. Add a daemon mode to the sidecar (JSON-RPC over stdio), keeping the one-shot
   `ProcessQuery` path.
3. Define a versioned request/response schema and error model; validate in
   Electron.
4. Implement cancellation/timeouts, batch calls and event notifications.
5. Route one domain at a time (display → runner → builder → newmodule) to the
   daemon; compare outputs with the one-shot path.
6. Add a feature flag and a fallback on handshake failure; make the CLI a
   first-class test client.

**Compatibility:** old channels keep working; both paths share the same Python
functions. The CLI is additive. Rollback: flag off → one-shot.

**Exit (Gate C):** daemon and one-shot produce identical results for golden
fixtures; startup latency improves; cancellation works; no stray processes; the
core can build/validate a workflow in CI without Electron.

### Phase 4 — Module identity, lockfile and cache

1. Define `grapevne.lock.json` (modules, repository manifest version, refs,
   commits, content/config hashes, tool and schema versions).
2. Write the lockfile on build and read it on rebuild; warn on drift.
3. Add a module cache and an update/check flow with diff and explicit pinning.
4. Migrate saved scenes to include lock data (with a one-way v1 conversion:
   resolve and record).
5. Optionally add a repository index/cache; the v2 `grapevne.repo.yaml` is the
   primary listing source, with the GitHub API fallback for old repos.

**Compatibility:** scenes without a lockfile resolve as today and then gain one.
Rollback: ignore lockfile and re-resolve; warn only.

**Exit (Gate D):** rebuilding a locked project on a clean machine selects the
same commits and produces the same module graph; users can see and update pins.

### Phase 5 — Ecosystem and UX

Only after the above are stable:

- **Dashboard (#111/#255):** consume structured run events; show per-module
  status, history, logs, cancel/retry.
- **Embedded file browser (#306):** read-only repo/results navigation through
  the typed service, not renderer filesystem access.
- **Extendable inputs / key-value params (#213/#278):** schema-driven repeatable
  fields and nested editors.
- **Foreign WMS (#290):** Snakemake `handover` adapter after the execution
  adapter is mature.
- **Governance/docs (#277/#257/#97/#6/#254):** DCO/CLA decision, DPG
  registration, survey, example pipelines (kept in `vneyard`).

### Phase 6 — Upstream cutover (only after acceptance)

Do this only when the complete redesign/refresh is accepted on `origin`:

1. Freeze `origin` at the release candidate; run the full multi-OS unit,
   post-build, container and v2-repository suite.
2. Confirm the support policy (v2 only, declared platforms, Snakemake versions)
   and the release notes/changelog.
3. Sync `upstream/main`; rebase or merge into a clean cutover branch; resolve
   conflicts and re-run the suite.
4. Open the upstream PR(s) from the accepted origin state. Prefer one curated
   reset PR or a small ordered series; do not replay the entire fork history.
5. After upstream merge, update badges/URLs and keep `legacy-pre-reset` plus the
   original tags available for recovery.

**Compatibility/rollback:** origin remains the working fork if upstream review
stalls. If the cutover is rejected, keep developing on origin; do not partially
merge upstream.

**Exit (Gate E):** upstream `main` contains the accepted reset, all gates pass
from the same commit, and `origin/main` is synced with upstream.

## 6. Data and compatibility migration details

### 6.1 Config v1 → v2

v1 (current):

```yaml
ports:
  - ref: data
    label: Data
    namespace: upstream_data
namespace: out
params:
  threshold: 0.5
```

v2 (approved, illustrative):

```yaml
$schema: "https://grapevne.org/schema/module-config/v2.json"
schema_version: 2
grapevne:
  ports:
    - ref: data
      label: Data
      namespace: upstream_data
      optional: false
  namespace: out
params:
  threshold: 0.5
```

or a pure JSON Schema with `x-grapevne-*` annotations. The importer accepts v1;
new writes emit v2. A migration command can rewrite a module repository in place
after review. There is no indefinite dual-writer guarantee.

### 6.2 Scene and module descriptors

- v2 scenes add `schema_version` and a normalised `source` object (repo, ref,
  commit, module path, manifest version).
- The one-way converter reads the old GitHub descriptor
  (`function/args/kwargs`) and emits the v2 form; the runtime does not accept
  both indefinitely.
- Record the tool version and lockfile path in the scene.

### 6.3 Protocol versioning

```jsonc
// handshake
{ "jsonrpc": "2.0", "id": 1, "method": "initialize",
  "params": { "client": "electron/0.5.0", "protocol": 2 } }
// response
{ "jsonrpc": "2.0", "id": 1,
  "result": { "protocol": 2, "sidecar": "0.5.0", "capabilities": ["schema-v2", "cancel"] } }
```

If negotiation fails, Electron falls back to one-shot queries and shows a
non-blocking warning. Protocol v1 stays available for one release cycle.

### 6.4 Lockfile sketch

```json
{
  "lockfile_version": 1,
  "tool_version": "0.5.0",
  "schema_version": 2,
  "modules": [
    {
      "name": "Copy run",
      "repo": "kraemer-lab/vneyard",
      "manifest_version": 2,
      "path": "modules/Tutorial/copy_run",
      "ref": "main",
      "commit": "<sha>",
      "module_version": "1.0.0",
      "config_sha256": "<hash>",
      "content_sha256": "<hash>"
    }
  ]
}
```

### 6.5 Settings and secret migration

`electron-store` currently persists an unversioned JSON blob (including SMTP
credentials). Migrate it once:

1. Read the old blob and map known keys into a versioned settings schema.
2. Move secrets to the OS keychain; replace stored passwords with opaque
   references.
3. Write back the new settings with `settings_version: 2`; keep a read-only
   backup for one release.
4. On downgrade, ignore unknown fields rather than crashing.

The migration must be idempotent and covered by a fixture containing a real
(old) settings file with all keys, including ones currently omitted from
persistence (TD-009).

### 6.6 Build-artifact compatibility

Generated workflows must remain runnable by the currently supported Snakemake
version throughout the migration:

- v1 input config must still produce the same `Snakefile`/`config.yaml`
  semantics (verified by golden fixtures).
- v2 output must be self-contained: no runtime `pip install`, no dependency on a
  particular `grapevne` release. A vendored/compatibility helper may be included
  in the artifact.
- The lockfile and schema version are metadata; they must never be required to
  execute a workflow outside GRAPEVNE.

## 7. Verification strategy

| Phase | Required tests |
| --- | --- |
| 0 | Golden Snakefile/config fixtures; current unit suites; baseline E2E. |
| 1 | v1/v2 round-trip; schema validation; UI form generation; module-repo fixtures; generated output comparison. |
| 2 | Adapter contract tests; v9 default/v8 fallback matrix; plugin lock resolution; container E2E; private-API guard. |
| 3 | Protocol schema tests; daemon/one-shot parity; cancellation/timeout; process-leak checks. |
| 4 | Lockfile determinism; clean-machine rebuild; update/diff flow; scene migration. |
| 5 | Dashboard event tests; file-browser access control; foreign-WMS handover; parameter UI. |

Add migration fixtures for: a flat workflow, a multi-port module, a hierarchical
module, a grouped scene, a pinned remote module, workflow alerts, and an
env-less module.

## 8. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Schema v2 breaks existing modules | One-way importer, fixture matrix, legacy tag; do not maintain a second live writer. |
| Snakemake 9 changes private APIs | Adapter boundary, pin together, non-blocking CI lane, keep v8 default. |
| `grapevne` stays dormant or is revived with a different API | Own the contract locally; vendor the minimal API; keep an optional adapter; remove runtime install. |
| Product direction changes (adjacent product/UI pivot) | Core-first layout keeps the build/validation engine reusable; UI is a client. |
| Upstream `main` advances while origin performs the reset | Medium | Medium | Keep upstream read-only and sync at cutover; do not merge partial work; keep the cutover branch rebased. |
| Daemon lifecycle/leaks/orphans | Supervisor with health check, timeouts, kill-on-exit, fallback to one-shot. |
| Lockfile makes the UI rigid | Allow “re-resolve” and explicit update; show drift; never silently upgrade. |
| Scope creep toward a server product | Keep local-only; document non-goals; gate Phase 5. |
| Migration stalls | Each phase shippable; Gates A–D are release criteria, not prerequisites for all work. |

## 9. Issue-to-phase map

| Issue | Phase | Notes |
| --- | --- | --- |
| #421 JSON Schema | 1 | Primary contract driver. |
| #16 config filename | 1 | Read `configfile:`; part of schema/module descriptor work. |
| #308 dangling namespaces | 1 | Make ports/optionality explicit in the schema. |
| #397 local repositories | 1 | Fix state independently; lockfile later. |
| #103 hierarchical validation | 1/2 | Requires preserving target identity through expansion. |
| jsbrittain#13 hierarchical leaf | 1/2 | Same identity mapping; execution adapter consumes resolved targets. |
| #164 docstrings on expansion | 1/3 | Preserve per-submodule metadata; UI later. |
| #399 Snakemake 7/8/9 | 2 | Drop v7; target v9 default, v8 fallback; adapter and plugin lock. |
| #388 module versioning | 1/4 | v2 repository manifest, lockfile/cache/update flow. |
| Module repository redesign | 1 | New `grapevne.repo.yaml`/`module.yaml` layout; old repos import-only. |
| #111/#255 dashboard | 5 | Needs Phase 2/3 events. |
| #306 file browser | 5 | Needs typed service and path confinement. |
| #213/#278 extendable params | 5 | Needs schema v2 widgets. |
| #290 foreign WMS | 5 | Needs execution adapter. |
| #277/#257/#97/#6/#254 | 0/5 | Governance/docs; owner and milestone now, implementation later. |

## 10. Recommended next steps

The direction is approved (core-first, v2 only, module repos redesignable,
0.5.0 pre-release, v9 target/v8 fallback). RFC-draft status:

1. Record the support policy in `AGENTS.md`/TD-071 (done; §2.1).
2. Inventory the `grapevne` API surface and write the vendor/replace design
   (TD-070); remove the runtime install in Phase 1.
3. Review/accept [`rfc/0001-contract-v2.md`](rfc/0001-contract-v2.md) (module,
   scene, lock and config contract).
4. Review/accept
   [`rfc/0002-module-repository-v2.md`](rfc/0002-module-repository-v2.md)
   (manifest/layout/converter).
5. Review/accept [`rfc/0003-core-cli-service.md`](rfc/0003-core-cli-service.md)
   (core, CLI, protocol, execution adapter and v9 parity gate).
6. Add golden output fixtures from the current app before changing anything.
7. Only then start Phase 1 implementation as small PRs.

**Do not start with:** Electron/React upgrades, a TypeScript rewrite of the
builder, an unadapted Snakemake v9 switch, or a database-backed dashboard. Those
are downstream of the contract/service/execution seams.

## 11. Exit criteria for the overall migration

- One versioned module/scene/repository contract (v2) is enforced and documented;
  v1 is import-only.
- `grapevne` is vendored, replaced or optional; generated workflows do not
  install packages at runtime.
- Snakemake v9 is the default after the parity gate; v8 remains a documented
  fallback for the transition; v7 is unsupported and plugins are pinned as a set.
- The core can be used headlessly (library/CLI) and the UI talks to a long-lived
  service through a typed, versioned protocol with cancellation and events.
- Rebuilding a project on another machine reproduces the same module graph via a
  lockfile and a v2 repository manifest.
- Remote modules have explicit provenance and a consent/security story.
- The dashboard, file browser, foreign-WMS and any adjacent UI work can be built
  without touching the core contract again.
- The reset is accepted on `origin`, then merged upstream from a clean cutover
  branch after the full suite passes; the legacy baseline remains tagged.
