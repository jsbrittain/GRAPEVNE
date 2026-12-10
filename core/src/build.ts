import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, posix, resolve } from "node:path";

import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

import { SchemaValidationError, UnsupportedFeature } from "./errors.js";
import type { ModuleMeta, Repository, Scene, SceneNode } from "./model.js";
import { moduleDirectory } from "./model.js";
import { validateAgainstSchema } from "./schema.js";

const IGNORED_NAMES = new Set([
  ".snakemake",
  "results",
  "logs",
  "benchmarks",
  "__pycache__",
  ".pytest_cache",
]);

export interface BuildResult {
  output: string;
  snakefile: string;
  config: string;
  modules: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function slug(name: string): string {
  const value = name
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!value) throw new SchemaValidationError(`Invalid module name for rule: ${name}`);
  return /^[0-9]/.test(value) ? `m_${value}` : value;
}

export function moduleForNode(node: SceneNode, repo: Repository): ModuleMeta {
  if (node.source.type !== "local") {
    throw new UnsupportedFeature(
      `Node ${node.id}: only local sources are supported by the build skeleton`,
    );
  }
  const expected = resolve(repo.root, node.source.path);
  const module = repo.modules.find((candidate) => resolve(moduleDirectory(candidate)) === expected);
  if (!module) {
    throw new SchemaValidationError(
      `Node ${node.id}: module not found in repository: ${node.source.path}`,
    );
  }
  return module;
}

function ruleNames(scene: Scene, repo: Repository): Map<string, string> {
  const rules = new Map<string, string>();
  const used = new Set<string>();
  for (const node of scene.nodes) {
    const module = moduleForNode(node, repo);
    const base = slug(module.name);
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${base}_${suffix}`;
      suffix += 1;
    }
    used.add(candidate);
    rules.set(node.id, candidate);
  }
  return rules;
}

function inputEdges(scene: Scene): Map<string, Map<string, string>> {
  const byTarget = new Map<string, Map<string, string>>();
  for (const edge of scene.edges) {
    const target = String(edge.target);
    const handle = String(edge.targetHandle ?? "");
    const source = String(edge.source);
    let ports = byTarget.get(target);
    if (!ports) {
      ports = new Map();
      byTarget.set(target, ports);
    }
    if (ports.has(handle)) {
      throw new SchemaValidationError(`Multiple edges target ${target}:${handle}`);
    }
    ports.set(handle, source);
  }
  return byTarget;
}

function readYamlObject(path: string): Record<string, unknown> {
  if (!existsSync(path)) return {};
  const parsed = parseYaml(readFileSync(path, "utf8"));
  if (parsed === null || parsed === undefined) return {};
  if (!isRecord(parsed)) {
    throw new SchemaValidationError(`Expected a YAML mapping: ${path}`);
  }
  return parsed;
}

export function readValues(module: ModuleMeta, node: SceneNode, scene: Scene): Record<string, unknown> {
  const moduleDir = moduleDirectory(module);
  const values: Record<string, unknown> = {};
  if (module.paramsDefaults) {
    Object.assign(values, readYamlObject(join(moduleDir, module.paramsDefaults)));
  }
  if (node.config) {
    const sceneDir = scene.path ? dirname(scene.path) : process.cwd();
    Object.assign(values, readYamlObject(resolve(sceneDir, node.config)));
  }
  if (module.paramsSchema) {
    const schemaPath = join(moduleDir, module.paramsSchema);
    const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as object;
    validateAgainstSchema(values, schema, `${module.name} params`);
  }
  return values;
}

function copyModule(module: ModuleMeta, destination: string): void {
  const source = moduleDirectory(module);
  cpSync(source, destination, {
    recursive: true,
    filter: (file) => {
      const name = basename(file);
      return !IGNORED_NAMES.has(name) && !name.endsWith(".pyc");
    },
  });
}

export function buildScene(scene: Scene, repo: Repository, output: string): BuildResult {
  const outputDir = resolve(output);
  const rules = ruleNames(scene, repo);
  const edges = inputEdges(scene);
  const config: Record<string, unknown> = { ports: [] };
  const copied: string[] = [];

  for (const node of scene.nodes) {
    const module = moduleForNode(node, repo);
    const rule = rules.get(node.id);
    if (!rule) throw new SchemaValidationError(`No rule name for node: ${node.id}`);

    const destination = join(outputDir, "workflow", "modules", rule);
    mkdirSync(dirname(destination), { recursive: true });
    copyModule(module, destination);
    copied.push(rule);

    const values = readValues(module, node, scene);
    const ports = module.ports.map((port) => {
      const sourceId = edges.get(node.id)?.get(port.ref);
      if (!sourceId) {
        if (!port.optional) {
          throw new SchemaValidationError(
            `Node ${node.id}: required port '${port.ref}' is not connected`,
          );
        }
        return {
          ref: port.ref,
          label: port.label,
          namespace: "",
          optional: true,
          multiple: port.multiple,
        };
      }
      return {
        ref: port.ref,
        label: port.label,
        namespace: rules.get(sourceId) ?? "",
        optional: port.optional,
        multiple: port.multiple,
      };
    });

    if (module.outputs.length !== 1) {
      throw new SchemaValidationError(
        `${module.name}: the build skeleton supports exactly one output`,
      );
    }

    config[rule] = {
      name: node.name,
      type: node.type,
      snakefile: posix.join("modules", rule, module.entrypoint),
      config: {
        ...values,
        ports,
        namespace: rule,
      },
    };
  }

  const workflowDir = join(outputDir, "workflow");
  const configDir = join(outputDir, "config");
  mkdirSync(workflowDir, { recursive: true });
  mkdirSync(configDir, { recursive: true });

  const lines = ['configfile: "config/config.yaml"', ""];
  for (const node of scene.nodes) {
    const rule = rules.get(node.id);
    if (!rule) continue;
    lines.push(
      `module ${rule}:`,
      "    snakefile:",
      `        config["${rule}"]["snakefile"]`,
      "    config:",
      `        config["${rule}"]["config"]`,
      `use rule * from ${rule} exclude _test as ${rule}_*`,
      "",
    );
  }

  const snakefile = join(workflowDir, "Snakefile");
  const configFile = join(configDir, "config.yaml");
  writeFileSync(snakefile, `${lines.join("\n").trimEnd()}\n`, "utf8");
  writeFileSync(configFile, stringifyYaml(config), "utf8");

  return {
    output: outputDir,
    snakefile,
    config: configFile,
    modules: copied,
  };
}
