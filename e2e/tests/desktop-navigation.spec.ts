import type { Page } from '@playwright/test'
import { expectNoOverflow, expectNoSeriousViolations } from '../accessibility.ts'
import { ancestors, EVERYBODY } from '../cover.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import {
  addressOf,
  destination,
  DESTINATIONS,
  goTo,
  modeTab,
  openSearch,
  openYou,
  shareAction,
  wayBackToYourself,
  whoLooks,
  type Destination,
} from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import { sayNotNow } from '../who.ts'

/**
 * The app in a window of 1440 by 900, with a mouse and a keyboard: the rail, the top line,
 * the tabs of a page, "Más opciones" and the page about whoever looks. What each screen
 * holds is the business of the journeys of a phone; this is the way around them.
 */
const RAIL = 264
const RAIL_NARROW = 88
const COLUMN_MAX = 560
/** A target with a pointer (docs/design/DESIGN.md, "Desktop"). */
const TARGET = 44

/**
 * Every destination and every mode of it, with what says that its page is ready. A mode is
 * one of its own destination (`DESTINATIONS`), which the list cannot say row by row: the
 * helpers take it as it is.
 */
const PLACES: {
  destination: Destination
  mode?: string
  ready: string
  /** A drawing that is larger than its frame on purpose (`expectNoOverflow`). */
  movableIn?: string
}[] = [
  { destination: 'home', ready: 'cover.fact' },
  { destination: 'people', mode: 'fan', ready: 'fan.chart' },
  {
    destination: 'people',
    mode: 'familyTree',
    ready: 'familyTree.chart',
    movableIn: '[data-tree-stage]',
  },
  { destination: 'people', mode: 'sky', ready: 'sky.stars' },
  { destination: 'people', mode: 'list', ready: 'fan.table' },
  { destination: 'places', mode: 'map', ready: 'map.world', movableIn: '[data-map-stage]' },
  {
    destination: 'places',
    mode: 'journey',
    ready: 'journey.map',
    movableIn: '[data-journey-stage], [data-river-stage]',
  },
  // The map stands beside its countries.
  {
    destination: 'places',
    mode: 'countries',
    ready: 'map.table',
    movableIn: '[data-map-stage]',
  },
  { destination: 'time', mode: 'thread', ready: 'thread.person' },
  { destination: 'time', mode: 'lineEnds', ready: 'lineEnds.ends' },
  { destination: 'time', mode: 'timeline', ready: 'timeline.count' },
  { destination: 'surnames', mode: 'yours', ready: 'surnames.inOrder' },
  { destination: 'surnames', mode: 'reach', ready: 'surnames.thread' },
  { destination: 'surnames', mode: 'common', ready: 'surnames.ranked' },
  { destination: 'surnames', mode: 'generations', ready: 'surnames.generations' },
]

const region = (page: Page, name: string) => page.locator(`[data-region="${name}"]`)
const box = async (page: Page, name: string) => (await region(page, name).boundingBox())!
const field = (page: Page) => page.getByTestId('search.field').locator('input')

/** Every target that is displayed is large enough for a pointer. */
async function expectTargetsForAPointer(page: Page, message: string) {
  const small = await page.evaluate(
    (least) =>
      [...document.querySelectorAll('button, a, input')]
        .filter((element) => element.checkVisibility())
        .map((element) => ({ element, box: element.getBoundingClientRect() }))
        .filter(({ box }) => box.width < least || box.height < least)
        .map(({ element, box }) => `${box.width}x${box.height} ${element.textContent}`),
    TARGET
  )
  expect(small, message).toEqual([])
}

/** An answer to the keeper with this many notes that nobody has seen. */
const newNotes = (total: number) => {
  const createdAt = '2026-12-28T17:05:00.000Z'
  const note = { personId: null, page: null, text: 'Faltan fotos.', state: 'new', createdAt }
  const feedback = Array.from({ length: total }, (_, id) => ({ ...note, id, visitor: null }))
  return { feedback, page: 1, perPage: Math.max(50, total), total }
}

