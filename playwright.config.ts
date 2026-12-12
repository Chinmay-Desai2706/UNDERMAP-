import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests run against an isolated stack: a throw-away in-memory
 * database (UNDERMAP_DB=memory) on separate ports, so they never touch the
 * developer's local data or a running `npm run dev`. The database starts empty;
 * tests/e2e/global-setup.ts performs first-run setup and creates the fixtures.
 */
import { E2E_API_PORT as API_PORT, E2E_WEB_PORT as WEB_PORT } from './tests/e2e/fixtures'

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  // outside the (OneDrive-synced) project folder: sync locks trace files while Playwright writes them
  outputDir: join(tmpdir(), 'undermap-e2e', 'results'),
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: join(tmpdir(), 'undermap-e2e', 'report') }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { ...devices['Desktop Chrome'], viewport: { width: 820, height: 1180 }, hasTouch: true }, testMatch: /responsive\.spec/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /responsive\.spec/ },
  ],
  webServer: [
    {
      command: 'npx tsx server/index.ts',
      url: `http://127.0.0.1:${API_PORT}/api/health`, // ready once migrations are applied (empty database)
      timeout: 240_000,
      reuseExistingServer: false,
      env: { API_PORT: String(API_PORT), UNDERMAP_DB: 'memory', UNDERMAP_JWT_SECRET: 'e2e-only-secret-not-for-production-use-0123456789' },
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      // --bypass-lock: allow running next to a developer's `npm run dev` (different port, separate API + DB)
      command: `npx vite --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${WEB_PORT}/login`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: { API_PORT: String(API_PORT) },
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
})
