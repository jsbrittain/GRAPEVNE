import { By, until } from 'selenium-webdriver';

import * as webdriver from 'selenium-webdriver';
import * as chrome from 'selenium-webdriver/chrome';

import { RedirectConsoleLog } from './utils';

const ONE_MINUTE = 60 * 1000;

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
});
