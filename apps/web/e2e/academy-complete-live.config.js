import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'.',testMatch:'academy-complete-live.spec.js',workers:1,fullyParallel:false,
  timeout:300_000,expect:{timeout:15_000},
  use:{headless:true,serviceWorkers:'block',actionTimeout:15_000,navigationTimeout:20_000,launchOptions:{...(process.env.ACADEMY_TEST_CHROMIUM?{executablePath:process.env.ACADEMY_TEST_CHROMIUM}:{})},trace:'retain-on-failure',screenshot:'only-on-failure'},
  reporter:[['list'],['html',{outputFolder:'academy-complete-browser-report',open:'never'}]],
  outputDir:'academy-complete-browser-results',
});
