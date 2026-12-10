import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { main } from "../src/cli.js";

const FIXTURES = fileURLToPath(new URL("../fixtures/", import.meta.url));
const REPO = join(FIXTURES, "repo-v2");
const SCENE = join(FIXTURES, "scene-v2.json");

async function capture(fn: () => Promise<number>): Promise<{ code: number; output: string }> {
  const original = console.log;
  const lines: string[] = [];
  console.log = (...args: unknown[]) => lines.push(args.map(String).join(" "));
  try {
    return { code: await fn(), output: lines.join("\n") };
  } finally {
    console.log = original;
  }
}

test("version --json", async () => {
  const { code, output } = await capture(() => main(["version", "--json"]));
  assert.equal(code, 0);
  const data = JSON.parse(output) as Record<string, unknown>;
  assert.equal(data.schema_version, 2);
  assert.equal(data.gvne, "0.5.0-dev.0");
});

test("validate a repository and scene", async () => {
  const { code, output } = await capture(() => main(["validate", REPO, SCENE, "--json"]));
  assert.equal(code, 0);
  const data = JSON.parse(output) as Record<string, unknown>[];
  assert.deepEqual(
    data.map((item) => item.kind),
    ["repo", "scene"],
  );
  assert.ok(data.every((item) => item.ok === true));
});

test("modules list --json", async () => {
  const { code, output } = await capture(() => main(["modules", "list", REPO, "--json"]));
  assert.equal(code, 0);
  const data = JSON.parse(output) as { modules: { name: string }[] };
  assert.deepEqual(
    data.modules.map((module) => module.name),
    ["copy_run", "touch", "pipeline"],
  );
});

test("build and lock from the CLI", async () => {
  const output = mkdtempSync(join(tmpdir(), "gvne-cli-"));
  try {
    const build = await capture(() =>
      main(["build", SCENE, "--repo", REPO, "-o", join(output, "build"), "--json"]),
    );
    assert.equal(build.code, 0);
    const built = JSON.parse(build.output) as { modules: string[] };
    assert.deepEqual(built.modules, ["touch", "copy_run"]);

    const lock = await capture(() =>
      main(["lock", SCENE, "--repo", REPO, "-o", join(output, "grapevne.lock.json"), "--json"]),
    );
    assert.equal(lock.code, 0);
    const locked = JSON.parse(lock.output) as { modules: number };
    assert.equal(locked.modules, 2);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});
