import type { Page } from '@playwright/test'
import { expectLargeTargets, expectNoOverflow, expectNoSeriousViolations } from './accessibility.ts'
import { expect } from './fixtures.ts'
import { tabKey } from './keyboard.ts'

/** What a phone keeps for its notch and its home indicator. Only Chrome can be told. */
const NOTCH = { top: 44, bottom: 34, left: 0, right: 0 }

export async function enterWholeScreen(page: Page): Promise<void> {
  await page.getByTestId('stage.enter').click()
  await expect(page.getByTestId('stage.leave')).toBeFocused()
}

/** Everything that can be seen, by the drawing or the panel that it is in; "page" for the rest. */
const seenOutside = (page: Page, drawing: string) =>
  page.evaluate(
    (selector) =>
      [...document.querySelectorAll('body *')]
        .filter((element) => element.checkVisibility({ visibilityProperty: true }))
        .filter((element) => {
          const box = element.getBoundingClientRect()
          return box.width > 0 && box.height > 0
        })
        .filter((element) => !element.closest(`${selector}, rt-place-peek, rt-person-peek, dialog`))
        .map((element) => element.outerHTML.slice(0, 120)),
    drawing
  )

/**
 * The drawing has the whole screen and nothing of the page is left: not to the eye, nor to
 * the keyboard. The way out is large enough, inside the safe area, and Escape takes it.
 */
export async function expectWholeScreen(
  page: Page,
  { drawing, movableIn, browserName }: { drawing: string; movableIn?: string; browserName: string }
): Promise<void> {
  const stage = page.locator(drawing)
  const edges = async () => {
    const [box, screen] = [
      await stage.boundingBox(),
      await page.evaluate(() => ({ width: innerWidth, height: innerHeight })),
    ]
    return { ...box, right: box!.width - screen.width, foot: box!.height - screen.height }
  }
  await expect.poll(edges).toMatchObject({ x: 0, y: 0, right: 0, foot: 0 })
  expect(await seenOutside(page, drawing)).toEqual([])

  const devtools = browserName === 'chromium' ? await page.context().newCDPSession(page) : null
  await devtools?.send('Emulation.setSafeAreaInsetsOverride', { insets: NOTCH })
  const exit = page.getByTestId('stage.leave')
  const top = async () => (await exit.boundingBox())!.y
  await expect.poll(top).toBeGreaterThanOrEqual(devtools === null ? 0 : NOTCH.top)
  const { x, width, height } = (await exit.boundingBox())!
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
  expect(x + width).toBeLessThanOrEqual(await page.evaluate(() => innerWidth))
  // The drawing goes on under the notch.
  expect((await stage.boundingBox())!.y).toBe(0)
  await devtools?.send('Emulation.setSafeAreaInsetsOverride', { insets: {} })

  await expectNoOverflow(page, 'whole screen', { movableIn })
  await expectLargeTargets(page)
  await expectNoSeriousViolations(page)

  // Round and round: Tab only finds what is on the screen.
  for (let step = 0; step < 12; step++) {
    await page.keyboard.press(tabKey(browserName))
    const isLost = await page.evaluate((selector) => {
      const { activeElement } = document
      const isNowhere = activeElement === document.body || activeElement === null
      return !isNowhere && !activeElement.closest(`${selector}, rt-place-peek, rt-person-peek`)
    }, drawing)
    expect(isLost).toBe(false)
  }
}
