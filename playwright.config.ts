import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  timeout: 60000,
  expect: { timeout: 15000 },
  workers: 1,
  projects: [
    { name: 'development', use: { baseURL: 'http://127.0.0.1:5179' } },
    { name: 'production', use: { baseURL: 'http://127.0.0.1:5180' } },
  ],
  use: {
    baseURL: 'http://127.0.0.1:5179',
    channel: process.env.SAECULA_BROWSER === 'chromium' ? undefined : 'chrome',
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
  },
  webServer: [{
    command: 'npm run dev -- --port 5179 --strictPort',
    url: 'http://127.0.0.1:5179',
    reuseExistingServer: false,
  }, {
    command: 'npm run preview -- --port 5180 --strictPort',
    url: 'http://127.0.0.1:5180',
    reuseExistingServer: false,
  }],
});
