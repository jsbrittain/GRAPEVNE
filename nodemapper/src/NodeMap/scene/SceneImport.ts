import NodeMapEngine from './NodeMapEngine';
import type { Node } from './Flow';

const normaliseName = (value: unknown): string =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export const ImportLegacyScene = (
  scene: Record<string, unknown>,
  modules: Record<string, unknown>[],
): { nodes: Node[]; matched: number; total: number } => {
  let matched = 0;
  let total = 0;
  const nodes = (scene.nodes as Node[]).map((node) => {
    if (node.type === 'group') return node;
    total += 1;
    const legacy = (node.data?.config ?? {}) as Record<string, unknown>;
    const wanted = normaliseName(legacy.name ?? legacy.title);
    const module = modules.find(
      (candidate) =>
        normaliseName(candidate.name) === wanted || normaliseName(candidate.title) === wanted,
    );
    if (!module) return node;
    matched += 1;
    const legacyConfig = (legacy.config ?? {}) as Record<string, unknown>;
    const legacyValues = (legacyConfig.config ?? {}) as Record<string, unknown>;
    const params = (legacyValues.params ?? {}) as Record<string, unknown>;
    const values: Record<string, unknown> = {
      ...(((module.config as Record<string, unknown>)?.config ?? {}) as Record<string, unknown>),
      ...legacyValues,
      ...params,
    };
    delete values.ports;
    delete values.namespace;
    delete values.params;
    return {
      ...node,
      data: {
        color: NodeMapEngine.GetModuleTypeColor(String(module.type ?? 'module')),
        config: {
          ...(module as Record<string, unknown>),
          name: legacy.name ?? module.name,
          config: {
            ...((module.config as Record<string, unknown>) ?? {}),
            config: values,
          },
        },
      },
    } as Node;
  });
  return { nodes, matched, total };
};
