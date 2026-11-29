import { defineConfig, devices } from '@playwright/test';

import { loadTestEnv, TEST_API_PORT, TEST_CLIENT_PORT } from './e2e/setup/test-env.js';

const isCI = Boolean(process.env.CI);

// Throws unless server/.env.test points at a separate *_test database (docs/testing.md).
const testEnv = loadTestEnv();

const clientUrl = `http://localhost:${TEST_CLIENT_PORT}`;
const apiUrl = `http://localhost:${TEST_API_PORT}`;

/**
 * E2E runs its own server and client on their own ports (4100 / 5174), never the dev
 * servers on 4000 / 5173, so a running `npm run dev` can't leak the dev database into a test.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  // Tests must be independent, so they may run in any order and in parallel.
  fullyParallel: true,
  forbidOnly: isCI,
  // Retries only absorb CI infrastructure hiccups; a test that needs one is reported as flaky.
  retries: isCI ? 1 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : [['list'], ['html']],
  globalSetup: './e2e/setup/global-setup.ts',
  use: {
    baseURL: clientUrl,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'api',
      command: 'npx tsx src/index.ts',
      cwd: './server',
      // Readiness probe: 401 counts as "up" for Playwright.
      url: `${apiUrl}/api/v1/auth/me`,
      env: { ...testEnv },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      name: 'client',
      command: `npx vite --port ${TEST_CLIENT_PORT} --strictPort`,
      cwd: './client',
      url: clientUrl,
      env: { API_PROXY_TARGET: apiUrl },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
