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
/** Where the drawing is, and how near: "x y zoom". */
const place = async (page: Page) =>
  (await chart(page).getAttribute('data-window'))!.split(' ').map(Number)
/** What a screen reader says of a card. */
const spoken = (page: Page, id: string) => card(page, id).locator('.sr-only')
const nameOf = async (page: Page, id: string) =>
  (await spoken(page, id).textContent())!.split('. ')[0]

/** Neither gliding nor about to. */
async function still(page: Page) {
  // What was pressed shows in the page one frame later.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  )
  await expect(chart(page)).not.toHaveAttribute('data-moving')
}

/** Presses somebody. From afar they have no name, and the first tap comes nearer to them. */
async function choose(page: Page, id: string) {
  const size = await chart(page)
    .locator('rt-tree-card', { has: page.locator(`[data-mark="${id}"]`) })
    .getAttribute('data-size')
  if (size === 'mini') {
    await card(page, id).click()
    await still(page)
    await expect(card(page, id)).toBeInViewport()
  }
  await card(page, id).click()
}

async function openTree(page: Page, query = '') {
  await page.goto(`${TREE}${query}`)
  await expect(card(page, '1')).toBeVisible()
  await still(page)
}

/** What an edge of the stage, or a control over it, covers a part of. */
const cutCards = (page: Page) =>
  chart(page).evaluate((host) => {
    const box = (one: Element) => one.getBoundingClientRect()
    const stage = box(host.querySelector('[data-tree-stage]')!)
    const over = [
      ...host.querySelectorAll('button:not([data-tree-stage] *)'),
      ...host.querySelectorAll(
        '[data-testid="familyTree.higher"], [data-testid="familyTree.trail"]'
      ),
    ].map(box)
    return [...host.querySelectorAll('rt-tree-card')]
      .filter((card) => {
        const { left, right, top, bottom } = box(card)
        const isIn = right > stage.left && left < stage.right && bottom > stage.top
        if (!isIn || top >= stage.bottom) return false
        const line = over.at(-1)!
        // Hidden by the line over the top, which goes from side to side.
        if (line.width > stage.width - 2 && bottom <= line.bottom) return false
        const isWhole =
          left >= stage.left && right <= stage.right && top >= stage.top && bottom <= stage.bottom
        const isUnder = over.some(
          (one) => left < one.right && right > one.left && top < one.bottom && bottom > one.top
        )
        return !isWhole || isUnder
      })
      .map((card) => card.querySelector('[data-mark]')?.getAttribute('data-mark'))
  })

/** Up from whoever has the focus, by the fathers, until the line says that it goes on. */
async function climb(page: Page) {
  const edge = chart(page).locator('[data-kind="more"] button[data-mark]:focus')
  for (let steps = 0; steps < 15 && (await edge.count()) === 0; steps++) {
    await page.keyboard.press('ArrowUp')
    await still(page)
  }
  await expect(edge).toBeInViewport()
  return edge
}

/** The middle of the dot that is farthest up. */
const farthestDot = (page: Page) =>
  chart(page).evaluate((host) => {
    const dots = [...host.querySelectorAll('[data-dots]')].flatMap((path) =>
      [...path.getAttribute('d')!.matchAll(/M(\S+) (\S+)h0/g)].map(([, x, y]) => [+x, +y])
    )
    const [x, y] = dots.reduce((a, b) => (b[1] < a[1] ? b : a))
    host.scrollIntoView({ block: 'start', behavior: 'instant' })
    const from = host.querySelector('[data-tree-stage] > div')!.getBoundingClientRect()
    return { x: from.x + x, y: from.y + y }
  })

