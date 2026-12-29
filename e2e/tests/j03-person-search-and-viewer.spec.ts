import type { Page } from '@playwright/test'
import {
  cutWords,
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { ancestors, EVERYBODY } from '../cover.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { openSearch, openYou, wayBackToYourself, whoLooks } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import { expectWholeThread, openThread } from '../thread.ts'
import { sayNotNow } from '../who.ts'

const SEARCH = `${FAMILY.path}/buscar`
const WHO = `${FAMILY.path}/quien-soy`

const field = (page: Page) => page.getByTestId('search.field').locator('input')
const people = (page: Page) => page.getByTestId('people.person')
const siblings = (page: Page) => page.getByTestId('person.siblings').getByRole('link')

/** The last person of the longest thread: legendary, with a path to fold. */
async function openOldest(page: Page) {
  await openThread(page)
  await page.getByTestId('thread.person').last().getByRole('link').click()
  await expect(page.getByTestId('person.family')).toBeVisible()
}

/** Somebody with two siblings, a year and a country, up the line of the mother's mother. */
async function openWithSiblings(page: Page) {
  await page.goto(`${FAMILY.path}/tiempo/la-linea?grandparent=4&whole=1`)
  await page.getByTestId('thread.person').nth(5).getByRole('link').click()
  await expect(siblings(page).first()).toBeVisible()
}

async function scrollPastTheName(page: Page) {
  await page
    .getByTestId('person.header')
    .evaluate((header) => scrollBy(0, header.getBoundingClientRect().bottom))
  await expect(page.getByTestId('person.backAgain')).toBeVisible()
}

/** Every new page, and what has to be on it before it is looked at. */
const PAGES: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'person', open: openOldest },
  {
    name: 'every answer',
    open: async (page) => {
      await page.goto(SEARCH)
      await field(page).fill('zandrobar')
      await page.getByTestId('search.all').click()
      await expect(people(page).nth(9)).toBeVisible()
    },
  },
  { name: 'person with siblings', open: openWithSiblings },
  {
    name: 'person with the header',
    open: async (page) => {
      await openWithSiblings(page)
      await scrollPastTheName(page)
    },
  },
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
      // Its field stands in place of the top line.
      await expect(page.getByTestId('topLine')).toBeHidden()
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
      // The page without a search has surnames of its own: the answer is what is waited for.
      await expect(
        page.getByTestId('search.none').getByTestId('search.surname').first()
      ).toBeVisible()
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
    await sayNotNow(page)
    await expect(ancestors(page)).toHaveText(EVERYBODY)
    await openSearch(page)

    await field(page).pressSequentially('YORTÚ tarna')
    await expect(people(page).first()).toContainText('Yortu Tarnáblix')
    await expect(people(page).first()).toContainText('tu abuelo')
    // What is typed stays with this entry of the history, out of every address.
    const typed = () => page.evaluate(() => JSON.stringify(history.state))
    await expect.poll(typed).toContain('YORTÚ tarna')
    expect(new URL(page.url()).pathname).toBe(SEARCH)
    expect(new URL(page.url()).search).toBe('')
    await people(page).first().click()

    await expect(page.getByTestId('person.header')).toContainText('Es tu abuelo paterno.')
    await expect(page.getByTestId('person.paths')).toBeVisible()
    await expect(page).toHaveTitle(`Persona · ${FAMILY.name}`)
    await page.getByTestId('back').click()
    await expect(field(page)).toHaveValue('YORTÚ tarna')
    await expect(people(page).first()).toContainText('Yortu Tarnáblix')
    expect(new URL(page.url()).search).toBe('')
    await people(page).first().click()

    await page.getByTestId('person.seeAs').click()
    // A phone says the first name on its chip and in the strip under the top line.
    const strip = page.getByTestId('topLine.strip')
    await expect(whoLooks(page)).toContainText('Como Yortu')
    await expect(strip).toContainText('Ves lo que vería Yortu')
    await expect(ancestors(page)).not.toHaveText(EVERYBODY)
    await page.reload()
    await expect(whoLooks(page)).toContainText('Como Yortu')
    await expect(strip).toContainText('Ves lo que vería Yortu')
    await expect(ancestors(page)).not.toHaveText(EVERYBODY)

    await expect(wayBackToYourself(page)).toHaveText('Volver a ti')
    await wayBackToYourself(page).click()
    await expect(ancestors(page)).toHaveText(EVERYBODY)
    await expect(strip).toHaveCount(0)
    await expect(whoLooks(page)).toContainText('Solo miras')
  })

  test.describe('on a device that already entered', () => {
    test.use({ storageState: UNLOCKED_STATE })

    test('test_the_first_results_stay_in_sight_over_the_keyboard', async ({ page }) => {
      // What is left of a phone while its keyboard is open.
      await page.setViewportSize({ width: 360, height: 400 })
      await page.goto(SEARCH)
      await field(page).fill('zandrobar')
      await expect(people(page).first()).toBeInViewport()

      await page.getByTestId('search.all').click()
      await people(page).nth(9).scrollIntoViewIfNeeded()
      await expect(field(page)).toBeInViewport()
    })

    test('test_going_back_returns_to_the_same_results_and_a_reload_does_not', async ({ page }) => {
      await page.goto(SEARCH)
      await field(page).fill('zandrobar')
      await expect(people(page)).toHaveCount(5)
      await page.getByTestId('search.all').click()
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

    test('test_somebody_else_is_chosen_from_the_page_about_whoever_looks', async ({ page }) => {
      await page.goto(FAMILY.path)
      await expect(ancestors(page)).toHaveText(EVERYBODY)
      await openYou(page)
      await page.getByTestId('who.change').click()
      await page.getByTestId('you.sheet.again').click()
      await expect(page.getByRole('dialog')).toBeHidden()
      await expect(page).toHaveURL(new RegExp(`${WHO}$`))
      await page.getByTestId('who.person').nth(1).click()

      await expect(ancestors(page)).not.toHaveText(EVERYBODY)
      // Whoever said who they are is "Tú": nobody reads that they see the tree as themself.
      await expect(whoLooks(page)).toContainText('Tú')
      await expect(whoLooks(page)).not.toContainText('Solo miras')
      await expect(page.getByTestId('topLine.strip')).toHaveCount(0)
    })

    test('test_going_back_returns_to_the_same_place_of_the_thread', async ({ page }) => {
      await openOldest(page)
      await page.getByTestId('back').click()

      // The page is long enough for that place only when all of it is there again.
      await expectWholeThread(page)
      await expect(page.getByTestId('thread.person').last()).toBeInViewport()
    })

    test('test_a_sibling_opens_their_page_and_the_name_stays_while_it_scrolls', async ({
      page,
    }) => {
      await openWithSiblings(page)
      await expect(page.getByTestId('person.siblings').getByRole('heading')).toHaveText(
        `Sus hermanos (${await siblings(page).count()})`
      )
      const before = page.url()
      const name = await siblings(page).first().locator('.type-name-row').innerText()
      await siblings(page).first().click()
      const heading = page.getByTestId('person.header').getByRole('heading')
      await expect(heading).toHaveText(name)
      await expect(page.getByTestId('person.backAgain')).toHaveCount(0)

      await scrollPastTheName(page)
      await expect(page.getByTestId('person.runningHead')).toContainText(name)
      await expect(page).toHaveTitle(`Persona · ${FAMILY.name}`)
      await page.getByTestId('person.backAgain').click()
      await expect(page).toHaveURL(before)
    })

    test('test_a_person_leads_to_their_year_and_their_country', async ({ page }) => {
      await openWithSiblings(page)
      const person = page.url()
      await page.getByTestId('person.timeline').click()
      await expect(page).toHaveURL(/\/tiempo\/quien-vivia\?year=\d{4}$/)
      const year = new URL(page.url()).searchParams.get('year')!
      await expect(page.getByTestId('timeline.count')).toContainText(year)

      await page.goto(person)
      await page.getByTestId('person.map').click()
      await expect(page).toHaveURL(/\/lugares\/mapa\?country=[A-Z]{2}$/)
      await expect(page.getByTestId('map.panel')).toBeVisible()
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
          await expect(whoLooks(page)).not.toContainText(
            language === 'es' ? 'Solo miras' : 'Just looking'
          )
          await expect(ancestors(page)).toBeVisible()
          await expectNoOverflow(page, 'seen as somebody else')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        })
      }
    }

    test('test_at_200_percent_text_every_word_of_a_person_and_of_the_search_stays_whole', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      for (const { name, open } of PAGES.filter(({ name }) => name !== 'who')) {
        await test.step(name, async () => {
          await open(page)
          await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
          await expectNoOverflow(page, name)
          expect(await cutWords(page.locator('main')), name).toEqual([])
          await expectLargeTargets(page)
        })
      }
    })

    test('test_the_family_of_a_person_is_read_and_reached_in_the_order_it_is_seen', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await openWithSiblings(page)
      const links = page.getByTestId('person.figure').getByRole('link')
      expect(await links.count()).toBeGreaterThan(1)
      const seen = await links.evaluateAll((all) =>
        all.map((one) => {
          const { top, left } = one.getBoundingClientRect()
          return [Math.round(top), left]
        })
      )
      expect(seen).toEqual([...seen].sort((a, b) => a[0] - b[0] || a[1] - b[1]))

      // Each one is a face with its name under it, and opens their page.
      const parent = page.getByTestId('person.parents').getByRole('link').first()
      const name = await parent.locator('[data-part="name"]').innerText()
      await parent.click()
      await expect(page.getByTestId('person.header')).toContainText(name)
    })

    test('test_the_search_of_a_phone_takes_the_place_of_the_top_line_until_it_is_cancelled', async ({
      page,
    }) => {
      await page.goto(FAMILY.path)
      await openSearch(page)
      await expect(field(page)).toBeFocused()
      await expect(page.getByTestId('topLine.search')).toBeHidden()
      await page.getByRole('button', { name: 'Cancelar' }).click()

      await expect(page).toHaveURL(new RegExp(`${FAMILY.path}$`))
      await expect(page.getByTestId('topLine.search')).toBeVisible()
    })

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
