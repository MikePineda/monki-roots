import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'

test.describe('J07 an app older than the tree', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_tree_from_the_future_is_told_apart_from_a_failure', async ({ page }) => {
    await page.route('**/api/v1/trees/*/snapshot', async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, json: { ...(await response.json()), v: 99 } })
    })
    await page.goto(FAMILY.path)

    // The real service worker answers that there is nothing newer.
    await expect(page.getByTestId('tree.oldApp')).toBeVisible({ timeout: 25_000 })
    await expect(page.getByTestId('tree.failed')).toBeHidden()

    await page.unrouteAll()
    await page.getByTestId('tree.oldApp').getByRole('button').click()
    await expect(page.getByTestId('cover.tree')).toBeVisible()
  })
})
