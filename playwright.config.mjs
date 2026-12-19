import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./browser-tests', outputDir:'./test-results', timeout:45_000,
  expect:{timeout:6000}, workers:1, fullyParallel:false, forbidOnly:!!process.env.CI,
  reporter:[['list'],['json',{outputFile:'playwright-report/results.json'}],['html',{open:'never'}]],
  use:{ browserName:'chromium', headless:true, trace:'retain-on-failure', screenshot:'only-on-failure',
    launchOptions:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?
      {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE} : {} },
});
