import { defineConfig, devices } from '@playwright/test';
import { API_URL, WEB_SECRET, WEB_URL } from './e2e/environment';

// Tests production builds of both apps on their own ports. The API wipes `velora_test`, so
// don't run this together with the API's tests. It also leaves a build in `.next` that talks
// to the test API: build again before using `npm start`.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: WEB_URL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'setup', testMatch: 'global.setup.ts' },
    {
      name: 'mobile',
      dependencies: ['setup'],
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
    {
      name: 'desktop',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      command: 'npm run build && node test/start-e2e.js',
      cwd: '../velora-api',
      url: `${API_URL}/health`,
      env: { E2E_WEB_URL: WEB_URL, PORT: new URL(API_URL).port },
      timeout: 180_000,
    },
    {
      command: 'npm run build && node server.js', // the startup file on Plesk
      url: `${WEB_URL}/faq`,
      env: {
        PORT: new URL(WEB_URL).port,
        NEXT_PUBLIC_SITE_URL: WEB_URL,
        NEXT_PUBLIC_API_URL: API_URL,
        REVALIDATE_SECRET: WEB_SECRET,
      },
      timeout: 300_000,
    },
  ],
});
