import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

/**
 * E2E suite against the real stack: the production build of the API
 * (apps/api/build) serving the production build of the web app, on a
 * throwaway SQLite file. scripts/e2e.sh (`npm run e2e`) prepares it and
 * exports PORT and DB_PATH.
 */
if (!process.env.PORT || !process.env.DB_PATH) {
  throw new Error(
    'Run the suite through scripts/e2e.sh (`npm run e2e`): PORT or DB_PATH is not set.'
  )
}
const baseURL = `http://127.0.0.1:${process.env.PORT}`

/** E2E_WORKERS as Playwright takes it: a count, or a share such as "50%". */
function workersFromEnv(value: string | undefined): number | string | undefined {
  if (!value) return undefined
  return value.endsWith('%') ? value : Number(value)
}

/** A Chrome already on the machine: cloud sessions cannot download Playwright's browsers. */
const chromePath = process.env.CHROME_PATH
const chromiumLaunch = chromePath
  ? { launchOptions: { executablePath: chromePath } }
  : { channel: 'chromium' }

export default defineConfig({
  testDir: './tests',
  workers: workersFromEnv(process.env.E2E_WORKERS),
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL,
    testIdAttribute: 'data-testid',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], ...chromiumLaunch } },
    // WebKit needs Playwright's own build: CI opts in.
    ...(process.env.E2E_WEBKIT === '1'
      ? [{ name: 'mobile-webkit', use: { ...devices['iPhone 14'] } }]
      : []),
  ],
  webServer: {
    command: 'node bin/server.js',
    cwd: fileURLToPath(new URL('../apps/api/build', import.meta.url)),
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
