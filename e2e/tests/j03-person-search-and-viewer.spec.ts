import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

const SEARCH = `${FAMILY.path}/buscar`
const WHO = `${FAMILY.path}/quien-soy`

const field = (page: Page) => page.getByTestId('search.field').locator('input')
const people = (page: Page) => page.getByTestId('people.person')
const ancestors = (page: Page) => page.getByTestId('cover.ancestors').locator('dd')

/** The last person of the longest thread: legendary, with a path to fold. */
async function openOldest(page: Page) {
  await page.goto(`${FAMILY.path}/hilo`)
  // The events of the time come last and make the page longer.
  await expect(page.getByTestId('thread.event').first()).toBeAttached()
  await page.getByTestId('thread.person').last().getByRole('link').click()
  await expect(page.getByTestId('person.family')).toBeVisible()
}

/** Every new page, and what has to be on it before it is looked at. */
const PAGES: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'person', open: openOldest },
  {
    name: 'unknown person',
    open: async (page) => {
      await page.goto(`${FAMILY.path}/persona/nobody`)
      await expect(page.getByTestId('person.unknown')).toBeVisible()
    },
  },
  {
    name: 'empty search',
    open: async (page) => {
      await page.goto(SEARCH)
      await expect(page.getByTestId('search.surname').first()).toBeVisible()
      await expect(page.getByTestId('viewer.choice')).toBeVisible()
    },
  },
  {
    name: 'results',
    open: async (page) => {
      await page.goto(SEARCH)
      await field(page).fill('zandrobar')
      await expect(people(page).first()).toBeVisible()
    },
  },
  {
    name: 'no results',
    open: async (page) => {
      await page.goto(SEARCH)
      await field(page).fill('zandrobbar')
      await expect(page.getByTestId('search.surname').first()).toBeVisible()
    },
  },
  {
    name: 'who',
    open: async (page) => {
      await page.goto(WHO)
      await expect(page.getByTestId('who.person').first()).toBeVisible()
    },
  },
]

test.describe('J03 a person, the search and who am I', () => {
  test('test_a_relative_finds_a_person_and_sees_the_tree_as_them', async ({ page }) => {
    await page.goto(FAMILY.path)
    await page.getByTestId('unlock.passphrase').locator('input').fill(FAMILY.passphrase)
    await page.getByTestId('unlock.submit').click()
    await expect(ancestors(page)).toHaveText('384')
    await page.getByRole('link', { name: 'Buscar' }).click()

    await field(page).pressSequentially('YORTÚ zandro')
    await expect(people(page).first()).toContainText('Yortu Zandrobar')
    await expect(people(page).first()).toContainText('tu abuelo')
    // What is typed stays with this entry of the history, out of every address.
    const typed = () => page.evaluate(() => JSON.stringify(history.state))
    await expect.poll(typed).toContain('YORTÚ zandro')
    expect(new URL(page.url()).pathname).toBe(SEARCH)
    expect(new URL(page.url()).search).toBe('')
    await people(page).first().click()

    await expect(page.getByTestId('person.header')).toContainText('Es tu abuelo paterno.')
    await expect(page.getByTestId('person.paths')).toBeVisible()
    await expect(page).toHaveTitle(`Persona · ${FAMILY.name}`)
    await page.getByTestId('back').click()
    await expect(field(page)).toHaveValue('YORTÚ zandro')
    await expect(people(page).first()).toContainText('Yortu Zandrobar')
    expect(new URL(page.url()).search).toBe('')
    await people(page).first().click()

    await page.getByTestId('person.seeAs').click()
    await expect(page.getByTestId('viewer.notice')).toContainText('Yortu Zandrobar')
    await expect(ancestors(page)).not.toHaveText('384')
    await page.reload()
    await expect(page.getByTestId('viewer.notice')).toContainText('Yortu Zandrobar')
    await expect(ancestors(page)).not.toHaveText('384')

    await page.getByTestId('viewer.notice').getByRole('button').click()
    await expect(ancestors(page)).toHaveText('384')
    await expect(page.getByTestId('viewer.notice')).toHaveCount(0)
  })

  test.describe('on a device that already entered', () => {
    test.use({ storageState: UNLOCKED_STATE })

    test('test_the_first_results_stay_in_sight_over_the_keyboard', async ({ page }) => {
      // What is left of a phone while its keyboard is open.
      await page.setViewportSize({ width: 360, height: 400 })
      await page.goto(SEARCH)
      await field(page).fill('zandrobar')
      await expect(people(page).first()).toBeInViewport()

      await people(page).nth(9).scrollIntoViewIfNeeded()
      await expect(field(page)).toBeInViewport()
    })

    test('test_going_back_returns_to_the_same_results_and_a_reload_does_not', async ({ page }) => {
      await page.goto(SEARCH)
      await field(page).fill('zandrobar')
      const result = people(page).nth(20)
      await result.scrollIntoViewIfNeeded()
      await result.click()
      await page.getByTestId('back').click()
      await expect(field(page)).toHaveValue('zandrobar')
      await expect(result).toBeInViewport()

      await page.reload()
      await expect(page.getByTestId('search.surname').first()).toBeVisible()
      await expect(field(page)).toHaveValue('')
      await expect(page).toHaveURL(new RegExp(`${SEARCH}$`))
    })

    test('test_somebody_else_is_chosen_from_more', async ({ page }) => {
      await page.goto(FAMILY.path)
      await expect(ancestors(page)).toHaveText('384')
      await page.getByTestId('nav.more').click()
      await page.getByTestId('viewer.choice').getByRole('link').click()
      await expect(page.getByRole('dialog')).toBeHidden()
      await expect(page).toHaveURL(new RegExp(`${WHO}$`))
      await page.getByTestId('who.person').nth(1).click()

      await expect(ancestors(page)).not.toHaveText('384')
      await expect(page.getByTestId('viewer.notice')).toBeVisible()
    })

    test('test_going_back_returns_to_the_same_place_of_the_thread', async ({ page }) => {
      await openOldest(page)
      await page.getByTestId('back').click()

      await expect(page.getByTestId('thread.person').last()).toBeInViewport()
    })

    for (const language of LANGUAGES) {
      for (const theme of THEMES) {
        test(`test_the_new_pages_fit_and_are_accessible_${language}_${theme}`, async ({ page }) => {
          await page.setViewportSize({ width: 360, height: 740 })
          await prefer(page, language, theme)
          for (const { name, open } of PAGES) {
            await test.step(name, async () => {
              await open(page)
              await expect(page.locator('html')).toHaveAttribute('lang', language)
              await expectNoOverflow(page, name)
              await expectLargeTargets(page)
              await expectNoSeriousViolations(page)
            })
          }
          await page.getByTestId('who.person').nth(1).click()
          await expect(page.getByTestId('viewer.notice')).toBeVisible()
          await expect(ancestors(page)).toBeVisible()
          await expectNoOverflow(page, 'seen as somebody else')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        })
      }
    }

    test('test_the_new_pages_at_200_percent_still_fit', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      for (const { name, open } of PAGES) {
        await open(page)
        await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
        await expectNoOverflow(page, name)
      }
    })
  })
})
