import {
  cutWords,
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { entryFamily, FAMILY, FIRST_VISIT_STATE, TOUR_KEY, UNLOCKED_STATE } from '../family.ts'
import { keeperOf } from '../first_visit.ts'
import { expect, test } from '../fixtures.ts'
import { tabKey } from '../keyboard.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import {
  answerFromALink,
  card,
  expectLitBeside,
  expectStep,
  goTheWholeWay,
  openBeforeTheTour,
  STEPS,
} from '../tour.ts'
import { linkForAParent } from '../who.ts'

const PIECES = ['album', 'places', 'drawing', 'search', 'you']
const HOME = new RegExp(`${FAMILY.path}$`)

// A trace holds the address of a page, and the last journeys open the secret of a link.
test.use({ trace: 'off' })

/** The tour on a phone. */
test.describe('J27 the tour', () => {
  test.use({ storageState: UNLOCKED_STATE, viewport: { width: 390, height: 844 } })

  test('test_a_relative_takes_the_whole_tour_goes_back_and_begins_on_the_first_page', async ({
    page,
  }) => {
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.see').click()
    for (const [at, piece] of PIECES.entries()) {
      await expectStep(page, at)
      await expectLitBeside(page, piece)
      if (at === 3) {
        // Back over a change of page, and on again.
        await page.getByTestId('tour.back').click()
        await expectStep(page, 2)
        await expectLitBeside(page, 'drawing')
        await page.getByTestId('tour.next').click()
        await expectStep(page, 3)
        await expectLitBeside(page, 'search')
      }
      await expect(page.getByTestId('tour.next')).toHaveText(at === 4 ? 'Empezar' : 'Siguiente', {
        useInnerText: true,
      })
      await page.getByTestId('tour.next').click()
    }
    await expect(page.getByTestId('tour')).toBeHidden()
    await expect(page).toHaveURL(HOME)
    await expect(page.getByTestId('cover.album')).toBeVisible()

    // Never offered twice, and always there to be asked for.
    await expect(page.getByTestId('tour.offer')).toHaveCount(0)
    await page.reload()
    await expect(page.getByTestId('cover.fact')).toBeVisible()
    await expect(page.getByTestId('tour.offer')).toHaveCount(0)
  })

  for (const how of ['button', 'escape', 'back'] as const) {
    test(`test_it_is_left_in_the_middle_and_nothing_is_lost_${how}`, async ({ page }) => {
      await openBeforeTheTour(page)
      await page.goto(`${FAMILY.path}/tu`)
      await page.getByTestId('tour.row').click()
      await expectStep(page, 0)
      await page.getByTestId('tour.next').click()
      await page.getByTestId('tour.next').click()
      await expectStep(page, 2)
      if (how === 'button') await page.getByTestId('tour.skip').click()
      if (how === 'escape') await page.keyboard.press('Escape')
      if (how === 'back') await page.goBack()

      await expect(page.getByTestId('tour')).toBeHidden()
      await expect(page).toHaveURL(new RegExp(`${FAMILY.path}/tu$`))
      await expect(page.getByTestId('tour.row')).toBeFocused()
      // From the beginning, not from where it was left.
      await page.getByTestId('tour.row').click()
      await expectStep(page, 0)
    })
  }

  test('test_skipping_on_the_first_page_leaves_the_reader_at_the_same_place', async ({ page }) => {
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.see').scrollIntoViewIfNeeded()
    const before = await page.evaluate(() => scrollY)
    await page.getByTestId('tour.offer.see').click()
    await expectStep(page, 0)
    await expectLitBeside(page, 'album')
    await page.getByTestId('tour.skip').click()

    await expect(page.getByTestId('tour')).toBeHidden()
    await expect(page).toHaveURL(HOME)
    // The offer is gone, and the page may be too short now to be as far down as before.
    await expect
      .poll(() => page.evaluate((top) => Math.abs(scrollY - top), before))
      .toBeLessThan(40)
  })

  test('test_the_page_under_the_tour_cannot_be_pressed_or_reached', async ({
    page,
    browserName,
  }) => {
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.see').click()
    await expectStep(page, 0)
    await expectLitBeside(page, 'album')
    const box = (await page.locator('[data-part="lit"]').boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expectStep(page, 0)
    await expect(page).toHaveURL(/tour=1/)

    // Round and round: nothing of the page under it.
    for (let press = 0; press < 5; press++) {
      await page.keyboard.press(tabKey(browserName))
      expect(
        await page.evaluate(() => document.activeElement?.closest('[data-testid="tour"]') !== null)
      ).toBe(true)
    }
  })

  test('test_the_phone_is_turned_in_the_middle_and_the_light_follows_its_piece', async ({
    page,
  }) => {
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.see').click()
    for (const [at, piece] of PIECES.entries()) {
      await expectStep(page, at)
      await page.setViewportSize({ width: 844, height: 390 })
      await expectLitBeside(page, piece)
      await page.setViewportSize({ width: 390, height: 844 })
      await expectLitBeside(page, piece)
      await page.getByTestId('tour.next').click()
    }
  })

  test('test_a_reload_in_the_middle_ends_it_and_does_not_offer_it_again', async ({ page }) => {
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.see').click()
    await expectStep(page, 0)
    await page.reload()

    await expect(page.getByTestId('cover.fact')).toBeVisible()
    await expect(page).toHaveURL(HOME)
    await expect(page.getByTestId('tour')).toBeHidden()
    await expect(page.getByTestId('tour.offer')).toHaveCount(0)
  })

  test('test_whoever_says_no_is_not_asked_again', async ({ page }) => {
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.no').click()
    await expect(page.getByTestId('tour.offer')).toHaveCount(0)
    expect(await page.evaluate((key) => localStorage.getItem(key), TOUR_KEY)).toBe('over')
    await page.reload()
    await expect(page.getByTestId('cover.fact')).toBeVisible()
    await expect(page.getByTestId('tour.offer')).toHaveCount(0)
  })

  for (const language of LANGUAGES) {
    test(`test_with_text_at_200_percent_on_a_phone_of_360_px_card_and_piece_fit_with_whole_words_${language}`, async ({
      page,
    }) => {
      await prefer(page, language, 'light')
      await page.setViewportSize({ width: 360, height: 740 })
      await openBeforeTheTour(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await page.getByTestId('tour.offer.see').click()
      for (const piece of PIECES) {
        await expectLitBeside(page, piece)
        // Its words begin at their beginning, also where they scroll.
        expect(
          await card(page)
            .locator('h2 >> xpath=..')
            .evaluate((words) => words.scrollTop)
        ).toBe(0)
        expect(await cutWords(card(page)), piece).toEqual([])
        await expectNoOverflow(page, piece, { movableIn: '[data-testid="fan.chart"]' })
        for (const button of await card(page).getByRole('button').all()) {
          await expect(button).toBeInViewport({ ratio: 1 })
        }
        await page.getByTestId('tour.next').click()
      }
    })
  }

  for (const theme of THEMES) {
    test(`test_every_step_is_accessible_${theme}`, async ({ page }) => {
      await prefer(page, 'es', theme)
      await openBeforeTheTour(page)
      await expectNoSeriousViolations(page)
      await page.getByTestId('tour.offer.see').click()
      for (const [at, piece] of PIECES.entries()) {
        await expectStep(page, at)
        await expectLitBeside(page, piece)
        await expectNoSeriousViolations(page)
        await expectLargeTargets(page)
        await page.getByTestId('tour.next').click()
      }
    })
  }

  test('test_whoever_asks_for_less_motion_sees_no_piece_move', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.see').click()
    await expectLitBeside(page, 'album')
    const durations = await page
      .locator('[data-part="lit"]')
      .evaluate((hole) => getComputedStyle(hole).transitionDuration)

    expect(durations.split(', ').every((duration) => parseFloat(duration) === 0)).toBe(true)
  })

  test('test_the_title_of_a_step_is_read_with_its_place_and_its_text', async ({ page }) => {
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.see').click()
    for (const [at, title] of STEPS.entries()) {
      await expectStep(page, at)
      await expect(page.getByTestId('tour').getByRole('heading')).toHaveAccessibleDescription(
        new RegExp(`^Paso ${at + 1} de 5 .{30,}`)
      )
      await expect(page.getByRole('dialog', { name: title })).toBeVisible()
      await page.getByTestId('tour.next').click()
    }
  })
})

test.describe('J27 the first visit', () => {
  test.use({ storageState: FIRST_VISIT_STATE, viewport: { width: 390, height: 844 } })

  test('test_whoever_says_who_they_are_is_offered_the_tour_and_nothing_covers_the_page', async ({
    browser,
    page,
  }) => {
    const { link } = await linkForAParent(browser)
    await page.goto(link)
    await page.getByTestId('invited.yes').click()

    await expect(page.getByTestId('cover.album')).toBeVisible()
    await expect(page.getByTestId('tour.offer')).toContainText('¿Te enseñamos la app?')
    await expect(page.getByTestId('tour')).toBeHidden()
  })

  test('test_whoever_only_looks_is_offered_nothing', async ({ page }) => {
    await page.goto(FAMILY.path)
    await page.getByTestId('who.notNow').click()

    await expect(page.getByTestId('cover.fact')).toBeVisible()
    await expect(page.getByTestId('tour.offer')).toHaveCount(0)
  })
})

test.describe('J27 from the link of the family to the tour', () => {
  test.use({
    storageState: { cookies: [], origins: [] },
    viewport: { width: 390, height: 844 },
  })

  test('test_a_relative_goes_from_the_address_through_the_tour_to_the_first_page', async ({
    page,
    browser,
  }, { project }) => {
    await goTheWholeWay(page, browser, project.name, PIECES)
  })

  test('test_back_in_the_tour_after_a_link_is_the_tree_and_not_the_questions', async ({
    page,
    browser,
  }, { project }) => {
    const keeper = await keeperOf(browser, project.name)
    await answerFromALink(page, (await keeper.link()).address)
    await page.getByTestId('entry.result.tour').click()
    await expectStep(page, 0)
    await page.getByTestId('tour.next').click()
    await expectStep(page, 1)
    await page.goBack()

    await expect(page.getByTestId('tour')).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`${entryFamily(project.name).path}$`))
    await expect(page.getByTestId('cover.fact')).toBeVisible()
    await expect(page.getByTestId('entry.result')).toHaveCount(0)
    await expect(page.getByTestId('tour.offer')).toHaveCount(0)
    await keeper.close()
  })

  test('test_whoever_comes_in_without_the_tour_is_not_offered_it_again', async ({ page, browser }, {
    project,
  }) => {
    const keeper = await keeperOf(browser, project.name)
    await answerFromALink(page, (await keeper.link()).address)
    await page.getByTestId('entry.result.enter').click()

    await expect(page.getByTestId('cover.fact')).toBeVisible()
    await expect(page.getByTestId('tour')).toBeHidden()
    await expect(page.getByTestId('tour.offer')).toHaveCount(0)
    await keeper.close()
  })
})
