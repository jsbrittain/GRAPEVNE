import { By, until } from 'selenium-webdriver';

import * as fs from 'fs';
import * as path from 'path';

import * as webdriver from 'selenium-webdriver';
import * as chrome from 'selenium-webdriver/chrome';

import { RedirectConsoleLog } from './utils';

const ONE_MINUTE = 60 * 1000;

const remoteSource = (module: string) => ({
  type: 'github',
  repo: 'jsbrittain/grapevne-modules',
  manifest_version: 2,
  path: `modules/Tutorial/${module}`,
  ref: { kind: 'commit', value: '8a8ad1a92b775fa452ce3b0d918c794d1e9e323b' },
});

/*
 * Minimal packaged-app smoke test for the v2-only application.
 * The older modules.test.ts suite targets the removed v1 module layout.
 */
describe('v2 smoke', () => {
  let driver: webdriver.ThenableWebDriver;
  jest.retryTimes(3);

  beforeAll(async () => {
    const options = new chrome.Options();
    options.debuggerAddress('localhost:9515');
    driver = new webdriver.Builder().forBrowser('chrome', '138').setChromeOptions(options).build();
    await RedirectConsoleLog(driver);
  }, ONE_MINUTE);

  afterAll(async () => {
    try {
      await Promise.race([
        (async () => {
          await driver.close();
          await driver.quit();
        })(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('quit timeout')), 5000)),
      ]);
    } catch (err) {
      console.error('Error closing driver:', err);
    }
  });

  test(
    'loads the default remote v2 module repository',
    async () => {
      await driver.findElement(By.xpath('//div[@id="btnSidenavBuilder"]')).click();
      await driver.wait(until.elementLocated(By.id('modulelist-touch')), ONE_MINUTE);
      expect(await driver.findElement(By.id('modulelist-copy_run'))).toBeDefined();
      expect(await driver.findElement(By.id('modulelist-pipeline'))).toBeDefined();
    },
    ONE_MINUTE,
  );

  test(
    'builds a v2 source workflow through packaged IPC',
    async () => {
      const scene = {
        schema_version: 2,
        nodes: [
          {
            id: 'touch',
            type: 'source',
            name: 'Touch',
            source: remoteSource('touch'),
            config: {},
          },
        ],
        edges: [],
        groups: [],
      };
      const query = {
        query: 'builder/build-as-workflow',
        data: {
          format: 'Snakefile',
          content: scene,
          repoRoot: 'jsbrittain/grapevne-modules',
          targets: ['touch'],
          args: '',
          backend: 'builtin',
          conda_backend: 'builtin',
          environment_variables: '',
          package_modules: false,
          workflow_alerts: {},
        },
      };
      const result = (await driver.executeScript(
        'return window.builderAPI.BuildAsWorkflow(arguments[0]).then((r) => ({ returncode: r.returncode }));',
        query,
      )) as { returncode: number };
      expect(result.returncode).toEqual(0);
    },
    ONE_MINUTE,
  );

  test(
    'builds and runs a multi-module v2 workflow',
    async () => {
      const scene = {
        schema_version: 2,
        nodes: [
          {
            id: 'touch',
            type: 'source',
            name: 'Touch',
            source: remoteSource('touch'),
            config: {},
          },
          {
            id: 'copy_run',
            type: 'module',
            name: 'Copy run',
            source: remoteSource('copy_run'),
            config: {},
          },
        ],
        edges: [
          {
            id: 'e0',
            source: 'touch',
            target: 'copy_run',
            sourceHandle: 'Out',
            targetHandle: 'in',
          },
        ],
        groups: [],
      };
      const query = {
        query: 'builder/build-and-run',
        data: {
          format: 'Snakefile',
          content: scene,
          repoRoot: 'jsbrittain/grapevne-modules',
          targets: ['copy_run'],
          args: '--cores 1',
          backend: 'builtin',
          conda_backend: 'builtin',
          environment_variables: '',
          package_modules: false,
          workflow_alerts: {},
        },
      };
      const result = (await driver.executeScript(
        'return window.builderAPI.BuildAndRun(arguments[0]).then((r) => ({ returncode: r.returncode, body: r.body }));',
        query,
      )) as { returncode: number; body: { workdir?: string } };
      expect(result.returncode).toEqual(0);
      expect(result.body.workdir).toBeTruthy();
      expect(
        fs.existsSync(path.join(result.body.workdir as string, 'results/copy_run/data.csv')),
      ).toBe(true);
    },
    2 * ONE_MINUTE,
  );
});
