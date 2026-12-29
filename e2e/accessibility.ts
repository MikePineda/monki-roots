import AxeBuilder from '@axe-core/playwright'
import { expect, type Locator, type Page } from '@playwright/test'

/** No serious or critical axe violation on the page as it is now. */
export async function expectNoSeriousViolations(page: Page): Promise<void> {
  // Colours fade in; axe has to see the final ones. One that was cancelled is over as well.
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().map((animation) => animation.finished))
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  const serious = violations.filter(({ impact }) => impact === 'serious' || impact === 'critical')
  expect(serious.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([])
}

/**
 * Nothing reaches past the right edge, even where the page itself does not scroll.
 * `movableIn` selects a drawing that is larger than its frame on purpose, as a map is:
 * the frame has to fit, and what it cuts off does not count.
 */
export async function expectNoOverflow(
  page: Page,
  message: string,
  { movableIn }: { movableIn?: string } = {}
): Promise<void> {
  await page.evaluate(() => document.fonts.ready)
  const past = await page.evaluate(
    (frame) =>
      [...document.querySelectorAll('body *')]
        .filter((element) => !element.closest('.sr-only'))
        .filter((element) => !frame || !element.parentElement?.closest(frame))
        .filter((element) => element.getBoundingClientRect().right > innerWidth + 0.5)
        .map((element) => element.outerHTML.slice(0, 120)),
    movableIn
  )
  expect(past, message).toEqual([])
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow, message).toBeLessThanOrEqual(0)
}

/**
 * Everything that can be pressed is at least 44 by 44 pixels. The navigation of the other
 * size of screen is in the page and not displayed (the rail on a phone, the bar at the foot
 * on a desktop): what is not displayed cannot be pressed, and has no size to measure.
 */
export async function expectLargeTargets(page: Page): Promise<void> {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, a, input')]
      .filter((element) => element.checkVisibility())
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ element, box }) => `${box.width}x${box.height} ${element.textContent}`)
  )
  expect(small).toEqual([])
}

/** The words on screen inside some elements that take more than one line: cut in two. */
export async function cutWords(within: Locator): Promise<string[]> {
  return within.evaluateAll((all) =>
    all.flatMap((one) => {
      const cut: string[] = []
      const texts = document.createTreeWalker(one, NodeFilter.SHOW_TEXT)
      for (let text = texts.nextNode(); text !== null; text = texts.nextNode()) {
        // What only a screen reader has is in a box of one pixel.
        if ((text.parentElement?.getBoundingClientRect().width ?? 0) <= 1) continue
        // A range of years may break after its dash, as in any text.
        for (const word of text.textContent!.matchAll(/[^\s–]+–?|–/g)) {
          const range = document.createRange()
          range.setStart(text, word.index)
          range.setEnd(text, word.index + word[0].length)
          const lines = new Set([...range.getClientRects()].map(({ top }) => Math.round(top)))
          if (lines.size > 1) cut.push(word[0])
        }
      }
      return cut
    })
  )
}
