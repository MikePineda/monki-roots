import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { goTo, modeTab, openFacts, openMoreOptions } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

const FACTS = `${FAMILY.path}/datos`
const LINE_ENDS = `${FAMILY.path}/tiempo/donde-se-corta`

const ends = (page: Page) => page.getByTestId('lineEnds.ends')

async function openLineEnds(page: Page, query = '') {
  await page.goto(`${LINE_ENDS}${query}`)
  await expect(ends(page).first()).toBeVisible()
  await expect(page.getByTestId('lineEnds.halfOpen').first()).toBeVisible()
}

/** What has to be on each view before it is looked at. */
const VIEWS: { name: string; open: (page: Page) => Promise<void> }[] = [
  {
    name: 'facts',
    open: async (page) => {
      await page.goto(FACTS)
      await expect(page.getByTestId('facts.card').first()).toBeVisible()
    },
  },
  { name: 'line ends', open: (page) => openLineEnds(page) },
  { name: 'line ends of a grandparent', open: (page) => openLineEnds(page, '?grandparent=1') },
  {
    name: 'known generations as a table',
    open: async (page) => {
      await openLineEnds(page)
      await openMoreOptions(page)
      await page.getByTestId('charts.asTable').click()
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('lineEnds.generations').getByRole('table')).toBeVisible()
    },
  },
  {
    name: 'the tabs of the time',
    open: async (page) => {
      await page.goto(FAMILY.path)
      await goTo(page, 'time')
      await expect(modeTab(page, 'lineEnds')).toBeVisible()
    },
  },
]

test.describe('J05b the facts and where the lines end', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_reads_the_facts_and_finds_where_to_research', async ({ page }) => {
    await page.goto(FAMILY.path)
    await openFacts(page)
    await expect(page).toHaveURL(new RegExp(`${FACTS}$`))
    await expect(page).toHaveTitle(`Datos curiosos · ${FAMILY.name}`)

    const oldest = page.locator('[data-testid="facts.card"][data-kind="oldest_ancestor"]')
    await expect(oldest).toContainText('Según las fechas anotadas')
    await oldest.getByTestId('facts.link').click()
    const name = await page.getByTestId('person.header').getByRole('heading').textContent()
    await page.getByTestId('back').click()
    await expect(oldest).toContainText(name!.trim())

    await goTo(page, 'time', 'lineEnds')
    await expect(page).toHaveTitle(`Dónde se corta · ${FAMILY.name}`)
    await expect(page.getByTestId('lineEnds.tile')).toHaveCount(4)
    // The nearest ones first, then as many as somebody asks for.
    await expect(ends(page)).toHaveCount(5)
    await page.getByTestId('lineEnds.endsMore').click()
    await expect(ends(page)).toHaveCount(50)

    // The first grandparent has more than one page of ends.
    await page.getByTestId('lineEnds.filter.1').click()
    await expect(page).toHaveURL(new RegExp(`${LINE_ENDS}\\?grandparent=1$`))
    await expect(page.getByTestId('lineEnds.endsCount')).toContainText('Por ')
    await page.getByTestId('lineEnds.all').click()
    await page.getByTestId('lineEnds.endsMore').click()
    await expect(ends(page)).toHaveCount(50)
    await page.getByTestId('lineEnds.endsMore').click()
    await expect.poll(() => ends(page).count()).toBeGreaterThan(50)
    const open = await ends(page).count()

    const end = ends(page).nth(55)
    await end.click()
    await expect(page.getByTestId('person.header')).toBeVisible()
    await page.getByTestId('back').click()
    await expect(ends(page)).toHaveCount(open)
    await expect(end).toBeInViewport()
  })

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`test_facts_and_line_ends_fit_and_are_accessible_${language}_${theme}`, async ({
        page,
      }) => {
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

  test('test_facts_and_line_ends_at_200_percent_still_fit', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const { name, open } of VIEWS) {
      await open(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, name)
    }
  })
})