test.describe('the app on a desktop', () => {
  test('test_a_relative_unlocks_and_reaches_every_destination_and_every_mode_by_the_rail', async ({
    page,
  }) => {
    await page.goto(FAMILY.path)
    // Before the pages there is no navigation at all.
    await expect(page.getByTestId('unlock.name')).toHaveText(FAMILY.name)
    await expect(page.getByTestId('rail')).toHaveCount(0)
    await page.getByTestId('unlock.passphrase').locator('input').fill(FAMILY.passphrase)
    await page.getByTestId('unlock.submit').click()
    await sayNotNow(page)
    await expect(ancestors(page)).toHaveText(EVERYBODY)

    // The rail, with its words, and no bar at the foot.
    await expect(page.getByTestId('rail.tree')).toContainText(FAMILY.name)
    await expect(page.getByTestId('rail.note')).toHaveText('Privado: solo la familia')
    await expect(page.getByTestId('nav')).toBeHidden()
    expect((await box(page, 'rail')).width).toBe(RAIL)
    await expect(page.getByRole('main')).toHaveCount(1)

    for (const { destination: name, mode, ready } of PLACES) {
      await test.step(`${name} ${mode ?? ''}`, async () => {
        await goTo(page, name, mode as never)
        await expect(page.getByTestId(ready).first()).toBeVisible()
        expect(new URL(page.url()).pathname).toBe(addressOf(name, mode as never))
        // One destination is the current one, on every page under it, and one title.
        await expect(page.locator('[data-testid^="rail."][aria-current="page"]')).toHaveCount(1)
        await expect(destination(page, name)).toHaveAttribute('aria-current', 'page')
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
        if (mode === undefined) return
        // The tabs are those of the destination, and the one pressed keeps the focus.
        const modes = Object.keys(DESTINATIONS[name].modes)
        for (const tab of modes) await expect(modeTab(page, tab)).toBeVisible()
        // Its own row of tabs: a page can have others, as the panel beside the family tree.
        const row = page.getByRole('tablist').filter({ has: modeTab(page, mode) })
        await expect(row.getByRole('tab')).toHaveCount(modes.length)
        await expect(modeTab(page, mode)).toBeFocused()
      })
    }
  })

  test.describe('on a device that already entered', () => {
    test.use({ storageState: UNLOCKED_STATE })

    test('test_the_search_of_the_top_line_finds_a_person_and_opens_their_page', async ({
      page,
    }) => {
      await page.goto(addressOf('people', 'fan'))
      await expect(page.getByTestId('fan.chart')).toBeVisible()
      const search = page.getByTestId('topLine.search')
      const top = search.getByRole('searchbox', { name: 'Buscar a alguien por nombre o apellido' })
      await expect(search).toContainText('tecla')

      // The key goes to the field from anywhere but a field, and the page stays.
      await page.keyboard.press('/')
      await expect(top).toBeFocused()
      await expect(page.getByTestId('fan.chart')).toBeVisible()
      await page.keyboard.type('YORTÚ tarna')
      // Typing "/" in the field writes it: the key is for the rest of the page.
      await page.keyboard.press('/')
      await expect(top).toHaveValue('YORTÚ tarna/')
      await page.keyboard.press('Backspace')

      // The answers open under the field, 560px wide, and all of it goes by the keyboard.
      const panel = search.getByRole('group')
      const found = panel.getByTestId('people.person').first()
      await expect(found).toContainText('Yortu Tarnáblix')
      await expect(found).toContainText('tu abuelo')
      await expect(found.locator('mark')).toHaveText(['Yortu', 'Tarná'])
      expect((await panel.boundingBox())!.width).toBe(560)
      await expectNoSeriousViolations(page)
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await expect(top).toBeFocused()
      await page.keyboard.press('ArrowDown')
      await expect(panel).toBeVisible()
      await page.keyboard.press('ArrowDown')
      await expect(found).toBeFocused()
      await page.keyboard.press('ArrowUp')
      await expect(top).toBeFocused()
      // Nothing that was typed is in an address, and Enter goes to all of the answers.
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(new RegExp(`${FAMILY.path}/buscar$`))
      await expect(field(page)).toHaveValue('YORTÚ tarna')
      // The page that searches has the only field there is.
      await expect(search).toHaveCount(0)
      await page.getByTestId('people.person').first().click()

      await expect(page.getByTestId('person.header')).toContainText('Es tu abuelo paterno.')
      await expect(page).toHaveTitle(`Persona · ${FAMILY.name}`)
      await expect(page.getByTestId('topLine.search')).toBeInViewport()
      await page.getByTestId('back').click()
      await expect(field(page)).toHaveValue('YORTÚ tarna')
    })

    test('test_whoever_looks_sees_the_tree_as_somebody_else_and_comes_back_to_themself', async ({
      page,
    }) => {
      await page.goto(FAMILY.path)
      await expect(ancestors(page)).toHaveText(EVERYBODY)
      const who = whoLooks(page)
      await expect(who).toContainText('Solo miras. El árbol se dibuja desde')

      // As somebody else for a while, from the page of that person.
      await openSearch(page)
      await field(page).fill('yortu tarna')
      await page.getByTestId('people.person').first().click()
      const name = (await page.getByTestId('person.header').getByRole('heading').innerText()).trim()
      await page.getByTestId('person.seeAs').click()
      await expect(who).toContainText('Estás viendo el árbol como lo vería')
      await expect(who).toContainText(name)
      // The strip is for a phone: here the way back is a pill beside the name.
      await expect(page.getByTestId('topLine.strip')).toBeHidden()
      await expect(wayBackToYourself(page)).toHaveText('Volver a ti')
      await goTo(page, 'home')
      await expect(ancestors(page)).not.toHaveText(EVERYBODY)

      await wayBackToYourself(page).click()
      await expect(ancestors(page)).toHaveText(EVERYBODY)
      await expect(who).toContainText('Solo miras. El árbol se dibuja desde')

      // Who looks is said on the page about them, where it changes.
      await openYou(page)
      await expect(page.getByTestId('topLine.settings')).toHaveAttribute('aria-current', 'page')
      const change = page.getByTestId('who.change')
      await change.click()
      // What covers the page is a dialog in the middle of a desktop, not a sheet at its foot.
      const dialog = page.getByRole('dialog', { name: '¿Quién eres?' })
      await expect(dialog).toBeVisible()
      const placed = (await dialog.boundingBox())!
      expect(placed.width).toBeLessThanOrEqual(520)
      expect(Math.abs(placed.x + placed.width / 2 - 720)).toBeLessThanOrEqual(8)
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(change).toBeFocused()

      await change.click()
      await page.getByTestId('you.sheet.again').click()
      await expect(page).toHaveURL(new RegExp(`${FAMILY.path}/quien-soy$`))
      const chosen = page.getByTestId('who.person').nth(1)
      const somebody = (await chosen.locator('.type-name-row').innerText()).trim()
      await chosen.click()
      await expect(who).toContainText('Tú eres')
      await expect(who).toContainText(somebody)
      // Whoever said who they are never reads that they see the tree as themself.
      await expect(page.getByTestId('topLine.act')).toHaveCount(0)

      await openYou(page)
      await page.getByTestId('who.change').click()
      await page.getByTestId('you.sheet.watch').click()
      await expect(who).toContainText('Solo miras. El árbol se dibuja desde')
    })

    test('test_a_page_is_shared_from_more_options_and_the_focus_comes_back_to_them', async ({
      page,
    }) => {
      await page.goto(addressOf('people', 'fan'))
      await expect(page.getByTestId('fan.chart')).toBeVisible()
      const pill = page.getByTestId('moreOptions.open')
      const action = await shareAction(page, 'fan.share')

      // A popover under the pill, from its right edge: no veil, and the page stays in reach.
      const panel = page.getByTestId('moreOptions').getByRole('group', { name: 'Más opciones' })
      const [options, trigger] = [(await panel.boundingBox())!, (await pill.boundingBox())!]
      expect(options.width).toBe(400)
      expect(options.y).toBeGreaterThanOrEqual(trigger.y + trigger.height)
      expect(Math.abs(options.x + options.width - (trigger.x + trigger.width))).toBeLessThan(1)
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(action).toHaveText(/Compartir/)
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
      await expect(pill).toBeFocused()

      await (await shareAction(page, 'fan.share')).click()
      const card = page.getByTestId('share.card').getByRole('img')
      await expect(card).toBeVisible()
      await expect(panel).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
      await expect(pill).toBeFocused()
    })

    test('test_the_keyboard_skips_to_the_page_and_meets_the_frame_in_the_order_of_the_eye', async ({
      page,
    }) => {
      await page.goto(`${addressOf('time', 'thread')}?whole=1`)
      await expect(page.getByTestId('thread.person').first()).toBeVisible()

      await page.keyboard.press('Tab')
      const skip = page.getByRole('button', { name: 'Saltar al contenido' })
      await expect(skip).toBeFocused()
      await expect(skip).toBeInViewport()
      // After it come the rail with the tour at its foot, then the top line, then the page.
      const stops: string[] = []
      for (let press = 0; press < 10; press++) {
        await page.keyboard.press('Tab')
        stops.push(
          await page.evaluate(
            () =>
              document.activeElement?.closest('[data-region]')?.getAttribute('data-region') ?? ''
          )
        )
      }
      expect(stops.slice(0, 6)).toEqual(['rail', 'rail', 'rail', 'rail', 'rail', 'rail'])
      expect(stops.slice(6)).toEqual(['top-line', 'top-line', 'top-line', 'content'])

      for (let press = 0; press < 10; press++) await page.keyboard.press('Shift+Tab')
      await expect(skip).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('main')).toBeFocused()

      // At the foot of a long page the top line is still there, with the running head of the
      // page under it and beside the rail; what the page brings to its top stops under both.
      const links = page.getByTestId('thread.person').getByRole('link')
      await links.last().focus()
      await expect(links.last()).toBeInViewport()
      const running = page.locator('rt-running-head[data-shown] > div')
      await expect(running).toBeVisible()
      await links.nth(4).evaluate((link) => link.scrollIntoView({ block: 'start' }))
      const [line, head, brought] = [
        await box(page, 'top-line'),
        (await running.boundingBox())!,
        (await links.nth(4).boundingBox())!,
      ]
      expect(line.y).toBe(0)
      expect(Math.abs(head.y - (line.y + line.height))).toBeLessThan(1)
      expect(head.x).toBeGreaterThanOrEqual(RAIL)
      // As wide as the card of the line (desktop-running-head.spec.ts), not as a phone.
      const card = (await page.locator('rt-card:has(> div [rt-thread])').boundingBox())!
      expect(Math.abs(head.width - card.width)).toBeLessThan(1)
      expect(brought.y).toBeGreaterThanOrEqual(head.y + head.height)
      expect(brought.y).toBeLessThan(head.y + head.height + 48)
    })

    test('test_a_page_not_drawn_for_a_desktop_yet_keeps_one_column_and_the_others_take_the_width', async ({
      page,
    }) => {
      await page.goto(`${FAMILY.path}/datos`)
      await expect(page.getByTestId('facts.card').first()).toBeVisible()
      const [rail, column] = [await box(page, 'rail'), await box(page, 'content')]
      expect(column.width).toBe(COLUMN_MAX)
      // Centred in what the rail leaves, and nothing of the page reaches under the rail.
      const room = await page.evaluate(() => document.documentElement.clientWidth)
      expect(Math.abs(column.x - rail.width - (room - column.x - column.width))).toBeLessThan(1)
      const card = (await page.getByTestId('facts.card').first().boundingBox())!
      expect(card.x).toBeGreaterThanOrEqual(rail.width)
      expect(card.x + card.width).toBeLessThanOrEqual(room)
      await expectNoOverflow(page, 'the facts')

      // A drawing of Mi gente, and beside it the panel, as tall as each other.
      for (const [mode, chart, side] of [
        ['familyTree', 'familyTree.chart', 'familyTree.panel'],
        ['fan', 'fan.chart', 'fan.panel'],
        ['sky', 'sky.stars', 'sky.panel'],
      ] as const) {
        await page.goto(addressOf('people', mode))
        await expect(page.getByTestId(side)).toBeVisible()
        expect((await box(page, 'content')).width).toBeGreaterThan(1000)
        const [drawing, panel] = [
          (await page.getByTestId(chart).boundingBox())!,
          (await page.getByTestId(side).boundingBox())!,
        ]
        expect(panel.x).toBeGreaterThan(drawing.x + drawing.width)
        expect(Math.abs(panel.y + panel.height - drawing.y - drawing.height)).toBeLessThan(2)
        await expectNoOverflow(page, mode)
      }

      // In the window of a small laptop no button stands on what it moves.
      await page.setViewportSize({ width: 1024, height: 768 })
      for (const [mode, chart, stage] of [
        ['fan', 'fan.chart', '[role="application"]'],
        ['sky', 'sky.stars', '[data-star-stage]'],
      ] as const) {
        await page.goto(addressOf('people', mode))
        const pill = (await page.getByTestId('stage.enter').boundingBox())!
        const drawing = (await page.getByTestId(chart).locator(stage).boundingBox())!
        expect(drawing.y, mode).toBeGreaterThanOrEqual(pill.y + pill.height)
        expect(drawing.height, mode).toBeGreaterThan(250)
      }
      await page.setViewportSize({ width: 1440, height: 900 })

      await openYou(page)
      expect((await box(page, 'content')).width).toBeGreaterThan(1000)
      // Three columns of groups, side by side.
      const tops = await Promise.all(
        ['you.who', 'you.look', 'you.advanced'].map(
          async (card) => (await page.getByTestId(card).boundingBox())!.y
        )
      )
      expect(new Set(tops.map(Math.round)).size).toBe(1)
    })

    test.describe('with the notes of whoever keeps the tree', () => {
      // The answers are invented here, and a service worker would ask for them itself.
      test.use({ serviceWorkers: 'block' })

      for (const language of LANGUAGES) {
        for (const waiting of [0, 3, 42, 120]) {
          const counted = waiting === 0 ? '' : `_with_${waiting}_new_notes`
          test(`test_the_top_line_of_a_desktop_is_one_row_and_its_field_says_whole_words_${language}${counted}`, async ({
            page,
          }) => {
            await page.route(/\/feedback\?page=/, (route) =>
              route.fulfill({ json: newNotes(waiting) })
            )
            await prefer(page, language, 'light')
            await page.goto(FAMILY.path)
            await expect(page.getByTestId('topLine.act')).toBeVisible()
            const pill = page.getByTestId('topLine.settings').locator('rt-state-pill')
            await expect(pill).toHaveCount(waiting === 0 ? 0 : 1)
            for (const width of [1024, 1279, 1280, 1366, 1440]) {
              await page.setViewportSize({ width, height: 768 })
              const tops = await page
                .locator('[data-testid="topLine.search"], [data-testid="topLine.who"] > *')
                .evaluateAll((all) =>
                  all.map((one) => {
                    const { top, height } = one.getBoundingClientRect()
                    return { middle: Math.round(top + height / 2), height }
                  })
                )
              expect(tops).toHaveLength(4)
              const middles = tops.map(({ middle }) => middle)
              expect(
                Math.max(...middles) - Math.min(...middles),
                String(width)
              ).toBeLessThanOrEqual(1)
              expect(
                Math.max(...tops.map(({ height }) => height)),
                String(width)
              ).toBeLessThanOrEqual(48)
              const { needed, room } = await page
                .getByTestId('topLine.search')
                .locator('input')
                .evaluate((field: HTMLInputElement) => {
                  const words = document.createElement('span')
                  words.textContent = field.placeholder
                  words.style.cssText = `font: ${getComputedStyle(field).font}; position: absolute; white-space: nowrap`
                  document.body.append(words)
                  const needed = words.getBoundingClientRect().width
                  words.remove()
                  return { needed, room: field.clientWidth }
                })
              expect(needed, `the words of the field at ${width}`).toBeLessThanOrEqual(room)
            }
          })
        }
      }
    })

    test('test_the_places_take_the_width_with_their_countries_beside_the_drawing', async ({
      page,
    }) => {
      const drawings = [
        ['map', 'map.world', '[data-map-stage]', 'map.side', 'map.country'],
        ['journey', 'journey.map', '[data-journey-stage]', 'journey.side', 'journey.country'],
      ] as const
      for (const size of [
        { width: 1440, height: 900 },
        { width: 1024, height: 768 },
      ]) {
        await page.setViewportSize(size)
        for (const [mode, chart, stage, side, country] of drawings) {
          // Of the parents nobody knows the country: a step with some.
          await page.goto(`${addressOf('places', mode)}?step=4`)
          const map = page.getByTestId(chart)
          const panel = page.getByTestId(side)
          await expect(map).toBeVisible()
          await expect(panel.getByTestId(country).first()).toBeVisible()
          const [drawing, beside] = [
            (await map.locator(stage).boundingBox())!,
            (await panel.boundingBox())!,
          ]
          expect(beside.x, mode).toBeGreaterThan(drawing.x + drawing.width)
          expect(drawing.height, mode).toBeGreaterThan(250)
          if (mode === 'map') {
            // No button stands on what it moves.
            const pill = (await page.getByTestId('stage.enter').boundingBox())!
            expect(drawing.y).toBeGreaterThanOrEqual(pill.y + pill.height)
          }

          // A country opens in the panel, and nothing comes up over the drawing.
          await panel.getByTestId(country).first().click()
          await expect(panel.getByTestId('panel.place')).toBeVisible()
          await expect(page.getByTestId('map.panel')).toBeHidden()
          await expectNoOverflow(page, mode, {
            movableIn: '[data-map-stage], [data-journey-stage], [data-river-stage]',
          })
        }
      }
    })

    test('test_beside_the_narrow_rail_the_top_line_keeps_its_search_and_nothing_is_cut', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1024, height: 768 })
      await page.goto(FAMILY.path)
      await expect(ancestors(page)).toHaveText(EVERYBODY)

      expect((await box(page, 'rail')).width).toBe(RAIL_NARROW)
      // The icon over its word, each in one line: the five rows are as tall as each other.
      const rows = await page
        .locator('[data-testid^="rail."][href]')
        .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().height))
      expect(rows).toHaveLength(5)
      expect(new Set(rows).size).toBe(1)
      await expect(page.getByTestId('nav')).toBeHidden()
      expect(
        (await page.getByTestId('topLine.search').boundingBox())!.width
      ).toBeGreaterThanOrEqual(240)
      await expect(whoLooks(page)).toContainText('Solo miras. El árbol se dibuja desde')
      await expect(page.getByTestId('topLine.act')).toBeVisible()
      await expect(page.getByTestId('topLine.settings')).toBeVisible()
      await expectNoOverflow(page, 'narrow rail')
      await expectTargetsForAPointer(page, 'narrow rail')

      // Twice the text: the words break, the bars grow, and nothing leaves the window.
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, 'narrow rail at 200 %')
      await page.setViewportSize({ width: 1440, height: 900 })
      await expectNoOverflow(page, 'wide rail at 200 %')
    })

    for (const theme of THEMES) {
      test(`test_every_destination_fits_and_is_accessible_on_a_desktop_${theme}`, async ({
        page,
      }) => {
        await prefer(page, 'es', theme)
        for (const { destination: name, mode, ready, movableIn } of PLACES) {
          await test.step(`${name} ${mode ?? ''}`, async () => {
            await page.goto(addressOf(name, mode as never))
            await expect(page.getByTestId(ready).first()).toBeVisible()
            await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
            await expectNoOverflow(page, `${name} ${mode ?? ''}`, { movableIn })
            await expectTargetsForAPointer(page, `${name} ${mode ?? ''}`)
            await expectNoSeriousViolations(page)
          })
        }
        await test.step('the page about whoever looks', async () => {
          await page.goto(`${FAMILY.path}/tu`)
          await expect(page.getByTestId('you.close')).toBeVisible()
          await expectNoOverflow(page, 'you')
          await expectTargetsForAPointer(page, 'you')
          await expectNoSeriousViolations(page)
        })
      })
    }
  })
})
