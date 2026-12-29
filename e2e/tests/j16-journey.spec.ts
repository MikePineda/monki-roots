import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { modeTab, openMoreOptions } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

const JOURNEY = `${FAMILY.path}/lugares/viaje`
/** The frames that cut off a map and a strip of columns larger than the screen. */
const FRAMES = '[data-journey-stage], [data-river-stage]'

const slider = (page: Page) => page.getByRole('slider')
const sentence = (page: Page) => page.getByTestId('journey.sentence')
const onwards = (page: Page) => page.getByRole('button', { name: 'Más atrás: una generación' })
const country = (page: Page, name: string) =>
  page.getByTestId('journey.country').filter({ hasText: name })
const step = (generation: number) => new RegExp(`^Generación\\s${generation}\\s·`)

async function openJourney(page: Page, query = '') {
  await page.goto(`${JOURNEY}${query}`)
  await expect(sentence(page)).toBeVisible()
  await expect(page.getByTestId('journey.map')).toBeVisible()
}

const VIEWS: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'first step', open: (page) => openJourney(page) },
  {
    name: 'lines between countries',
    open: async (page) => {
      await openJourney(page, '?step=5')
      await expect(page.locator('[data-line]').first()).toBeAttached()
      await expect(page.locator('[data-dots]').first()).toBeAttached()
    },
  },
  {
    name: 'a followed country and its persons',
    open: async (page) => {
      await openJourney(page, '?step=5&country=ES&follow=ES&from=5&river=size')
      await expect(page.getByTestId('journey.clear.follow')).toBeVisible()
      await expect(page.getByTestId('journey.person').first()).toBeVisible()
    },
  },
  {
    name: 'table',
    open: async (page) => {
      await page.goto(`${JOURNEY}?look=table`)
      await expect(page.getByTestId('journey.table')).toBeVisible()
      // Each header is one word, and stays on one line.
      const lines = await page
        .getByTestId('journey.table')
        .locator('thead th')
        .evaluateAll((cells) =>
          cells.map((cell) => {
            const text = document.createRange()
            text.selectNodeContents(cell)
            return text.getClientRects().length
          })
        )
      expect(lines).toEqual([1, 1, 1])
    },
  },
]

test.describe('J16 the journey', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_walks_back_and_meets_the_first_of_a_country', async ({ page }) => {
    await page.goto(FAMILY.path)
    await page.getByTestId('cover.countries').click()
    await modeTab(page, 'journey').click()
    await expect(page).toHaveURL(new RegExp(`${JOURNEY}$`))
    await expect(page).toHaveTitle(`El viaje · ${FAMILY.name}`)
    await expect(slider(page)).toHaveAttribute('aria-valuetext', step(1))
    await expect(sentence(page)).toContainText('conoce a los 2 antepasados posibles')

    const told: string[] = []
    for (const generation of [2, 3, 4]) {
      await onwards(page).click()
      await expect(slider(page)).toHaveAttribute('aria-valuetext', step(generation))
      await expect(sentence(page)).toContainText(`En la generación ${generation}`)
      told.push(...(await page.getByTestId('journey.news').allTextContents()))
    }
    expect(told.join(' ')).toMatch(/Aparecen? por primera vez/)
    await expect(page).toHaveURL(/step=4$/)
    await expect(page.locator('[data-line]').first()).toBeAttached()

    await slider(page).press('ArrowRight')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', step(5))
    await page.locator('[data-river-stage]').press('End')
    await expect(onwards(page)).toBeDisabled()
    await expect(page.locator('[data-current]')).toBeInViewport({ ratio: 0.1 })
  })

  test('test_a_relative_follows_a_country_and_clears_it', async ({ page }) => {
    await openJourney(page, '?step=5')
    const everybody = await sentence(page).textContent()
    await country(page, 'España').click()
    await page.getByTestId('journey.follow').click()
    await expect(page.getByTestId('journey.clear.follow')).toContainText('Solo España')
    await expect(page.getByTestId('journey.country')).toHaveCount(1)
    await expect(page).toHaveURL(/follow=ES&from=5$/)
    await expect(sentence(page)).not.toHaveText(everybody!)
    await page.getByTestId('journey.clear.follow').click()
    await expect(page.getByTestId('journey.clear.follow')).toHaveCount(0)
    await expect(sentence(page)).toHaveText(everybody!)
  })

  test('test_the_river_the_persons_and_the_table', async ({ page }) => {
    await openJourney(page, '?step=5')
    const column = page.locator('[data-column="1"] rect').first()
    const share = (await column.boundingBox())!.height
    await openMoreOptions(page)
    await page.getByTestId('journey.river.size').click()
    await page.keyboard.press('Escape')
    await expect.poll(async () => (await column.boundingBox())!.height).toBeLessThan(share)
    // Dozens of generations, and only those near the view are drawn.
    expect(await page.locator('[data-column]').count()).toBeLessThan(40)
    await page.locator('[data-river-stage]').click({ position: { x: 28 * 2 + 10, y: 60 } })
    await expect(slider(page)).toHaveAttribute('aria-valuetext', step(3))

    await country(page, 'México').click()
    const person = page.getByTestId('journey.person').first()
    const name = (await person
      .locator('.type-name-row, .type-name-legendary')
      .first()
      .textContent())!
    await person.click()
    await expect(page.getByTestId('person.header')).toContainText(name.trim())
    await page.getByTestId('back').click()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', step(3))
    await expect(person).toBeVisible()

    await openMoreOptions(page)
    await page.getByTestId('journey.look.table').click()
    const rows = page.getByTestId('journey.table').locator('tbody tr')
    await expect(rows.nth(2)).toContainText('México')
    expect(await rows.count()).toBeGreaterThan(40)
  })

  test('test_the_journey_walks_by_itself_only_when_asked', async ({ page }) => {
    await openJourney(page)
    await page.getByTestId('journey.play').click()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', step(3), { timeout: 8000 })
    await page.getByTestId('journey.play').click()
    await expect(page.getByRole('button', { name: 'Recorrer el viaje solo' })).toBeVisible()
  })

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`test_the_journey_fits_and_is_accessible_${language}_${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 740 })
        await prefer(page, language, theme)
        for (const { name, open } of VIEWS) {
          await test.step(name, async () => {
            await open(page)
            await expect(page.locator('html')).toHaveAttribute('lang', language)
            await expectNoOverflow(page, name, { movableIn: FRAMES })
            await expectLargeTargets(page)
            await expectNoSeriousViolations(page)
          })
        }
      })
    }
  }

  test('test_the_journey_at_200_percent_still_fits', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const { name, open } of VIEWS) {
      await open(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, name, { movableIn: FRAMES })
    }
  })
})
