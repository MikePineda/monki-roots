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

const FAN = `${FAMILY.path}/mi-gente/abanico`
const COLOURS = ['grandparent', 'country', 'century', 'longevity', 'completeness']

const sector = (page: Page, position: number) => page.locator(`[data-position="${position}"]`)
const chosen = (page: Page) => page.getByTestId('fan.peek')
/** A phone reads the list one generation at a time: every row of all of them. */
async function countEverybody(page: Page): Promise<number> {
  const rows = page.getByTestId('people.row')
  const shown = page.getByTestId('people.generation')
  let count = 0
  for (let generation = 0; generation <= 7; generation++) {
    await page.goto(`${page.url().replace(/&gen=\d/, '')}&gen=${generation}`)
    await expect(shown).toBeVisible()
    count += await rows.count()
  }
  return count
}
const scale = (page: Page) =>
  page
    .getByTestId('fan.chart')
    .locator('svg[role="img"] > g')
    .evaluate((drawing: SVGGElement) => Number(/scale\((.+)\)/.exec(drawing.style.transform)?.[1]))

async function openFan(page: Page, query = '') {
  await page.goto(`${FAN}${query}`)
  await expect(sector(page, 4)).toBeVisible()
}

/** What has to be on each view before it is looked at. */
const VIEWS: { name: string; open: (page: Page) => Promise<void> }[] = [
  ...COLOURS.map((colour) => ({
    name: `by ${colour}`,
    open: (page: Page) => openFan(page, `?colour=${colour}`),
  })),
  {
    name: 'selected ancestor',
    open: async (page) => {
      await openFan(page, '?place=4')
      await expect(chosen(page)).toBeVisible()
    },
  },
  {
    name: 'colours',
    open: async (page) => {
      await openFan(page)
      await openMoreOptions(page)
      await page.getByTestId('fan.colourBy').click()
      await expect(page.getByRole('dialog')).toBeVisible()
    },
  },
  {
    name: 'options',
    open: async (page) => {
      await openFan(page, '?colour=country')
      await openMoreOptions(page)
      await expect(page.getByTestId('fan.legend')).toBeVisible()
    },
  },
  {
    name: 'table',
    open: async (page) => {
      await page.goto(`${FAN}?look=table`)
      await expect(page.getByTestId('people.row').first()).toBeVisible()
    },
  },
  {
    name: 'unknown centre',
    open: async (page) => {
      await page.goto(`${FAN}/nobody`)
      await expect(page.getByTestId('fan.unknown')).toBeVisible()
    },
  },
]

