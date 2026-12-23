import type { Page } from '@playwright/test'
import { FAMILY } from './family.ts'
import { expect } from './fixtures.ts'

/**
 * The whole thread is on the page and nothing will move it any more: the line needs the
 * answer of the worker, its events also the history file, and the button of its card,
 * above the line, one more answer. Only the first line of a grandparent has that button.
 */
export async function expectWholeThread(page: Page) {
  await expect(page.getByTestId('thread.line')).toBeVisible()
  await expect(page.getByTestId('thread.event').first()).toBeAttached()
  await expect(page.getByTestId('thread.share').getByRole('button')).toBeVisible()
}

/** Opens the first line of a grandparent, after the two files that it is made of have arrived. */
export async function openThread(page: Page, query = '') {
  const files = [/\/api\/v1\/trees\/[^/]+\/snapshot$/, /\/content\/history\/\w+\.json$/].map(
    (file) => page.waitForResponse(file)
  )
  await page.goto(`${FAMILY.path}/hilo${query}`)
  await Promise.all(files)
  await expectWholeThread(page)
}
