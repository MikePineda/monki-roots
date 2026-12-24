import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import { enterWholeScreen, expectWholeScreen } from '../whole_screen.ts'

const TREE = `${FAMILY.path}/arbol`
/** Larger than its frame on purpose once it is enlarged. */
const DRAWING = { movableIn: '[data-tree-stage]' }

const chart = (page: Page) => page.getByTestId('familyTree.chart')
const card = (page: Page, place: string) => chart(page).locator(`[data-mark="${place}"]`)
/** Where the drawing is, and how large: "x y leaf". */
const place = async (page: Page) =>
  (await chart(page).getAttribute('data-window'))!.split(' ').map(Number)
/** What a screen reader says of a card. */
const spoken = (page: Page, id: string) => card(page, id).locator('.sr-only')
const nameOf = async (page: Page, id: string) =>
  (await spoken(page, id).textContent())!.split('. ')[0]

/** Neither gliding nor about to. */
async function still(page: Page) {
  await expect(chart(page)).not.toHaveAttribute('data-moving')
}

async function openTree(page: Page, query = '') {
  await page.goto(`${TREE}${query}`)
  await expect(card(page, '1')).toBeVisible()
  await still(page)
}

const VIEWS: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'whole tree', open: (page) => openTree(page) },
  { name: 'seven generations', open: (page) => openTree(page, '?gen=7') },
  {
    name: 'near',
    open: async (page) => {
      await openTree(page)
      for (let times = 0; times < 5; times++) await page.getByTestId('familyTree.zoomIn').click()
      await expect(chart(page).locator('[data-size="full"]').nth(2)).toBeAttached()
    },
  },
  {
    name: 'table',
    open: async (page) => {
      await page.goto(`${TREE}?look=table`)
      await expect(page.getByTestId('familyTree.row').first()).toBeVisible()
    },
  },
]

