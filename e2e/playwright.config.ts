import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

/**
 * E2E suite against the real stack: the production build of the API
 * (apps/api/build) serving the production build of the web app, on a
 * throwaway SQLite file with one invented family. scripts/e2e.sh (`npm run
 * e2e`) prepares it and exports PORT, KIT_PORT and DB_PATH. The kit page is in no production build:
 * kit.spec.ts opens it on the web development server.
 *
 * Two sizes of screen: the journeys run on a phone (`mobile-chromium`), and the ones named
 * `desktop-*.spec.ts` in a window of 1440 by 900 (`desktop-chromium`).
 */
if (!process.env.PORT || !process.env.KIT_PORT || !process.env.DB_PATH) {
  throw new Error(
    'Run the suite through scripts/e2e.sh (`npm run e2e`): PORT, KIT_PORT or DB_PATH is not set.'
  )
}
const baseURL = `http://127.0.0.1:${process.env.PORT}`
const kitURL = `http://127.0.0.1:${process.env.KIT_PORT}`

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

/**
 * The journeys of a desktop, which the phone projects leave alone: a window of 1440 by 900
 * with a mouse, not a phone made wider.
 */
const DESKTOP_JOURNEYS = /desktop-.*\.spec\.ts$/

/**
 * A headless Chrome hides its scroll bars. On a desktop the classic one takes about 15px of
 * the window wherever the system draws it, and a page has to fit beside it: the desktop
 * project lets the browser draw it.
 */
const desktopLaunch = {
  ...chromiumLaunch,
  launchOptions: {
    ...('launchOptions' in chromiumLaunch ? chromiumLaunch.launchOptions : {}),
    ignoreDefaultArgs: ['--hide-scrollbars'],
  },
}

/**
 * How long a step may take, and a whole test, before the suite gives up. Neither says
 * anything about the speed of the app: a busy laptop or a small runner needs more than
 * Playwright's 5 and 30 seconds to open a page and draw a card, and a step that is done
 * goes on at once. A test that needs longer than this for one step is waiting for
 * something that is not coming.
 */
const STEP_LIMIT_MS = 20_000
const TEST_LIMIT_MS = 120_000

export default defineConfig({
  testDir: './tests',
  timeout: TEST_LIMIT_MS,
  expect: { timeout: STEP_LIMIT_MS },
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
    { name: 'unlock', testMatch: 'unlock.setup.ts' },
    {
      name: 'mobile-chromium',
      dependencies: ['unlock'],
      testIgnore: DESKTOP_JOURNEYS,
      use: { ...devices['Pixel 7'], ...chromiumLaunch },
    },
    {
      name: 'desktop-chromium',
      dependencies: ['unlock'],
      testMatch: DESKTOP_JOURNEYS,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        ...desktopLaunch,
      },
    },
    // WebKit needs Playwright's own build: CI opts in. Its service worker would
    // hide the requests of the page from the fixtures.
    ...(process.env.E2E_WEBKIT === '1'
      ? [
          {
            name: 'mobile-webkit',
            dependencies: ['unlock'],
            testIgnore: DESKTOP_JOURNEYS,
            use: { ...devices['iPhone 14'], serviceWorkers: 'block' as const },
          },
        ]
      : []),
  ],
  webServer: [
    {
      command: 'node bin/server.js',
      cwd: fileURLToPath(new URL('../apps/api/build', import.meta.url)),
      url: `${baseURL}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: `npx --no-install ng serve --host 127.0.0.1 --port ${process.env.KIT_PORT} --watch=false --live-reload=false`,
      cwd: fileURLToPath(new URL('../apps/web', import.meta.url)),
      // The Angular CLI prefers PORT, which is the API's here, over --port.
      env: { PORT: process.env.KIT_PORT },
      url: kitURL,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
})
