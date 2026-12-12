# Quick start

1. Download and launch GRAPEVNE. The default repository is
   [`jsbrittain/grapevne-modules`](https://github.com/jsbrittain/grapevne-modules).
2. Open **Workflow** from the left navigation.
3. Wait for the module list to load, then drag a module onto the canvas.
4. Select the module to edit its parameters in the configuration panel.
5. Connect outputs to inputs by dragging between ports.
6. Open **Build & Run** and choose **Test build**.

The first test build creates a local Snakemake v9 runtime under your user data
directory. This requires network access and can take a few minutes. Later runs
reuse the prepared runtime.

Generated results are available through **Open results**. Build and run output is
shown in the **Log** and **Terminal** tabs below the canvas.
