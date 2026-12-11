import { SchemaValidationError } from "./errors.js";
import type { Repository, Scene, SceneNode, SceneParameter } from "./model.js";
import { moduleForNode, readValues } from "./module-utils.js";

type Values = Record<string, unknown>;

function isRecord(value: unknown): value is Values {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function valueAt(values: Values, path: string[]): unknown {
  let current: unknown = values;
  for (const key of path) {
    if (!isRecord(current) && !Array.isArray(current)) return undefined;
    current = (current as Record<string, unknown>)[key];
    if (current === undefined) return undefined;
  }
  return current;
}

/**
 * Resolve legacy UI parameter links and remove their `:key` metadata from the
 * values that are written into the generated workflow config.
 *
 * A link is stored beside the linked value:
 *
 * ```yaml
 * threshold: 0.8
 * ":threshold":
 *   link: [source-node, nested, threshold]
 * ```
 *
 * Links are resolved by node name, matching the current builder UI. The
 * resolver detects cycles and reports stale links instead of silently
 * exporting a value that does not reflect what the UI showed.
 */
export function resolveParameterLinks(
  scene: Scene,
  repo: Repository,
  inheritedParameters: Record<string, unknown> = {},
): Scene {
  const byName = new Map<string, SceneNode>();
  for (const node of scene.nodes) byName.set(node.name, node);
  const resolved = new Map<string, Values>();

  const resolveWorkflowParameter = (name: unknown): unknown => {
    const key = String(name ?? "");
    const parameter =
      scene.parameters?.[key] ?? (inheritedParameters[key] as SceneParameter | undefined);
    if (!parameter) {
      throw new SchemaValidationError(`Unknown workflow parameter '${key}'`);
    }
    if (parameter.default === undefined) {
      throw new SchemaValidationError(
        `Workflow parameter '${key}' has no default value`,
      );
    }
    return parameter.default;
  };

  const resolveLink = (link: unknown, stack: Set<string>): unknown => {
    if (!Array.isArray(link) || link.length < 2 || typeof link[0] !== "string") {
      throw new SchemaValidationError("Invalid parameter link");
    }
    const target = byName.get(link[0]);
    if (!target) {
      throw new SchemaValidationError(
        `Parameter link references unknown node '${link[0]}'`,
      );
    }
    const targetValues = resolveNode(target, stack);
    const value = valueAt(targetValues, link.slice(1).map(String));
    if (value === undefined) {
      throw new SchemaValidationError(
        `Parameter link target not found: ${link.map(String).join("/")}`,
      );
    }
    return value;
  };

  const clean = (value: unknown, stack: Set<string>): unknown => {
    if (Array.isArray(value)) return value.map((item) => clean(item, stack));
    if (!isRecord(value)) return value;
    const result: Values = {};
    for (const [key, child] of Object.entries(value)) {
      if (key.startsWith(":")) continue;
      const metadata = value[`:${key}`];
      if (isRecord(metadata) && metadata.param !== undefined) {
        result[key] = clean(resolveWorkflowParameter(metadata.param), stack);
      } else if (isRecord(metadata) && metadata.link !== undefined) {
        result[key] = clean(resolveLink(metadata.link, stack), stack);
      } else {
        result[key] = clean(child, stack);
      }
    }
    return result;
  };

  const resolveNode = (node: SceneNode, stack: Set<string>): Values => {
    const cached = resolved.get(node.id);
    if (cached) return cached;
    if (stack.has(node.id)) {
      throw new SchemaValidationError(`Parameter link cycle detected at node '${node.name}'`);
    }
    const nextStack = new Set(stack);
    nextStack.add(node.id);
    const module = moduleForNode(node, repo);
    const values = clone(readValues(module, node, scene, false));
    const cleaned = clean(values, nextStack) as Values;
    resolved.set(node.id, cleaned);
    return cleaned;
  };

  const nodes = scene.nodes.map((node) => {
    const values = resolveNode(node, new Set());
    return { ...node, config: values };
  });

  return { ...scene, nodes };
}
