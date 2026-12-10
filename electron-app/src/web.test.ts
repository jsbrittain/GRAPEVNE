import axios from 'axios';
import path from 'path';

import {
  BackwardsCompatibility,
  GetLocalModules,
  GetRemoteModulesGithubV2,
  ParseDocstring,
} from './web';

// ParseDocstring

test('ParseDocstring', () => {
  const workflow_str = `"""This is a docstring
Line 2
Line 3
"""`;
  const expected_docstring = 'This is a docstring\nLine 2\nLine 3';
  const docstring = ParseDocstring(workflow_str);
  expect(docstring).toStrictEqual(expected_docstring);
});

test('ParseDocstring_empty', () => {
  const workflow_str = ``;
  const expected_docstring = '';
  const docstring = ParseDocstring(workflow_str);
  expect(docstring).toStrictEqual(expected_docstring);
});

test('ParseDocstring_no_docstring', () => {
  const workflow_str = `This is not a docstring
Line 2
Line 3`;
  const expected_docstring = '';
  const docstring = ParseDocstring(workflow_str);
  expect(docstring).toStrictEqual(expected_docstring);
});

test('ParseDocstring_no_docstring', () => {
  const workflow_str = `not a valid docstring
"""This docstring is not at the top of the file
Line 2
Line 3`;
  const expected_docstring = '';
  const docstring = ParseDocstring(workflow_str);
  expect(docstring).toStrictEqual(expected_docstring);
});

test('BackwardsCompatibility_single_input', () => {
  const config = {
    input_namespace: 'in',
    output_namespace: 'out',
    params: {
      param1: 'value1',
      param2: 'value2',
    },
  };
  const new_config = BackwardsCompatibility(config);
  const expected_config = {
    ports: [
      {
        ref: 'in',
        label: 'In',
        namespace: 'in',
      },
    ],
    namespace: 'out',
    params: {
      param1: 'value1',
      param2: 'value2',
    },
  };
  expect(new_config).toStrictEqual(expected_config);
});

test('BackwardsCompatibility_multiple_input', () => {
  const config = {
    input_namespace: {
      port1: 'in1',
      port2: 'in2',
    },
    output_namespace: 'out',
    params: {
      param1: 'value1',
      param2: 'value2',
    },
  };
  const new_config = BackwardsCompatibility(config);
  const expected_config = {
    ports: [
      {
        ref: 'port1',
        label: 'port1',
        namespace: 'in1',
      },
      {
        ref: 'port2',
        label: 'port2',
        namespace: 'in2',
      },
    ],
    namespace: 'out',
    params: {
      param1: 'value1',
      param2: 'value2',
    },
  };
  expect(new_config).toStrictEqual(expected_config);
});

test('BackwardsCompatibility_passthrough', () => {
  const config = {
    input_namespace: {
      target_module$target_port: 'target_ns',
    },
    output_namespace: 'out',
    params: {
      param1: 'value1',
      param2: 'value2',
    },
  };
  const new_config = BackwardsCompatibility(config);
  const expected_config = {
    ports: [
      {
        ref: 'target_module$target_port',
        label: 'target_module$target_port',
        namespace: 'target_ns',
        mapping: [
          {
            module: 'target_module',
            port: 'target_port',
          },
        ],
      },
    ],
    namespace: 'out',
    params: {
      param1: 'value1',
      param2: 'value2',
    },
  };
  expect(new_config).toStrictEqual(expected_config);
});

test('GetLocalModules_v2', () => {
  const root = path.join(__dirname, '..', '..', 'examples', 'v2-repo');
  const modules = GetLocalModules(root);
  expect(modules.map((module) => module.name).sort()).toEqual([
    'copy_run',
    'pipeline',
    'touch',
  ]);
  const copyRun = modules.find((module) => module.name === 'copy_run') as Record<string, unknown>;
  expect(copyRun.source).toMatchObject({
    type: 'local',
    manifest_version: 2,
    path: 'modules/Tutorial/copy_run',
  });
  expect(Array.isArray(copyRun.ports)).toBe(true);
});


test('GetRemoteModulesGithubV2', async () => {
  const base = 'https://raw.githubusercontent.com/jsbrittain/grapevne-modules/main';
  const responses: Record<string, string> = {
    [`${base}/grapevne.repo.yaml`]: `schema_version: 2
name: grapevne-modules
title: GRAPEVNE v2 modules
modules:
  - path: modules/Tutorial/copy_run
    version: 1.0.0
`,
    [`${base}/modules/Tutorial/copy_run/module.yaml`]: `schema_version: 2
kind: module
name: copy_run
title: Copy run
version: 1.0.0
ports:
  - ref: in
    label: Input
outputs:
  - ref: out
    namespace: out
params:
  defaults: config/config.yaml
entrypoint: workflow/Snakefile
`,
    [`${base}/modules/Tutorial/copy_run/config/config.yaml`]: `input: results/in/data.csv
output: results/out/data.csv
`,
  };
  const spy = jest.spyOn(axios, 'get').mockImplementation((async (url: string) => {
    if (!responses[url]) throw new Error(`unexpected URL: ${url}`);
    return { data: responses[url] };
  }) as never);

  try {
    const modules = await GetRemoteModulesGithubV2('jsbrittain/grapevne-modules');
    expect(modules).toHaveLength(1);
    expect(modules?.[0]).toMatchObject({
      name: 'copy_run',
      type: 'module',
      source: {
        type: 'github',
        repo: 'jsbrittain/grapevne-modules',
        path: 'modules/Tutorial/copy_run',
      },
      config: {
        config: {
          input: 'results/in/data.csv',
          output: 'results/out/data.csv',
        },
      },
    });
  } finally {
    spy.mockRestore();
  }
});
