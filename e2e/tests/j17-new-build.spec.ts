import type { Page } from '@playwright/test'
import {
  cutWords,
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { goTo, shareAction, wayBackToYourself, whoLooks } from '../navigation.ts'
import { endOfThePage, isOnTop, openInstalled, openWithNews, scrollToTheEnd } from '../new-build.ts'
import { LANGUAGES, THEMES } from '../preferences.ts'
import { deploySecondBuild, isSecondBuild } from '../second-build.ts'

/** How many times the page was loaded from now on. */
function loadsOf(page: Page): () => number {
  let loads = 0
  page.on('domcontentloaded', () => loads++)
  return () => loads
}

test.describe('J17 a new build', () => {
  test.use({ storageState: UNLOCKED_STATE })
  test.skip(
    ({ browserName }) => browserName === 'webkit',
    'no service worker there (playwright.config.ts)'
  )

  // The service worker may still be asking for the new build when everything was checked.
  test.afterEach(({ context }) => context.unrouteAll({ behavior: 'ignoreErrors' }))

  test('test_a_reload_after_a_deploy_ends_in_the_new_build_with_everything_in_its_place', async ({
    page,
    context,
  }) => {
    await openInstalled(page, `${FAMILY.path}/tiempo/la-linea?grandparent=4&whole=1`)
    await page.getByTestId('thread.person').nth(5).getByRole('link').click()
    await page.getByTestId('person.seeAs').click()
    await expect(wayBackToYourself(page)).toBeVisible()
    await page.evaluate(() => {
      localStorage.setItem('monkiroots:language', 'en')
      localStorage.setItem('monkiroots:theme', 'dark')
    })
    const address = `${FAMILY.path}/tiempo/quien-vivia?year=1890`
    await page.goto(address)
    await expect(wayBackToYourself(page)).toBeVisible()
    const viewer = await whoLooks(page).textContent()
    expect(await isSecondBuild(page)).toBe(false)

    const deploy = await deploySecondBuild(context)
    const loads = loadsOf(page)
    await page.reload()

    await expect(page.locator('meta[name="second-build"]')).toBeAttached()
    await expect(page.getByTestId('timeline.count')).toBeVisible()
    await expect(whoLooks(page)).toHaveText(viewer!)
    await expect(wayBackToYourself(page)).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    expect(page.url()).toMatch(new RegExp(`${address.replace('?', '\\?')}$`))

    // The new build looks too, finds itself, and stays.
    await expect.poll(deploy.looks).toBeGreaterThan(1)
    await expect(page.getByTestId('newBuild.notice')).toHaveCount(0)
    expect(loads()).toBe(2)
  })

  test('test_a_page_in_use_says_it_and_the_next_screen_is_the_new_build', async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    // On the page that has the language and the theme: going to it would be a next screen.
    await openInstalled(page, `${FAMILY.path}/tu`)
    let arrive: () => void = () => undefined
    const before = new Promise<void>((resolve) => (arrive = resolve))
    await deploySecondBuild(context, { before })
    await page.reload()
    await expect(page.getByTestId('you.close')).toBeVisible()
    await page.keyboard.press('Shift')
    arrive()

    const notice = page.getByTestId('newBuild.notice')
    await expect(notice).toBeVisible()
    expect(await isSecondBuild(page)).toBe(false)
    for (const language of LANGUAGES) {
      for (const theme of THEMES) {
        await page.getByTestId(`you.language.${language}`).click()
        await page.getByTestId(`you.theme.${theme}`).click()
        await expect(notice).toContainText(
          language === 'es' ? 'Hay una versión nueva' : 'There is a new version'
        )
        await expectNoOverflow(page, `${language} ${theme}`)
        await expectLargeTargets(page)
        await expectNoSeriousViolations(page)
      }
    }

    const loads = loadsOf(page)
    // The first press is the next screen; the tab after it changes it inside the new build.
    await goTo(page, 'time', 'timeline')

    await expect(page.locator('meta[name="second-build"]')).toBeAttached()
    await expect(page.getByTestId('timeline.count')).toBeVisible()
    await expect(notice).toHaveCount(0)
    expect(page.url()).toMatch(/\/tiempo\/quien-vivia$/)
    expect(loads()).toBe(1)

    // The way back is still there: the tab it came from, and the page it was on before.
    await page.goBack()
    await expect(page.getByTestId('thread.person').first()).toBeVisible()
    await page.goBack()
    await expect(page.getByTestId('you.close')).toBeVisible()
  })

  test('test_the_button_takes_the_new_build_and_keeps_the_place', async ({ page, context }) => {
    await openInstalled(page, `${FAMILY.path}/tiempo/la-linea?whole=1`)
    let arrive: () => void = () => undefined
    const before = new Promise<void>((resolve) => (arrive = resolve))
    await deploySecondBuild(context, { before })
    await page.reload()
    await expect(page.getByTestId('thread.event').first()).toBeAttached()
    await page.keyboard.press('Shift')
    arrive()
    await expect(page.getByTestId('newBuild.take')).toBeVisible()
    await page.evaluate(() => scrollTo(0, 1500))
    // Not a click of the mouse, which would scroll to the button first.
    await page.getByTestId('newBuild.take').dispatchEvent('click')

    await expect(page.locator('meta[name="second-build"]')).toBeAttached()
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(1500)
  })

  test('test_on_a_phone_the_popup_stays_over_the_navigation_wherever_the_page_is_scrolled', async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const notice = await openWithNews(
      page,
      context,
      `${FAMILY.path}/tiempo/la-linea?whole=1`,
      page.getByTestId('thread.event').first()
    )
    const nav = page.locator('[data-region="nav"]')
    for (const go of [() => page.evaluate(() => scrollTo(0, 0)), () => scrollToTheEnd(page)]) {
      await go()
      await expect(notice).toBeInViewport({ ratio: 1 })
      await expect(nav).toBeInViewport({ ratio: 1 })
      const [box, bar] = [(await notice.boundingBox())!, (await nav.boundingBox())!]
      expect(box.y + box.height).toBeLessThanOrEqual(bar.y)
      expect(await isOnTop(notice)).toBe(true)
    }
    // At its end the page is whole above the popup.
    expect(await endOfThePage(page)).toBeLessThanOrEqual((await notice.boundingBox())!.y)
  })

  test('test_the_popup_fits_a_phone_of_320_px_with_text_at_200_percent', async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    const notice = await openWithNews(
      page,
      context,
      `${FAMILY.path}/tiempo/la-linea?whole=1`,
      page.getByTestId('thread.event').first()
    )
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    await page.evaluate(() => document.fonts.ready)

    await expect(notice).toBeInViewport({ ratio: 1 })
    const box = (await notice.boundingBox())!
    const line = (await page.locator('[data-region="top-line"]').boundingBox())!
    const nav = (await page.locator('[data-region="nav"]').boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(line.y + line.height)
    expect(box.y + box.height).toBeLessThanOrEqual(nav.y)
    for (const button of await notice.getByRole('button').all()) {
      const { width, height } = (await button.boundingBox())!
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
    }
    expect(await cutWords(notice)).toEqual([])
    const past = await notice.evaluate((element) => element.scrollWidth - element.clientWidth)
    expect(past).toBeLessThanOrEqual(0)
  })

  test('test_put_aside_the_popup_stays_away_and_the_build_still_arrives', async ({
    page,
    context,
  }) => {
    const notice = await openWithNews(
      page,
      context,
      `${FAMILY.path}/tiempo/la-linea`,
      page.getByTestId('thread.person').first()
    )
    await page.getByTestId('newBuild.notNow').click()
    await expect(notice).toHaveCount(0)
    expect(await isSecondBuild(page)).toBe(false)

    await goTo(page, 'home')
    await expect(page.locator('meta[name="second-build"]')).toBeAttached()
    await expect(notice).toHaveCount(0)
  })

  test('test_the_popup_gives_way_to_whoever_was_chosen_in_a_drawing', async ({ page, context }) => {
    const sector = page.locator('path[data-position="4"]')
    const notice = await openWithNews(page, context, `${FAMILY.path}/mi-gente/abanico`, sector)
    await sector.tap()
    await expect(page.getByTestId('fan.peek')).toBeVisible()
    await expect(notice).toBeHidden()
    await page.getByTestId('peek.close').click()
    await expect(notice).toBeVisible()
  })

  test('test_the_popup_is_under_an_open_sheet', async ({ page, context }) => {
    const notice = await openWithNews(
      page,
      context,
      `${FAMILY.path}/tiempo/la-linea`,
      page.getByTestId('thread.person').first()
    )
    await (await shareAction(page, 'thread.share')).click()
    await expect(page.locator('dialog[open]')).toBeVisible()
    expect(await isOnTop(notice)).toBe(false)
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    expect(await isOnTop(notice)).toBe(true)
  })
})
