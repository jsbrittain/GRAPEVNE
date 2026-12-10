import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { parse as parseYaml } from "yaml";

import { SchemaValidationError, UnsupportedFeature } from "./errors.js";
import type { ModuleMeta, Repository, Scene, SceneNode } from "./model.js";
import { moduleDirectory } from "./model.js";
import { validateAgainstSchema } from "./schema.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function moduleForNode(node: SceneNode, repo: Repository): ModuleMeta {
  if (node.source.type !== "local") {
    throw new UnsupportedFeature(
      `Node ${node.id}: only local sources are supported by the build skeleton`,
    );
  }
  const expected = resolve(repo.root, node.source.path);
  const module = repo.modules.find(
    (candidate) => resolve(moduleDirectory(candidate)) === expected,
  );
  if (!module) {
    throw new SchemaValidationError(
      `Node ${node.id}: module not found in repository: ${node.source.path}`,
    );
  }
  return module;
}

export function readYamlObject(path: string): Record<string, unknown> {
  if (!existsSync(path)) return {};
  const parsed = parseYaml(readFileSync(path, "utf8"));
  if (parsed === null || parsed === undefined) return {};
  if (!isRecord(parsed)) {
    throw new SchemaValidationError(`Expected a YAML mapping: ${path}`);
  }
  return parsed;
}

export function readValues(
  module: ModuleMeta,
  node: SceneNode,
  scene: Scene,
): Record<string, unknown> {
  const moduleDir = moduleDirectory(module);
  const values: Record<string, unknown> = {};
  if (module.paramsDefaults) {
    Object.assign(values, readYamlObject(join(moduleDir, module.paramsDefaults)));
  }
  if (typeof node.config === "string") {
    const sceneDir = scene.path ? dirname(scene.path) : process.cwd();
    Object.assign(values, readYamlObject(resolve(sceneDir, node.config)));
  } else if (node.config && typeof node.config === "object") {
    Object.assign(values, node.config);
  }
  if (module.paramsSchema) {
    const schemaPath = join(moduleDir, module.paramsSchema);
    const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as object;
    validateAgainstSchema(values, schema, `${module.name} params`);
  }
  return values;
}
