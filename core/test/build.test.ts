import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { parse as parseYaml } from "yaml";

import { buildScene, loadRepository, loadScene, SchemaValidationError } from "../src/index.js";

const FIXTURES = fileURLToPath(new URL("../fixtures/", import.meta.url));
const REPO = join(FIXTURES, "repo-v2");
const SCENE = join(FIXTURES, "scene-v2.json");

test("builds a flat v2 scene", () => {
  const output = mkdtempSync(join(tmpdir(), "gvne-build-"));
  try {
    const result = buildScene(loadScene(SCENE), loadRepository(REPO), output);
    assert.deepEqual(result.modules, ["touch", "copy_run"]);

    const snakefile = readFileSync(result.snakefile, "utf8");
    assert.match(snakefile, /module touch:/);
    assert.match(snakefile, /module copy_run:/);
    assert.match(snakefile, /use rule \* from copy_run/);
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
    assert.equal(inner.namespace, "copy_run");
    const ports = inner.ports as Record<string, unknown>[];
    assert.equal(ports[0]?.ref, "in");
    assert.equal(ports[0]?.namespace, "touch");
    assert.equal(inner.input, "results/in/data.csv");

    assert.ok(
      readFileSync(join(output, "workflow/modules/copy_run/workflow/Snakefile"), "utf8").includes(
        "rule all",
      ),
    );
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});

test("expands a composite module", () => {
  const output = mkdtempSync(join(tmpdir(), "gvne-build-"));
  try {
    const result = buildScene(
      loadScene(join(FIXTURES, "scene-composite.json")),
      loadRepository(REPO),
      output,
    );
    assert.deepEqual(result.modules, ["touch", "copy_run"]);
    const config = parseYaml(readFileSync(result.config, "utf8")) as Record<string, unknown>;
    assert.equal(config.pipeline, undefined);
    const copyRun = config.copy_run as Record<string, unknown>;
    const inner = copyRun.config as Record<string, unknown>;
    assert.equal(inner.namespace, "copy_run");
    const ports = inner.ports as Record<string, unknown>[];
    assert.equal(ports[0]?.namespace, "touch");
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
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
