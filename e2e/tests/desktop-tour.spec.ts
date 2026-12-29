import { expectNoOverflow, expectNoSeriousViolations } from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { prefer, THEMES } from '../preferences.ts'
import { card, expectLitBeside, expectStep, openBeforeTheTour } from '../tour.ts'

const PIECES = ['album', 'places', 'panel', 'search', 'you']

test.describe('the tour on a desktop', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_the_whole_tour_with_the_keyboard_alone', async ({ page }) => {
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.see').focus()
    await page.keyboard.press('Enter')
    await expectStep(page, 0)
    // The buttons say their keys.
    await expect(page.getByTestId('tour.skip')).toHaveText('Saltar (Esc)', { useInnerText: true })
    await expect(page.getByTestId('tour.next')).toHaveText('Siguiente →', { useInnerText: true })
    for (const [at, piece] of PIECES.entries()) {
      await expectStep(page, at)
      await expectLitBeside(page, piece)
      await page.keyboard.press('ArrowRight')
    }
    // One arrow too many ends nothing.
    await expectStep(page, 4)
    await page.keyboard.press('ArrowLeft')
    await expectStep(page, 3)
    await page.keyboard.press('ArrowRight')
    await expectStep(page, 4)
    // The way out, the way back, and then the button of the last step.
    for (let stop = 0; stop < 3; stop++) await page.keyboard.press('Tab')
    await expect(page.getByTestId('tour.next')).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(page.getByTestId('tour')).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`${FAMILY.path}$`))
    await expect(page.getByTestId('tour.offer')).toHaveCount(0)
  })

  test('test_the_foot_of_the_rail_starts_it_from_any_page_and_gets_the_focus_back', async ({
    page,
  }) => {
    await openBeforeTheTour(page)
    await page.goto(`${FAMILY.path}/lugares/paises`)
    await page.getByTestId('rail.tour').click()
    await expectStep(page, 0)
    await expectLitBeside(page, 'album')
    await page.keyboard.press('Escape')

    await expect(page.getByTestId('tour')).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`${FAMILY.path}/lugares/paises$`))
    await expect(page.getByTestId('rail.tour')).toBeFocused()
  })

  test('test_more_options_that_were_open_leave_nothing_over_the_tour', async ({ page }) => {
    await openBeforeTheTour(page)
    await page.getByTestId('moreOptions.open').click()
    await expect(page.locator('rt-popover [role="group"]')).toBeVisible()
    await page.getByTestId('rail.tour').click()

    await expectStep(page, 0)
    await expect(page.locator('rt-popover [role="group"]')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('tour')).toBeHidden()
  })

  test('test_a_window_that_becomes_as_narrow_as_a_phone_changes_piece_and_words', async ({
    page,
  }) => {
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.see').click()
    await page.getByTestId('tour.next').click()
    await expectLitBeside(page, 'places')
    await expect(card(page)).toContainText('a la izquierda')

    for (const width of [1024, 600]) {
      await page.setViewportSize({ width, height: 800 })
      await expectLitBeside(page, 'places')
    }
    await expectStep(page, 1)
    await expect(card(page)).toContainText('siempre está abajo')
  })

  test('test_a_tree_closed_in_another_tab_ends_it', async ({ page, context }) => {
    // The lock is answered here: the one of the server would close the tree for every journey.
    await context.route('**/lock', (route) => route.fulfill({ status: 204, body: '' }))
    await openBeforeTheTour(page)
    await page.getByTestId('tour.offer.see').click()
    await expectStep(page, 0)
    const other = await context.newPage()
    await other.goto(`${FAMILY.path}/tu`)
    await other.evaluate((slug) => {
      new BroadcastChannel('monkiroots:tree-locked').postMessage(slug)
    }, FAMILY.path.split('/').at(-1))

    await expect(page.getByTestId('tour')).toBeHidden()
  })

  for (const theme of THEMES) {
    test(`test_every_step_fits_and_is_accessible_${theme}`, async ({ page }) => {
      await prefer(page, 'es', theme)
      await openBeforeTheTour(page)
      await expectNoSeriousViolations(page)
      await page.getByTestId('tour.offer.see').click()
      for (const [at, piece] of PIECES.entries()) {
        await expectStep(page, at)
        for (const width of [1024, 1440]) {
          await page.setViewportSize({ width, height: 900 })
          await expectLitBeside(page, piece)
          await expectNoOverflow(page, `${piece} at ${width}`, {
            movableIn: '[data-testid="fan.chart"]',
          })
        }
        await expectNoSeriousViolations(page)
        await page.getByTestId('tour.next').click()
      }
    })
  }
})