const VIEWS: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'whole tree', open: (page) => openTree(page) },
  { name: 'twelve generations', open: (page) => openTree(page, '?gen=12') },
  {
    name: 'everybody from afar',
    open: async (page) => {
      await openTree(page, '?gen=12')
      await page.getByTestId('familyTree.whole').click()
      await still(page)
      await expect(chart(page).locator('[data-dots]').first()).toBeAttached()
    },
  },
  {
    name: 'up a line',
    open: async (page) => {
      await openTree(page, '?gen=3')
      await card(page, '1').focus()
      await climb(page)
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/open=/)
      await still(page)
      await expect(page.getByTestId('familyTree.trail')).toBeVisible()
    },
  },
  {
    name: 'near',
    open: async (page) => {
      await openTree(page)
      const whole = chart(page).locator('[data-size="full"]')
      for (let times = 0; times < 5 && (await whole.count()) < 3; times++) {
        await page.getByTestId('familyTree.zoomIn').click()
        await still(page)
      }
      await expect(whole.nth(2)).toBeAttached()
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
    await choose(page, '2')
    await expect(spoken(page, '1')).toHaveText(new RegExp(`^${father}`))
    await expect(page).toHaveURL(/\?focus=[^&]+$/)
    await expect(page.getByTestId('familyTree.focus')).toContainText(father)
    await still(page)

    const before = await place(page)
    await page.getByTestId('familyTree.zoomIn').click()
    await expect.poll(() => place(page)).not.toEqual(before)
    await still(page)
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

  test('test_a_line_is_followed_up_step_by_step_and_the_way_back_is_there', async ({ page }) => {
    await openTree(page, '?gen=3')
    await card(page, '1').focus()
    const edge = await climb(page)
    await expect(edge.locator('.sr-only')).toHaveText(
      /^\d+ generaciones más arriba de .+\. Seguir esta línea$/
    )
    await edge.click()
    await expect(page).toHaveURL(/open=/)
    await still(page)
    const first = page.url()
    const trail = page.getByTestId('familyTree.trail')
    await expect(trail).toContainText(/Generación \d+/)
    expect(await cutCards(page)).toEqual([])

    // The next step is where the last one ended, and takes its place in the address.
    const opened = BigInt(`0x${first.split('open=')[1]}`)
    const parents = [2n * opened, 2n * opened + 1n].map(
      (parent) => `button[data-mark="${parent.toString(16)}+"]`
    )
    const next = chart(page).locator(parents.join()).first()
    await expect(next).toBeInViewport()
    await next.click()
    await expect(page).not.toHaveURL(first)
    await expect(page).toHaveURL(/open=[0-9a-f]+$/)
    await still(page)
    await expect(trail).toContainText(/Generación 2\d/)

    await trail.getByRole('button').first().click()
    await still(page)
    await expect(card(page, '1')).toBeInViewport()
    await expect(trail).toHaveCount(0)
    await page.getByTestId('familyTree.close').click()
    await expect(page).toHaveURL(new RegExp(`${TREE}\\?gen=3$`))
  })

  for (const [name, viewport] of Object.entries({
    phone: { width: 390, height: 844 },
    landscape: { width: 844, height: 390 },
    desk: { width: 1440, height: 900 },
  })) {
    test(`test_no_card_is_cut_before_anybody_moves_the_tree_${name}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      const parents = async () => {
        // In sight, and then whole: WebKit rounds the ratio of a card between two pixels.
        for (const id of ['1', '2', '3']) await expect(card(page, id)).toBeInViewport()
        expect(await cutCards(page)).toEqual([])
      }
      for (const query of ['', '?gen=12']) {
        await openTree(page, query)
        // In the page a low screen scrolls to all of the stage.
        await chart(page).evaluate((host) => host.scrollIntoView({ block: 'start' }))
        expect(await cutCards(page)).toEqual([])
        await expect(page.getByTestId('familyTree.higher')).toHaveText(
          /^\s*\d+ generaciones más arriba\s*$/
        )
        await enterWholeScreen(page)
        await still(page)
        await parents()
        // Another depth, and somebody else in the middle.
        const steps = page.getByTestId('familyTree.generations').getByRole('button')
        await (query === '' ? steps.last() : steps.first()).click()
        await expect(page).toHaveURL(query === '' ? /gen=7/ : /gen=11/)
        await still(page)
        await parents()
        const father = await nameOf(page, '2')
        await choose(page, '2')
        await expect(spoken(page, '1')).toHaveText(new RegExp(`^${father}`))
        await still(page)
        await expect(card(page, '1')).toBeInViewport()
        expect(await cutCards(page)).toEqual([])
      }
    })
  }

  test('test_the_tree_and_what_is_said_of_it_fit_a_phone_without_scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openTree(page)
    const known = (await page.getByTestId('familyTree.known').boundingBox())!
    const navigation = (await page.getByRole('navigation').last().boundingBox())!

    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    expect(known.y + known.height).toBeLessThanOrEqual(navigation.y)
  })

  test('test_a_far_ancestor_is_read_by_coming_nearer_without_a_new_focus', async ({ page }) => {
    await openTree(page)
    const depth = page.getByTestId('familyTree.generations')
    await expect(depth).toContainText('6 generaciones')
    await depth.getByRole('button').last().click()
    await expect(depth).toContainText('7 generaciones')
    await expect(page).toHaveURL(new RegExp(`${TREE}\\?gen=7$`))
    await page.getByTestId('familyTree.whole').click()
    await still(page)
    await expect(chart(page).locator('[data-dots]').first()).toBeAttached()

    const { x, y } = await farthestDot(page)
    await page.mouse.click(x, y)
    await still(page)
    const reached = chart(page).locator('[data-mark]:focus')
    await expect(reached).toBeInViewport()
    await expect(chart(page).locator('rt-tree-card:has([data-mark]:focus)')).toHaveAttribute(
      'data-size',
      /^(small|full)$/
    )
    await expect(page).toHaveURL(new RegExp(`${TREE}\\?gen=7$`))
    await expect(page.getByTestId('familyTree.trail')).toContainText('Generación')

    // Now that the name can be read, a tap puts them in the middle.
    const name = await nameOf(page, (await reached.getAttribute('data-mark'))!)
    await reached.click()
    await expect(spoken(page, '1')).toHaveText(new RegExp(`^${name}`))
  })

  test('test_a_drag_two_fingers_and_the_buttons_move_and_enlarge_it', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Two fingers need the DevTools protocol of Chrome')
    await openTree(page)
    await page.getByTestId('familyTree.whole').click()
    await still(page)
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
    await choose(page, '2')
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
    await still(page)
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
    await choose(page, '2')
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
