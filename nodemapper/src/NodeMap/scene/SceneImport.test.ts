import { ImportLegacyScene } from './SceneImport';
import { Node } from './Flow';

const modules = [
  {
    name: 'copy_run',
    title: 'Copy run',
    type: 'module',
    source: {
      type: 'github',
      repo: 'jsbrittain/grapevne-modules',
      manifest_version: 2,
      path: 'modules/Tutorial/copy_run',
      ref: { kind: 'branch', value: 'main' },
    },
    ports: [{ ref: 'in', label: 'Input' }],
    outputs: [{ ref: 'out', namespace: 'out' }],
    config: { snakefile: {}, config: { input: 'old.csv', output: 'old-out.csv' } },
  },
];

const legacy = {
  nodes: [
    {
      id: 'n0',
      type: 'standard',
      position: { x: 0, y: 0 },
      data: {
        color: '#006daa',
        config: {
          name: 'Copy run',
          type: 'module',
          config: {
            snakefile: 'workflows/Tutorial/modules/copy_run/workflow/Snakefile',
            config: { ports: [], namespace: 'out', params: { threshold: 0.8 } },
          },
        },
      },
    },
  ],
  edges: [],
};

test('imports a legacy node using the matching v2 module', () => {
  const result = ImportLegacyScene(legacy, modules);
  const node = result.nodes[0] as Node;
  expect(result.matched).toBe(1);
  expect(result.total).toBe(1);
  expect(node.data.config.source).toMatchObject({
    type: 'github',
    path: 'modules/Tutorial/copy_run',
  });
  expect(node.data.config.config.config).toMatchObject({
    input: 'old.csv',
    output: 'old-out.csv',
    threshold: 0.8,
  });
});
