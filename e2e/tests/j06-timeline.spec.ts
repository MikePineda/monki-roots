import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { addressOf, branch, goTo, openMoreOptions } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

const TIMELINE = `${FAMILY.path}/tiempo/quien-vivia`

const alive = (page: Page) => page.getByTestId('timeline.alive')
const count = (page: Page) => page.getByTestId('timeline.count')
const slider = (page: Page) => page.getByRole('slider')

async function openTimeline(page: Page, query = '?year=1750') {
  await page.goto(`${TIMELINE}${query}`)
  await expect(count(page)).toBeVisible()
  await expect(page.getByTestId('timeline.events')).toBeVisible()
  await expect(page.getByTestId('life.bar').first()).toBeVisible()
}

async function asTable(page: Page, chart: string) {
  await openTimeline(page)
  await openMoreOptions(page)
  await page.getByTestId('charts.asTable').click()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId(chart).getByRole('table')).toBeVisible()
}

/** What has to be on each view before it is looked at. */
const VIEWS: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'timeline', open: (page) => openTimeline(page) },
  {
    name: 'timeline with a whole line and a year before the common era',
    open: async (page) => {
      await page.goto(`${TIMELINE}?year=-20&whole=1`)
      await expect(count(page)).toBeVisible()
      await expect(page.getByTestId('life.bar').nth(45)).toBeVisible()
    },
  },
  { name: 'periods as a table', open: (page) => asTable(page, 'timeline.periods') },
  { name: 'lives as a table', open: (page) => asTable(page, 'timeline.line') },
  {
    name: 'a year that cannot be',
    open: async (page) => {
      await openTimeline(page)
      await openMoreOptions(page)
      await page.getByTestId('timeline.field').getByRole('textbox').fill('0')
      await page.getByTestId('timeline.field').getByRole('button').click()
      await expect(page.getByTestId('timeline.field')).toContainText(
        /El año 0 no existe|There is no year 0/
      )
    },
  },
]

test.describe('J06 the timeline', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_travels_through_the_years_of_the_family', async ({ page }) => {
    await page.goto(FAMILY.path)
    await goTo(page, 'time', 'timeline')
    await expect(page).toHaveURL(new RegExp(`${TIMELINE}$`))
    await expect(page).toHaveTitle(`Línea del tiempo · ${FAMILY.name}`)

    await slider(page).fill('1760')
    await expect(count(page)).toContainText('En 1760 vivían')
    await page.getByRole('button', { name: '10 años antes', exact: true }).click()
    await expect(count(page)).toContainText('En 1750 vivían')
    await expect(page).toHaveURL(new RegExp(`${TIMELINE}\\?year=1750$`))

    await expect(alive(page)).toHaveCount(6)
    await page.getByTestId('timeline.more').click()
    await expect(alive(page)).toHaveCount(50)
    await page.getByTestId('timeline.more').click()
    await expect.poll(() => alive(page).count()).toBeGreaterThan(50)
    const open = await alive(page).count()
    const someone = alive(page).nth(52)
    await someone.click()
    await expect(page.getByTestId('person.header')).toBeVisible()
    await page.getByTestId('back').click()
    await expect(alive(page)).toHaveCount(open)
    await expect(someone).toBeInViewport()

    const period = page.getByTestId('period.bar').nth(4)
    await period.click()
    await expect(period).toHaveAttribute('aria-pressed', 'true')
    await expect(slider(page)).not.toHaveValue('1750')
    const year = await slider(page).inputValue()
    await expect(count(page)).toContainText(year)
    await expect(page).toHaveURL(new RegExp(`year=${year}$`))
    await page.getByTestId('timeline.toYear').click()
    await expect(count(page)).toBeFocused()
    await expect(count(page)).toBeInViewport()

    const line = page.getByTestId('timeline.line').getByRole('heading').first()
    const before = await line.textContent()
    await (await branch(page, 'timeline.grandparent', 'mothersFather')).click()
    await expect(line).not.toHaveText(before!)
    await expect(page).toHaveURL(/grandparent=3/)

    // All those years were one step of the history: the page before is the tab it came from.
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`${addressOf('time', 'thread')}$`))
  })

  test('test_the_year_moves_with_the_keyboard_and_is_said_in_words', async ({ page }) => {
    await openTimeline(page, '?year=1')
    await slider(page).focus()
    await page.keyboard.press('ArrowLeft')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', /^1\sa\.\sC\.$/)
    await expect(page).toHaveURL(/year=-1$/)
  })

  test('test_the_lives_of_a_long_line_are_readable_on_a_phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await openTimeline(page, '?year=1750&whole=1')
    const rows = page.getByTestId('life.bar')
    await expect(rows.nth(45)).toBeVisible()
    const sizes = await rows.evaluateAll((all) =>
      all.map((row) => {
        const { width, height } = row.getBoundingClientRect()
        return { width, height }
      })
    )

    // `life_blocks.ts` counts on this width for a life of 40 years to have 24 px.
    expect(Math.min(...sizes.map(({ width }) => width))).toBeGreaterThanOrEqual(294)
    // A name, a line of years and the bar are 61 px. A long name or long years take a second
    // line, as everywhere, and never a third.
    const heights = sizes.map(({ height }) => height).sort((one, other) => one - other)
    expect(heights[Math.floor(heights.length / 2)]).toBeLessThanOrEqual(61)
    expect(heights.at(-1)).toBeLessThanOrEqual(86)
  })

  // One test for each view: the page is long, and axe reads all of it.
  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      for (const { name, open } of VIEWS) {
        const spec = `test_the_timeline_fits_and_is_accessible_${language}_${theme}: ${name}`
        test(spec, async ({ page }) => {
          await page.setViewportSize({ width: 360, height: 740 })
          await prefer(page, language, theme)
          await open(page)
          await expect(page.locator('html')).toHaveAttribute('lang', language)
          await expectNoOverflow(page, name)
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        })
      }
    }
  }

  test('test_the_timeline_at_200_percent_still_fits', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const { name, open } of VIEWS) {
      await open(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, name)
    }
  })
})
