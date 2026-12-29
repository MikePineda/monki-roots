import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { closeMoreOptions } from '../family_tree.ts'
import { goTo, openMoreOptions } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import { enterWholeScreen, expectWholeScreen } from '../whole_screen.ts'

const SKY = `${FAMILY.path}/mi-gente/cielo`

const chart = (page: Page) => page.getByTestId('sky.stars')
/** Without the row of buttons that a phone has under it. */
const stage = (page: Page) => chart(page).locator('[data-star-stage]')
const chosen = (page: Page) => page.getByTestId('sky.peek')
const scale = async (page: Page) => Number(await chart(page).getAttribute('data-scale'))

/** Different colours on the canvas: an empty one has a single one. */
const inks = (page: Page) =>
  chart(page)
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
      const seen = new Set<number>()
      for (let at = 0; at < data.length; at += 4) {
        seen.add((data[at] << 24) | (data[at + 1] << 16) | (data[at + 2] << 8) | data[at + 3])
      }
      return seen.size
    })

async function openSky(page: Page, query = '') {
  await page.goto(`${SKY}${query}`)
  await expect(chart(page)).toBeVisible()
  await expect.poll(() => inks(page)).toBeGreaterThan(10)
}

/**
 * The pole is in the middle, and from there the steps lead to any star. A great-grandfather
 * is far enough from it for a second tap not to be a double one.
 */
async function chooseGreatGrandfather(page: Page) {
  const { width, height } = (await stage(page).boundingBox())!
  await stage(page).tap({ position: { x: width / 2, y: height / 2 } })
  await expect(chosen(page)).toContainText('Eres tú.')
  for (const relation of ['Es tu padre.', 'Es tu abuelo paterno.', 'Es tu bisabuelo']) {
    await page.getByTestId('sky.step.father').click()
    await expect(chosen(page)).toContainText(relation)
  }
}

/** What has to be on each view before it is looked at. */
const VIEWS: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'sky', open: (page) => openSky(page) },
  {
    name: 'selected star',
    open: async (page) => {
      await openSky(page)
      const { width, height } = (await stage(page).boundingBox())!
      await stage(page).tap({ position: { x: width / 2, y: height / 2 } })
      await page.getByTestId('sky.step.father').click()
      await expect(page.getByTestId('sky.step.child')).toBeEnabled()
    },
  },
  {
    name: 'options',
    open: async (page) => {
      await openSky(page)
      await openMoreOptions(page)
      await expect(page.getByTestId('sky.view')).toBeVisible()
    },
  },
  {
    name: 'table',
    open: async (page) => {
      await page.goto(`${SKY}?look=table&open=1`)
      await expect(page.getByTestId('sky.row').first()).toBeVisible()
    },
  },
]

