import { expectNoOverflow, expectNoSeriousViolations } from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { endOfThePage, isOnTop, openWithNews, scrollToTheEnd } from '../new-build.ts'

/** The popup of a new build in a window of 1440 by 900. What it does is in j17. */
test.describe('J17 a new build on a desktop', () => {
  test.use({ storageState: UNLOCKED_STATE })
  test.afterEach(({ context }) => context.unrouteAll({ behavior: 'ignoreErrors' }))

  test('test_the_popup_stays_in_the_right_corner_beside_the_rail_and_under_the_search', async ({
    page,
    context,
  }) => {
    const notice = await openWithNews(
      page,
      context,
      `${FAMILY.path}/tiempo/la-linea?whole=1`,
      page.getByTestId('thread.event').first()
    )
    const width = await page.evaluate(() => document.documentElement.clientWidth)
    const rail = (await page.locator('[data-region="rail"]').boundingBox())!
    for (const go of [() => page.evaluate(() => scrollTo(0, 0)), () => scrollToTheEnd(page)]) {
      await go()
      await expect(notice).toBeInViewport({ ratio: 1 })
      const box = (await notice.boundingBox())!
      expect(box.x).toBeGreaterThan(width / 2)
      expect(box.x).toBeGreaterThanOrEqual(rail.x + rail.width)
      expect(900 - (box.y + box.height)).toBeLessThanOrEqual(32)
      expect(await isOnTop(notice)).toBe(true)
    }
    expect(await endOfThePage(page)).toBeLessThanOrEqual((await notice.boundingBox())!.y)
    await expectNoOverflow(page, 'with the popup')
    await expectNoSeriousViolations(page)

    // The top line, with what hangs from it, is over the popup.
    const layers = await page.evaluate(() => {
      const level = (element: Element) => Number(getComputedStyle(element).zIndex)
      const news = document.querySelector('[data-testid="newBuild.notice"]')!
      return {
        line: level(document.querySelector('rt-app-frame header')!),
        news: level(news.closest('.sticky')!),
      }
    })
    expect(layers.line).toBeGreaterThan(layers.news)
  })

  test('test_the_keyboard_reaches_the_popup_which_never_took_the_focus', async ({
    page,
    context,
  }) => {
    await openWithNews(page, context, FAMILY.path, page.getByTestId('cover.fact'))
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)

    // The last two stops of the page.
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByTestId('newBuild.notNow')).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByTestId('newBuild.take')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('meta[name="second-build"]')).toBeAttached()
  })
})
