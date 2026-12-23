import type { Route } from '@playwright/test'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'

const SNAPSHOT = '**/api/v1/trees/*/snapshot'

/** The tree, in a format that no build knows yet. */
async function fromTheFuture(route: Route) {
  const { 'if-none-match': _, ...headers } = route.request().headers()
  const response = await route.fetch({ headers })
  await route.fulfill({ response, json: { ...(await response.json()), v: 99 } })
}

test.describe('J07 an app older than the tree', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test.describe('without a service worker', () => {
    // It could take the page over before the tree is asked for, and hide the request.
    test.use({ serviceWorkers: 'block' })

    test('test_a_tree_from_the_future_is_told_apart_from_a_failure', async ({ page }) => {
      await page.route(SNAPSHOT, fromTheFuture)
      await page.goto(FAMILY.path)

      await expect(page.getByTestId('tree.oldApp')).toBeVisible({ timeout: 10_000 })
      await expect(page.getByTestId('tree.failed')).toBeHidden()

      await page.unroute(SNAPSHOT)
      await page.getByTestId('tree.oldApp').getByRole('button').click()
      await expect(page.getByTestId('cover.tree')).toBeVisible()
    })
  })

  test('test_the_service_worker_is_asked_and_the_saved_tree_stays', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'no service worker there (playwright.config.ts)')
    await page.goto(FAMILY.path)
    await expect(page.getByTestId('cover.tree')).toBeVisible()
    const isControlled = () => page.evaluate(() => navigator.serviceWorker.controller !== null)
    await expect.poll(isControlled, { timeout: 15_000 }).toBe(true)

    // The requests of a controlled page belong to its service worker.
    await context.route(SNAPSHOT, fromTheFuture)
    await page.reload()

    await expect(page.getByTestId('tree.oldAppNotice')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('cover.tree')).toBeVisible()
  })
})