test.describe('J04 the fan', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_walks_the_fan_and_comes_back_to_themselves', async ({ page }) => {
    await page.goto(FAMILY.path)
    await goTo(page, 'people', 'fan')
    await expect(page).toHaveTitle(`Abanico · ${FAMILY.name}`)

    await sector(page, 4).tap()
    await expect(chosen(page)).toContainText('Es tu abuelo paterno.')
    await expect(page.getByTestId('fan.peek.page')).toBeInViewport()
    await expect(page.locator('[data-selected]')).toHaveCount(1)
    const grandfather = await chosen(page).getByRole('heading').textContent()
    await sector(page, 8).tap()
    await expect(chosen(page)).toContainText('Es tu bisabuelo')
    await expect(page).toHaveURL(new RegExp(`${FAN}\\?place=8$`))
    await sector(page, 4).tap()
    await expect(chosen(page).getByRole('heading')).toHaveText(grandfather!)

    await page.getByTestId('fan.peek.centre').click()
    await expect(page.getByTestId('fan.centre')).toContainText(grandfather!.trim())
    await expect(chosen(page)).toHaveCount(0)

    await openMoreOptions(page)
    await page.getByTestId('fan.colourBy').click()
    await page.getByTestId('fan.colour.century').click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await openMoreOptions(page)
    await expect(page.getByTestId('fan.legend')).toContainText('Siglo')

    const drawn = await page.locator('path[data-position]').count()
    await page.getByTestId('fan.view.table').click()
    // The centre is a row too.
    await closeMoreOptions(page)
    await expect(page.getByTestId('fan.table')).toContainText('Siglo')
    expect(await countEverybody(page)).toBe(drawn + 1)

    await page.getByTestId('fan.centre').getByRole('button').click()
    await expect(page.getByTestId('fan.centre')).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(`${FAN}\\?colour=century&look=table&gen=7$`))
    await page.goBack()
    await expect(page.getByTestId('fan.centre')).toBeVisible()
  })

  test('test_one_country_is_highlighted_at_a_time', async ({ page }) => {
    await openFan(page, '?colour=country')
    await openMoreOptions(page)
    const countries = page.getByTestId('fan.legend.choice')
    const marked = page.locator('path[data-tone^="marked"]')
    await expect(countries.first()).toContainText('México')
    await expect(countries.first()).toHaveAttribute('aria-pressed', 'true')
    const before = await marked.count()
    expect(before).toBeGreaterThan(0)

    await countries.nth(1).click()

    await expect(countries.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await expect(countries.first()).toHaveAttribute('aria-pressed', 'false')
    await expect.poll(() => marked.count()).not.toBe(before)
  })

  test('test_the_selected_person_stays_in_sight_above_the_navigation', async ({ page }) => {
    for (const height of [640, 844]) {
      await page.setViewportSize({ width: 360, height })
      await openFan(page, '?place=4')
      await expect(chosen(page)).toBeVisible()
      const bottom = (box: { y: number; height: number } | null) => box!.y + box!.height
      const top = (await page.getByRole('navigation').last().boundingBox())!.y

      // In a low window the page scrolls to where the whole sheet fits.
      await expect
        .poll(async () => bottom(await chosen(page).boundingBox()))
        .toBeLessThanOrEqual(top + 1)
    }
  })

  test('test_whoever_is_drawn_low_is_brought_above_the_sheet_about_them', async ({ page }) => {
    await openFan(page)
    for (const position of [6, 7, 4]) {
      await sector(page, position).tap()
      await expect(chosen(page)).toBeVisible()
      await expect
        .poll(async () => {
          const [mark, sheet, line] = await Promise.all([
            page.locator('[data-selected]').boundingBox(),
            chosen(page).boundingBox(),
            page.getByRole('banner').boundingBox(),
          ])
          return mark!.y + mark!.height <= sheet!.y && mark!.y >= line!.y + line!.height
        })
        .toBe(true)
    }
  })

  test('test_two_fingers_and_the_buttons_enlarge_the_fan', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Two fingers need the DevTools protocol of Chrome')
    await openFan(page)
    const box = (await page.getByTestId('fan.chart').boundingBox())!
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
    await fingers('touchStart', 40)
    for (const apart of [50, 60, 70, 80]) await fingers('touchMove', apart)
    await fingers('touchEnd')

    await expect.poll(() => scale(page)).toBeCloseTo(2, 1)
    // The end of a pinch is no tap.
    await expect(chosen(page)).toHaveCount(0)
    await page.getByTestId('fan.zoomIn').click()
    await expect.poll(() => scale(page)).toBeGreaterThan(3)
    await page.getByTestId('fan.reset').click()
    await expect.poll(() => scale(page)).toBe(1)
  })

  test('test_the_keyboard_walks_the_fan', async ({ page }) => {
    await openFan(page)
    await page.getByRole('application').focus()
    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowRight']) await page.keyboard.press(key)
    await expect(chosen(page)).toContainText('Es tu madre.')
    await page.keyboard.press('Enter')

    await expect(page.getByTestId('person.header')).toContainText('Es tu madre.')
    await page.getByTestId('person.fan').click()
    await expect(page.getByTestId('fan.centre')).toBeVisible()
  })

  for (const theme of THEMES) {
    test(`test_the_fan_over_the_whole_screen_has_nothing_of_the_page_${theme}`, async ({
      page,
      browserName,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await prefer(page, 'es', theme)
      await openFan(page, '?place=4&colour=century')
      await expect(chosen(page)).toBeVisible()
      await enterWholeScreen(page)
      await expectWholeScreen(page, { drawing: '[data-testid="fan.chart"]', browserName })
      await expect(chosen(page)).toBeVisible()
      await page.getByTestId('stage.leave').click()
      await expect(page.getByTestId('stage.enter')).toBeFocused()
      await expect(page.getByRole('navigation').last()).toBeVisible()
    })
  }

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`test_the_fan_fits_and_is_accessible_${language}_${theme}`, async ({ page }) => {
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

  test('test_the_fan_at_200_percent_still_fits', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const { name, open } of VIEWS) {
      await open(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, name)
    }
  })
})
