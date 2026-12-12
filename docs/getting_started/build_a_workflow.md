# Build a workflow

## Build and run

Open **Build & Run** and choose:

- **Test build** — builds the workflow and runs it with the configured Snakemake arguments.
- **Delete test build** — removes the temporary build folder.
- **Build workflow** — creates a distributable workflow.
- **Package workflow** — creates a distributable workflow with module sources included.

The default arguments are `--cores 1 --use-conda`. They can be changed in
**Settings → Execution**.

## Workflow parameters

Use **Parameters** in the builder header to define reusable values. Each
parameter has a type, default and optional description. Select the label icon
beside a module parameter to bind it to a workflow parameter. Bindings are
resolved when the workflow is built.

## Composite modules

A composite module contains its own scene. Double-click it on the canvas, or
select it and choose **Open module**, to inspect it in a new tab.

- Local composite modules can be edited and saved back to their source with
  **Save module**.
- Remote composite modules are read-only until **Fork module** copies them into
  a local v2 repository.
- Builds always run from the root workflow and flatten composites in the core.

## Saving scenes

Use **Scene → Save scene** to export the current root workflow as a v2 scene.
**Scene → Load scene** loads a v2 scene. Unsupported legacy scenes are rejected.
