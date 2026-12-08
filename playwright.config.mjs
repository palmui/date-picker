import { defineConfig } from '@playwright/test'

export default defineConfig({
  forbidOnly: !!process.env.CI,
  testDir: 'tests/browser',
  // Browser startup and fixture setup can contend for CPU with heap snapshots.
  // Keep assertion timeouts unchanged and cap runner parallelism in CI.
  timeout: 30_000,
  ...(process.env.CI ? { workers: 2 } : {}),
  use: {
    baseURL: 'http://127.0.0.1:5174',
    browserName: process.env.BROWSER ?? 'chromium',
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'npm run serve',
    url: 'http://127.0.0.1:5174/tests/browser/fixture.html',
    reuseExistingServer: !process.env.CI,
  },
})