test.describe('J14 the star chart', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_taps_a_star_meets_the_person_and_reads_the_table', async ({ page }) => {
    await page.goto(FAMILY.path)
    await goTo(page, 'people', 'sky')
    await expect(page).toHaveURL(new RegExp(`${SKY}$`))
    await expect(page).toHaveTitle(`Carta celeste · ${FAMILY.name}`)
    await expect.poll(() => inks(page)).toBeGreaterThan(10)

    await chooseGreatGrandfather(page)
    // Where the ring is, there is the star.
    const [x, y] = (await chart(page).getAttribute('data-selected-at'))!.split(' ').map(Number)
    const ancestor = (await chosen(page).getByRole('heading').textContent())!.trim()
    await page.getByTestId('peek.close').click()
    await expect(chosen(page)).toHaveCount(0)
    await stage(page).tap({ position: { x, y } })
    await expect(chosen(page).getByRole('heading')).toHaveText(ancestor)
    await expect(page.getByTestId('sky.peek.page')).toBeInViewport()
    await expect(page).toHaveURL(new RegExp(`${SKY}$`))
    await page.getByTestId('sky.peek.page').click()
    await expect(page.getByTestId('person.header')).toContainText(ancestor)
    await page.getByTestId('back').click()

    await openMoreOptions(page)
    await page.getByTestId('sky.view.table').click()
    await closeMoreOptions(page)
    const groups = page.getByTestId('sky.group')
    await expect(groups.first()).toContainText('Tú, tus papás y tus abuelos')
    await groups.nth(1).click()
    await expect(groups.nth(1)).toHaveAttribute('aria-expanded', 'true')
    const row = page.getByTestId('sky.row').first()
    await expect(row).toContainText('Gen. 3')
    await row.click()
    await expect(page.getByTestId('person.header')).toBeVisible()
    await page.getByTestId('back').click()
    // The same constellation is still open.
    await expect(page).toHaveURL(new RegExp(`${SKY}\\?look=table&open=1$`))
    await expect(row).toBeVisible()
  })

  test('test_two_fingers_a_double_tap_and_the_buttons_enlarge_the_sky', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Two fingers need the DevTools protocol of Chrome')
    await openSky(page)
    // Under the head of the page and its tabs, the middle of the sky can be below the fold.
    await stage(page).scrollIntoViewIfNeeded()
    const box = (await stage(page).boundingBox())!
    const y = box.y + box.height / 2
    const middle = box.x + box.width / 2
    const devtools = await page.context().newCDPSession(page)
    const fingers = (type: 'touchStart' | 'touchMove' | 'touchEnd', apart?: number) =>
      devtools.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          apart === undefined
            ? []
            : [
                { x: middle - apart, y, id: 1 },
                { x: middle + apart, y, id: 2 },
              ],
      })
    await fingers('touchStart', 30)
    for (const apart of [45, 60, 75, 90]) await fingers('touchMove', apart)
    await fingers('touchEnd')
    await expect.poll(() => scale(page)).toBeGreaterThan(2)

    await page.getByTestId('stars.whole').click()
    await expect.poll(() => scale(page)).toBe(1)
    await page.getByTestId('stars.zoomIn').click()
    await expect.poll(() => scale(page)).toBe(2)
    await page.getByTestId('stars.whole').click()
    await page.touchscreen.tap(middle + 40, y + 60)
    await page.touchscreen.tap(middle + 40, y + 60)
    await expect.poll(() => scale(page)).toBeGreaterThan(2)
  })

  test('test_a_finger_still_scrolls_the_page_over_the_whole_sky', async ({ page }) => {
    await openSky(page)
    await expect(stage(page)).toHaveCSS('touch-action', 'pan-y')
    await page.getByTestId('stars.zoomIn').click()
    await expect(stage(page)).toHaveCSS('touch-action', 'none')
  })

  for (const theme of THEMES) {
    test(`test_the_sky_over_the_whole_screen_has_nothing_of_the_page_${theme}`, async ({
      page,
      browserName,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await prefer(page, 'es', theme)
      await openSky(page)
      await enterWholeScreen(page)
      await expectWholeScreen(page, { drawing: '[data-testid="sky.stars"]', browserName })
      await expect.poll(() => inks(page)).toBeGreaterThan(10)
      await page.getByTestId('stage.leave').click()
      await expect(page.getByTestId('stage.enter')).toBeFocused()
      await expect(page.getByRole('navigation').last()).toBeVisible()
    })
  }

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`test_the_star_chart_fits_and_is_accessible_${language}_${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 740 })
        await prefer(page, language, theme)
        for (const { name, open } of VIEWS) {
          await test.step(name, async () => {
            await open(page)
            await expect(page.locator('html')).toHaveAttribute('lang', language)
            await expectNoOverflow(page, name)
            await expectLargeTargets(page)
            await expectNoSeriousViolations(page)
          })
        }
      })
    }
  }

  test('test_the_star_chart_at_200_percent_still_fits', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const { name, open } of VIEWS) {
      await open(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, name)
    }
  })
})
