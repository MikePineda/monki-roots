import type { Page } from '@playwright/test'
import { expectNoOverflow, expectNoSeriousViolations } from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { openSearch } from '../navigation.ts'
import { prefer, THEMES } from '../preferences.ts'

const results = (page: Page) => page.getByTestId('people.person')
const top = (page: Page) => page.getByTestId('topLine.search').getByRole('searchbox')

/** The paternal grandfather of whoever the tree is drawn from. */
async function openGrandfather(page: Page) {
  await page.goto(FAMILY.path)
  await openSearch(page)
  await page.getByTestId('search.field').locator('input').fill('yortu tarna')
  await expect(results(page).first()).toContainText('Yortu')
  await results(page).first().click()
  await expect(page.getByTestId('person.family')).toBeVisible()
}

test.describe('a person and the search on a desktop', () => {
  test.use({ storageState: UNLOCKED_STATE })

  for (const theme of THEMES) {
    test(`test_who_they_are_stands_beside_their_family_${theme}`, async ({ page }) => {
      await prefer(page, 'es', theme)
      await openGrandfather(page)
      const box = async (id: string) => (await page.getByTestId(id).boundingBox())!

      for (const width of [1440, 1024]) {
        await page.setViewportSize({ width, height: 900 })
        const [header, family] = [await box('person.header'), await box('person.family')]
        expect(family.x, String(width)).toBeGreaterThan(header.x + header.width)
        expect(Math.abs(family.y - header.y)).toBeLessThanOrEqual(1)
        await expectNoOverflow(page, `person at ${width}`)
        await expectNoSeriousViolations(page)
      }
      // The width lists them with their years: there is no figure to read twice.
      await expect(page.getByTestId('person.figure')).toHaveCount(0)
      await expect(page.getByTestId('person.parents').getByRole('link').first()).toContainText(
        /\d{3}/
      )
    })

    test(`test_the_answers_of_the_top_line_are_accessible_and_fit_a_low_window_${theme}`, async ({
      page,
    }) => {
      await prefer(page, 'es', theme)
      await page.setViewportSize({ width: 1024, height: 500 })
      await page.goto(FAMILY.path)
      await top(page).fill('zandrobar')
      const panel = page.getByTestId('topLine.search').getByRole('group')
      await expect(panel.getByTestId('people.person')).toHaveCount(5)
      await expect(panel.getByTestId('search.surnameRow').first()).toBeAttached()

      const box = (await panel.boundingBox())!
      expect(box.y + box.height).toBeLessThanOrEqual(500)
      await expectNoOverflow(page, 'popover')
      await expectNoSeriousViolations(page)
      // All of them, in the page that searches.
      await panel.getByTestId('search.all').click()
      await expect(page).toHaveURL(new RegExp(`${FAMILY.path}/buscar$`))
      await expect(results(page).nth(9)).toBeVisible()
      await expect(page.getByTestId('topLine.search')).toHaveCount(0)
      // The people in one column, the surnames in the other.
      const people = (await page.getByTestId('search.results').boundingBox())!
      const surname = (await page
        .getByRole('list', { name: 'Apellidos encontrados' })
        .boundingBox())!
      expect(surname.x).toBeGreaterThan(people.x + people.width)
      // The line over the people takes one row more when it says that there are others.
      expect(Math.abs(surname.y - people.y)).toBeLessThanOrEqual(24)
      await expectNoOverflow(page, 'every answer')
      await expectNoSeriousViolations(page)
    })
  }

  test('test_nobody_found_says_what_to_try_under_the_field', async ({ page }) => {
    await page.goto(FAMILY.path)
    await top(page).fill('zandrobbar')
    const panel = page.getByTestId('topLine.search').getByRole('group')
    await expect(panel.getByTestId('search.none')).toContainText('«zandrobbar»')
    await panel.getByTestId('search.surname').first().click()

    await expect(panel.getByTestId('people.person').first()).toBeVisible()
  })
})
