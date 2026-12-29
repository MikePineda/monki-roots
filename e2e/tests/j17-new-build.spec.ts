import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { goTo, wayBackToYourself, whoLooks } from '../navigation.ts'
import { LANGUAGES, THEMES } from '../preferences.ts'
import { deploySecondBuild, isSecondBuild } from '../second-build.ts'

/**
 * Opens the app as on a later visit: its service worker is in control and has all of the
 * first build. A deploy in the middle of the first download would break that one instead.
 */
async function openInstalled(page: Page, path: string) {
  await page.goto(path)
  await expect
    .poll(() =>
      page.evaluate(async () => {
        if (navigator.serviceWorker.controller === null) return false
        const { assetGroups } = await (await fetch('/ngsw.json?ngsw-bypass')).json()
        const { urls } = assetGroups.find(({ name }: { name: string }) => name === 'app')
        const saved = await Promise.all(urls.map((url: string) => caches.match(url)))
        return saved.every((response) => response !== undefined)
      })
    )
    .toBe(true)
}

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
})
