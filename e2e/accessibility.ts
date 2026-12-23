import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

/** No serious or critical axe violation on the page as it is now. */
export async function expectNoSeriousViolations(page: Page): Promise<void> {
  // Colours fade in; axe has to see the final ones.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished))
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  const serious = violations.filter(({ impact }) => impact === 'serious' || impact === 'critical')
  expect(serious.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([])
}

/** Nothing reaches past the right edge, even where the page itself does not scroll. */
export async function expectNoOverflow(page: Page, message: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready)
  const past = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((element) => !element.closest('.sr-only'))
      .filter((element) => element.getBoundingClientRect().right > innerWidth + 0.5)
      .map((element) => element.outerHTML.slice(0, 120))
  )
  expect(past, message).toEqual([])
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow, message).toBeLessThanOrEqual(0)
}

/** Everything that can be pressed is at least 44 by 44 pixels. */
export async function expectLargeTargets(page: Page): Promise<void> {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, a, input')]
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ element, box }) => `${box.width}x${box.height} ${element.textContent}`)
  )
  expect(small).toEqual([])
}
