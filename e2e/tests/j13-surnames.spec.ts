import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { addressOf, goTo, openMoreOptions } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

const SURNAMES = `${FAMILY.path}/apellidos`

const ranked = (page: Page) => page.getByTestId('surnames.ranked')
const field = (page: Page) => page.getByTestId('surnames.field').locator('input')

/** One tab of the surnames, and what has to be on it before it is looked at. */
async function openSurnames(page: Page, address: string, ready: string) {
  await page.goto(`${SURNAMES}${address}`)
  await expect(page.getByTestId(ready).first()).toBeVisible()
}

/** What has to be on each view before it is looked at. */
const VIEWS: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'surnames', open: (page) => openSurnames(page, '', 'surnames.inOrder') },
  { name: '64 of them', open: (page) => openSurnames(page, '?count=64', 'surnames.inOrder') },
  {
    name: 'how far back, with a line open',
    open: async (page) => {
      await openSurnames(page, '/hasta-donde-llegan', 'surnames.thread')
      await page.getByTestId('surnames.chain').first().click()
      await expect(page.getByTestId('surnames.chainPerson').first()).toBeVisible()
    },
  },
  {
    name: 'the most common ones, with one open',
    open: async (page) => {
      await openSurnames(page, '/mas-comunes', 'surnames.ranked')
      await ranked(page).first().click()
      await expect(page.getByTestId('surnames.carrier').first()).toBeVisible()
    },
  },
  {
    name: 'every generation as a table',
    open: async (page) => {
      await openSurnames(page, '/por-generacion?look=table', 'surnames.generations')
      await page.getByTestId('surnames.allGenerations').click()
      await expect(page.getByTestId('surnames.allGenerations')).toHaveAttribute(
        'aria-expanded',
        'true'
      )
    },
  },
]

test.describe('J13 the surnames', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_recites_follows_and_searches_the_surnames', async ({ page }) => {
    await page.goto(FAMILY.path)
    await goTo(page, 'surnames')
    await expect(page).toHaveURL(new RegExp(`${SURNAMES}$`))
    await expect(page).toHaveTitle(`Apellidos · ${FAMILY.name}`)
    await expect(page.getByTestId('surnames.inOrder')).toHaveCount(8)

    await page.getByTestId('surnames.level.16').click()
    await expect(page.getByTestId('surnames.inOrder')).toHaveCount(16)
    await expect(page).toHaveURL(new RegExp(`${SURNAMES}\\?count=16$`))

    // The longest thread is the first one.
    await goTo(page, 'surnames', 'reach')
    const longest = page.getByTestId('surnames.thread').first()
    const surname = await longest.getByRole('heading').textContent()
    await expect(page.getByTestId('surnames.longest')).toContainText(surname!.trim())
    await expect(longest.getByTestId('surnames.threadStop')).toContainText('Se detiene en')
    await longest.getByTestId('surnames.chain').click()
    await longest.getByTestId('surnames.chainPerson').last().click()
    await expect(page.getByTestId('person.header')).toBeVisible()
    await page.getByTestId('back').click()
    await expect(page.getByTestId('surnames.longest')).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${addressOf('surnames', 'reach')}$`))

    await goTo(page, 'surnames', 'common')
    const wanted = (await ranked(page).nth(3).locator('.type-body-strong').textContent())!.trim()
    await field(page).fill(wanted)
    await expect(page.getByTestId('surnames.found')).toContainText(`«${wanted}»`)
    await ranked(page).first().click()
    const carrier = page.getByTestId('surnames.carrier').first()
    await expect(carrier).toBeVisible()
    expect(decodeURIComponent(page.url())).not.toContain(wanted)
    await carrier.click()
    await expect(page.getByTestId('person.header')).toBeVisible()
    await page.getByTestId('back').click()

    // The search and the open surname come back, and the address never knew them.
    await expect(field(page)).toHaveValue(wanted)
    await expect(carrier).toBeInViewport()
    await expect(page).toHaveURL(new RegExp(`${addressOf('surnames', 'common')}$`))

    await goTo(page, 'surnames', 'generations')
    const generations = page.getByTestId('surnames.generations')
    await openMoreOptions(page)
    await page.getByTestId('charts.asTable').click()
    await expect(generations.getByRole('table')).toBeVisible()
    await expect(page).toHaveURL(
      new RegExp(`${addressOf('surnames', 'generations')}\\?look=table$`)
    )
  })

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`test_the_surnames_fit_and_are_accessible_${language}_${theme}`, async ({ page }) => {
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

  test('test_no_heading_of_the_table_is_cut_in_the_middle_of_a_word', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await openSurnames(page, '/por-generacion?look=table', 'surnames.generations')
    const headings = page.getByTestId('surnames.generations').locator('thead th')
    await expect(headings).toHaveCount(5)
    await page.evaluate(() => document.fonts.ready)

    // Each is one word, so a second line would be a cut.
    const lines = await headings.evaluateAll((all) =>
      all.map((heading) => {
        const words = document.createRange()
        words.selectNodeContents(heading)
        return new Set([...words.getClientRects()].map(({ top }) => Math.round(top))).size
      })
    )
    expect(lines).toEqual([1, 1, 1, 1, 1])
  })

  test('test_the_surnames_at_200_percent_still_fit', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const { name, open } of VIEWS) {
      await open(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, name)
    }
  })
})