test.describe('J19 the family tree', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_walks_the_tree_meets_a_person_and_comes_back', async ({ page }) => {
    await page.goto(FAMILY.path)
    await page.getByTestId('nav.more').click()
    await page.getByTestId('more.familyTree').click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`${TREE}$`))
    await expect(page).toHaveTitle(`El árbol · ${FAMILY.name}`)
    await expect(card(page, '1')).toHaveAttribute('aria-current', 'true')

    // Somebody else in the middle, with their own around them.
    const father = await nameOf(page, '2')
    await card(page, '2').click()
    await expect(spoken(page, '1')).toHaveText(new RegExp(`^${father}`))
    await expect(page).toHaveURL(/\?focus=[^&]+$/)
    await expect(page.getByTestId('familyTree.focus')).toContainText(father)
    await still(page)

    const before = await place(page)
    await page.getByTestId('familyTree.zoomIn').click()
    await expect.poll(() => place(page)).not.toEqual(before)
    const left = await place(page)
    await card(page, '1').click()
    await expect(page.getByTestId('person.header')).toContainText(father)
    await page.getByTestId('back').click()
    await expect(spoken(page, '1')).toHaveText(new RegExp(`^${father}`))
    // The same place, as it was left.
    await expect.poll(() => place(page)).toEqual(left)
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`${TREE}$`))
    await expect(page.getByTestId('familyTree.focus')).toHaveCount(0)
  })

  test('test_a_branch_that_goes_on_says_how_far_and_opens', async ({ page }) => {
    await openTree(page, '?gen=1')
    const edges = chart(page).locator('[data-kind="more"] [data-mark]')
    const ids = await edges.evaluateAll((marks) =>
      marks.map((mark) => (mark as HTMLElement).dataset.mark!)
    )
    await expect(edges.first().locator('.sr-only')).toHaveText(
      /^\d+ generaci(ón|ones) más arriba de /
    )
    await edges.first().click()
    await expect(page).toHaveURL(new RegExp(`open=${ids[0].replace('+', '')}$`))
    await expect(card(page, ids[0])).toHaveCount(0)
    await still(page)
    await page.getByTestId('familyTree.close').click()
    await expect(card(page, ids[0])).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${TREE}\\?gen=1$`))
  })

  test('test_a_drag_two_fingers_and_the_buttons_move_and_enlarge_it', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Two fingers need the DevTools protocol of Chrome')
    await openTree(page)
    const whole = await place(page)
    const box = (await chart(page).boundingBox())!
    const [middle, y] = [box.x + box.width / 2, box.y + box.height / 2]
    const devtools = await page.context().newCDPSession(page)
    const fingers = (type: 'touchStart' | 'touchMove' | 'touchEnd', xs: number[]) =>
      devtools.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: xs.map((x, id) => ({ x, y, id })),
      })
    await fingers('touchStart', [middle - 30, middle + 30])
    for (const apart of [45, 60, 75, 90]) {
      await fingers('touchMove', [middle - apart, middle + apart])
    }
    await fingers('touchEnd', [])
    await expect.poll(async () => (await place(page))[2]).toBeGreaterThan(whole[2] * 1.8)

    const [x] = await place(page)
    await fingers('touchStart', [middle])
    for (const by of [20, 40, 60]) await fingers('touchMove', [middle + by])
    await fingers('touchEnd', [])
    await expect.poll(async () => (await place(page))[0]).toBeGreaterThan(x + 30)
    // Nobody was pressed.
    await expect(page).toHaveURL(new RegExp(`${TREE}$`))
    await page.getByTestId('familyTree.whole').click()
    await expect.poll(() => place(page)).toEqual(whole)
  })

  test('test_the_keyboard_walks_from_relative_to_relative', async ({ page }) => {
    await openTree(page)
    await card(page, '1').focus()
    await page.keyboard.press('ArrowUp')
    await expect(card(page, '2')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(card(page, '3')).toBeFocused()
    const mother = await nameOf(page, '3')
    await page.keyboard.press('Enter')
    await expect(spoken(page, '1')).toHaveText(new RegExp(`^${mother}`))
    await expect(card(page, '1')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('person.header')).toContainText(mother)
  })

  test('test_only_cards_in_the_page_ask_for_their_portrait', async ({ page }) => {
    const asked = new Set<string>()
    page.on('request', (request) => {
      const { pathname } = new URL(request.url())
      if (pathname.startsWith(`${FAMILY.api}/portraits/`)) asked.add(pathname)
    })
    await openTree(page)
    const faces = chart(page).locator('img')
    await expect
      .poll(() => faces.first().evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0)
    await page.waitForLoadState('networkidle')
    const mounted = await faces.evaluateAll((images) =>
      images.map((image) => new URL((image as HTMLImageElement).src).pathname)
    )

    expect([...asked].filter((one) => !mounted.includes(one))).toEqual([])
  })

  test('test_the_table_tells_the_same_and_leads_to_the_same_places', async ({ page }) => {
    await openTree(page)
    const father = await nameOf(page, '2')
    await page.getByTestId('familyTree.view.table').click()
    const row = page.locator('[data-testid="familyTree.row"][data-place="2"]')
    await expect(row).toContainText(father)
    await row.getByRole('link').click()
    await expect(page.getByTestId('person.header')).toContainText(father)
    await page.getByTestId('back').click()
    await expect(page).toHaveURL(new RegExp(`${TREE}\\?look=table$`))
    await row.getByTestId('familyTree.from').click()
    await expect(page.getByTestId('familyTree.row').first()).toContainText(father)
  })

  test('test_with_less_motion_the_next_focus_is_just_there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openTree(page)
    await card(page, '2').click()
    await expect(page.getByTestId('familyTree.focus')).toBeVisible()
    await expect(chart(page).locator('[data-tree-stage] > div')).toHaveCSS(
      'transition-duration',
      '0s'
    )
  })

  test('test_the_tree_takes_the_whole_screen_and_gives_it_back', async ({ page }) => {
    await page.goto(FAMILY.path)
    await page.getByTestId('nav.more').click()
    await page.getByTestId('more.familyTree').click()
    await still(page)
    const steps = await page.evaluate(() => history.length)
    const [, , fitted] = await place(page)
    await page.getByTestId('familyTree.zoomIn').click()
    await expect.poll(async () => (await place(page))[2]).not.toBe(fitted)
    const [, , leaf] = await place(page)
    await enterWholeScreen(page)
    await expect(page.getByRole('navigation')).toHaveCount(0)
    expect((await place(page))[2]).toBe(leaf)

    // Turned on its side.
    const { width, height } = page.viewportSize()!
    await page.setViewportSize({ width: height, height: width })
    await expect.poll(async () => (await chart(page).boundingBox())!.width).toBe(height)
    await page.setViewportSize({ width, height })

    const father = await nameOf(page, '2')
    await page.getByTestId('familyTree.toFocus').click()
    await still(page)
    await card(page, '2').click()
    await expect(spoken(page, '1')).toHaveText(new RegExp(`^${father}`))
    await expect(page.getByTestId('stage.leave')).toBeVisible()
    await page.goBack()
    await expect(page.getByTestId('stage.enter')).toBeFocused()
    await expect(page.getByTestId('familyTree.focus')).toContainText(father)
    await expect(page).toHaveURL(/\?focus=[^&]+$/)

    // In again, out with Escape, and in a last time: one step back is one step.
    await enterWholeScreen(page)
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('stage.enter')).toBeFocused()
    await enterWholeScreen(page)
    expect(await page.evaluate(() => history.length)).toBe(steps + 1)
    await page.reload()
    await expect(page.getByTestId('stage.enter')).toBeVisible()
    await expect(page.getByTestId('familyTree.focus')).toContainText(father)
    await expect.poll(() => page.evaluate(() => 'wholeStage' in history.state)).toBe(false)
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`${FAMILY.path}$`))
  })

  test('test_a_person_met_from_the_whole_screen_leads_back_to_the_page', async ({ page }) => {
    await openTree(page)
    await enterWholeScreen(page)
    await card(page, '1').click()
    await expect(page.getByTestId('person.header')).toBeVisible()
    await page.goBack()
    await expect(card(page, '1')).toBeVisible()
    await expect(page.getByTestId('stage.enter')).toBeVisible()
    await expect.poll(() => page.evaluate(() => 'wholeStage' in history.state)).toBe(false)
  })

  for (const theme of THEMES) {
    test(`test_the_tree_over_the_whole_screen_has_nothing_of_the_page_${theme}`, async ({
      page,
      browserName,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await prefer(page, 'es', theme)
      await openTree(page)
      await enterWholeScreen(page)
      await expectWholeScreen(page, {
        drawing: '[data-testid="familyTree.chart"]',
        ...DRAWING,
        browserName,
      })
      await page.getByTestId('stage.leave').click()
      await expect(page.getByTestId('stage.enter')).toBeFocused()
      await expect(page.getByRole('navigation').last()).toBeVisible()
    })
  }

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`test_the_family_tree_fits_and_is_accessible_${language}_${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 740 })
        await prefer(page, language, theme)
        for (const { name, open } of VIEWS) {
          await test.step(name, async () => {
            await open(page)
            await expect(page.locator('html')).toHaveAttribute('lang', language)
            await expectNoOverflow(page, name, DRAWING)
            await expectLargeTargets(page)
            await expectNoSeriousViolations(page)
          })
        }
      })
    }
  }

  test('test_the_family_tree_at_200_percent_and_on_a_desk_still_fits', async ({ page }) => {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(viewport)
      for (const { name, open } of VIEWS) {
        await open(page)
        await expectNoOverflow(page, `${name} at ${viewport.width}`, DRAWING)
        await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
        await expectNoOverflow(page, `${name} at 200 % and ${viewport.width}`, DRAWING)
      }
    }
  })
})
