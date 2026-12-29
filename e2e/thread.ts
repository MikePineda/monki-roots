import type { Page } from '@playwright/test'
import { FAMILY } from './family.ts'
import { expect } from './fixtures.ts'

/**
 * The whole thread is on the page and nothing will move it any more: the line needs the
 * answer of the worker, its events also the history file, and its card, which "Más
 * opciones" offers to share, one more answer. Only the first line of a grandparent has one.
 */
export async function expectWholeThread(page: Page) {
  await expect(page.getByTestId('thread.line')).toBeVisible()
  await expect(page.getByTestId('thread.event').first()).toBeAttached()
  await expect(page.getByTestId('moreOptions.open')).toBeVisible()
}

/**
 * Opens the first line of a grandparent, after the two files that it is made of have arrived.
 * The page folds the middle of a long one: here everybody is on it, unless the test asks.
 */
export async function openThread(page: Page, query = '?whole=1') {
  const files = [/\/api\/v1\/trees\/[^/]+\/snapshot$/, /\/content\/history\/\w+\.json$/].map(
    (file) => page.waitForResponse(file)
  )
  await page.goto(`${FAMILY.path}/tiempo/la-linea${query}`)
  await Promise.all(files)
  await expectWholeThread(page)
}
