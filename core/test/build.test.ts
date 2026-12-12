import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { parse as parseYaml } from "yaml";

import {
  buildScene,
  loadRepository,
  loadScene,
  resolveParameterLinks,
  SchemaValidationError,
} from "../src/index.js";

const FIXTURES = fileURLToPath(new URL("../../examples/v2-repo/", import.meta.url));
const REPO = FIXTURES;
const SCENE = join(FIXTURES, "scenes/flat.json");

test("builds a flat v2 scene", () => {
  const output = mkdtempSync(join(tmpdir(), "gvne-build-"));
  try {
    const result = buildScene(loadScene(SCENE), loadRepository(REPO), output);
    assert.deepEqual(result.modules, ["touch", "copy_run"]);

    const snakefile = readFileSync(result.snakefile, "utf8");
    assert.match(snakefile, /module touch:/);
    assert.match(snakefile, /module copy_run:/);
    assert.match(snakefile, /use rule \* from copy_run/);
    assert.match(snakefile, /default_target: True/);
    assert.match(snakefile, /rules\.copy_run_all\.input/);
    assert.equal(
      snakefile,
      readFileSync(join(FIXTURES, "golden/flat/workflow/Snakefile"), "utf8"),
    );

    const configText = readFileSync(result.config, "utf8");
    assert.equal(
      configText,
      readFileSync(join(FIXTURES, "golden/flat/config/config.yaml"), "utf8"),
    );
    const config = parseYaml(configText) as Record<string, unknown>;
    const copyRun = config.copy_run as Record<string, unknown>;
    assert.equal(copyRun.name, "Copy run");
    assert.equal(copyRun.type, "module");
    const inner = copyRun.config as Record<string, unknown>;
    const gvne = inner.gvne as Record<string, unknown>;
    assert.equal(gvne.namespace, "copy_run");
    assert.deepEqual(gvne.inputs, { in: "touch" });
    assert.deepEqual(gvne.outputs, { out: "copy_run" });
    assert.equal(inner.input, "results/in/data.csv");

    assert.ok(
      readFileSync(join(output, "workflow/modules/copy_run/workflow/Snakefile"), "utf8").includes(
        "rule all",
      ),
    );
    assert.ok(readFileSync(join(output, "workflow/gvne_helper.py"), "utf8").includes("class Gvne"));
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});

test("expands a composite module", () => {
  const output = mkdtempSync(join(tmpdir(), "gvne-build-"));
  try {
    const result = buildScene(
      loadScene(join(FIXTURES, "scenes/composite.json")),
      loadRepository(REPO),
      output,
    );
    assert.deepEqual(result.modules, ["touch", "copy_run"]);
    const config = parseYaml(readFileSync(result.config, "utf8")) as Record<string, unknown>;
    assert.equal(config.pipeline, undefined);
    const copyRun = config.copy_run as Record<string, unknown>;
    const inner = copyRun.config as Record<string, unknown>;
    const gvne = inner.gvne as Record<string, unknown>;
    assert.equal(gvne.namespace, "copy_run");
    assert.deepEqual(gvne.inputs, { in: "touch" });
    assert.deepEqual(gvne.outputs, { out: "copy_run" });
    const snakefile = readFileSync(result.snakefile, "utf8");
    assert.match(snakefile, /rules\.copy_run_all\.input/);
    assert.doesNotMatch(snakefile, /pipeline_all/);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});

test("resolves parameter links and strips link metadata", () => {
  const output = mkdtempSync(join(tmpdir(), "gvne-build-"));
  try {
    const scene = loadScene(SCENE);
    scene.nodes[1].config = {
      input: "ignored",
      ":input": { link: ["Touch", "output"] },
    };
    const resolved = resolveParameterLinks(scene, loadRepository(REPO));
    const values = resolved.nodes[1].config as Record<string, unknown>;
    assert.equal(values.input, "results/out/touched.txt");
    assert.equal(values[":input"], undefined);

    const result = buildScene(scene, loadRepository(REPO), output);
    const config = parseYaml(readFileSync(result.config, "utf8")) as Record<string, unknown>;
    const copyRun = config.copy_run as Record<string, unknown>;
    const inner = copyRun.config as Record<string, unknown>;
    assert.equal(inner.input, "results/out/touched.txt");
    assert.equal(inner[":input"], undefined);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});

test("resolves workflow parameter bindings", () => {
  const output = mkdtempSync(join(tmpdir(), "gvne-build-"));
  try {
    const scene = loadScene(SCENE);
    scene.parameters = {
      input_path: { type: "string", default: "results/workflow/input.csv" },
    };
    scene.nodes[1].config = {
      input: "ignored",
      ":input": { param: "input_path" },
    };
    const result = buildScene(scene, loadRepository(REPO), output);
    const config = parseYaml(readFileSync(result.config, "utf8")) as Record<string, unknown>;
    const inner = (config.copy_run as Record<string, unknown>).config as Record<string, unknown>;
    assert.equal(inner.input, "results/workflow/input.csv");
    assert.equal(inner[":input"], undefined);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});

test("resolves inherited workflow parameters in composite scenes", () => {
  const scene = loadScene(join(FIXTURES, "modules/Tutorial/pipeline/scene.json"));
  const repo = loadRepository(REPO);
  scene.nodes[0].config = {
    input: "ignored",
    ":input": { param: "root_input" },
  };
  const resolved = resolveParameterLinks(scene, repo, {
    root_input: { type: "string", default: "results/root/input.csv" },
  });
  const values = resolved.nodes[0].config as Record<string, unknown>;
  assert.equal(values.input, "results/root/input.csv");
});

test("rejects an unconnected required port", () => {
  const output = mkdtempSync(join(tmpdir(), "gvne-build-"));
  const scenePath = join(output, "scene.json");
  try {
    const scene = JSON.parse(readFileSync(SCENE, "utf8")) as Record<string, unknown>;
    scene.edges = [];
    writeFileSync(scenePath, JSON.stringify(scene), "utf8");
    assert.throws(
      () => buildScene(loadScene(scenePath), loadRepository(REPO), join(output, "build")),
      SchemaValidationError,
    );
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});
