import type { Page } from '@playwright/test'
import { cutWords, expectLargeTargets, expectNoOverflow } from '../accessibility.ts'
import { expect, test } from '../fixtures.ts'
import { tabKey } from '../keyboard.ts'
import { LANGUAGES, prefer } from '../preferences.ts'

/**
 * The navigation of the app on its page of the kit (`/__kit/navigation`), against the
 * numbers of docs/design/DESIGN.md ("Phone", "Desktop", "Top line"): the bar at the foot of
 * a phone, the rail of a desktop, the top line in its four cases, "Más opciones" and the
 * branches. What fits, at 200 % text and in both themes, is in kit-layout.spec.ts with the
 * other pages of the layout.
 */
const PHONES = [360, 390]
const RAIL = 264
const RAIL_NARROW = 88
const TOP_LINE = 68
const TOP_LINE_DESKTOP = 64
/** The strip of whoever looks as somebody else, with 8px under it. */
const STRIP = 48
/** A pill of the bar, and the bar with its edge. */
const NAV_PILL = 62
const NAV = 69
const CASES = ['you', 'outside', 'looking', 'watching'] as const

// The kit is in no production build: it runs on the development server.
test.use({ baseURL: `http://127.0.0.1:${process.env.KIT_PORT}` })

async function open(page: Page, width: number, height = 900) {
  await page.setViewportSize({ width, height })
  await page.goto('/__kit/navigation')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const region = (page: Page, name: string) => page.locator(`[data-region="${name}"]`)
const box = async (page: Page, name: string) => (await region(page, name).boundingBox())!
const heights = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height))
const sayWhoLooks = (page: Page, who: (typeof CASES)[number]) =>
  page.getByTestId(`kitLayout.case.${who}`).click()

test.describe('the navigation of the kit', () => {
  for (const width of PHONES) {
    for (const language of LANGUAGES) {
      test(`test_with_text_at_200_percent_no_word_of_the_two_bars_is_cut_on_a_phone_of_${width}_px_${language}`, async ({
        page,
      }) => {
        await prefer(page, language, 'light')
        await open(page, width, 740)
        await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
        const bars = page.locator('[data-region="top-line"] a, [data-region="top-line"] button')
        const pills = page.locator('[data-testid^="nav."]')
        const search = page.getByTestId('topLine.search')

        for (const who of CASES) {
          await sayWhoLooks(page, who)
          await expect(page.getByTestId('topLine.strip')).toHaveCount(who === 'looking' ? 1 : 0)
          expect(await cutWords(bars), who).toEqual([])
          await expectNoOverflow(page, `${who} at 200 %`)
          await expectLargeTargets(page)
          // Its word gave its room to who looks, and is still its name.
          await expect(search).toHaveAccessibleName(language === 'es' ? 'Buscar' : 'Search')
          expect((await search.boundingBox())!.width).toBe(52)
          const [line, nav] = [await box(page, 'top-line'), await box(page, 'nav')]
          // What the two keep of a phone of 740px: less than half, the strip included.
          expect(line.height + nav.height, who).toBeLessThan(740 / 2)
        }

        // Every destination keeps its word, whole, in two rows.
        expect(await cutWords(pills)).toEqual([])
        const tops = await pills.evaluateAll((all) =>
          all.map((pill) => pill.getBoundingClientRect().top)
        )
        expect(new Set(tops).size).toBe(2)
      })
    }
  }

  for (const width of PHONES) {
    test(`test_a_phone_of_${width}_px_has_five_words_of_one_line_at_its_foot_and_no_rail`, async ({
      page,
    }) => {
      await open(page, width, 740)

      await expect(region(page, 'rail')).toBeHidden()
      await expect(page.getByTestId('rail.home')).toBeHidden()
      const words = ['Inicio', 'Mi gente', 'Lugares', 'Tiempo', 'Apellidos']
      await expect(page.locator('[data-testid^="nav."]')).toHaveText(words)
      // The longest word is one line: every pill is 62px, in a bar of 68px and its edge.
      expect(await heights(page, '[data-testid^="nav."]')).toEqual(words.map(() => NAV_PILL))
      const bar = await box(page, 'nav')
      expect([bar.x, bar.width, bar.height, bar.y + bar.height]).toEqual([0, width, NAV, 740])
      // The first one is this page, and says so.
      await expect(page.locator('[data-testid^="nav."][aria-current="page"]')).toHaveText([
        'Inicio',
      ])
    })

    test(`test_the_top_line_of_a_phone_of_${width}_px_is_68_px_in_each_case_and_does_not_scroll_away`, async ({
      page,
    }) => {
      await open(page, width, 740)

      for (const who of CASES) {
        await sayWhoLooks(page, who)
        const chip = page.getByTestId('topLine.you')
        // The chip and the search in one row, each one line or two short ones of 52px.
        expect((await chip.boundingBox())!.height, who).toBe(52)
        expect((await page.getByTestId('topLine.search').boundingBox())!.height, who).toBe(52)
        await expect(page.getByTestId('topLine.who')).toBeHidden()
        await expect(page.getByTestId('topLine.strip')).toHaveCount(who === 'looking' ? 1 : 0)
        const line = await box(page, 'top-line')
        // The strip of whoever looks as another person is a row of its own under the line.
        expect(line.height, who).toBe(who === 'looking' ? TOP_LINE + STRIP + 8 : TOP_LINE)
      }

      await sayWhoLooks(page, 'looking')
      await expect(page.getByTestId('topLine.you')).toHaveText(/Como\s+Fermín/)
      await expect(page.getByTestId('topLine.strip')).toHaveText(
        /Ves lo que vería Fermín\s+Volver a ti/
      )
      await page.getByTestId('kitLayout.branch.open').scrollIntoViewIfNeeded()
      expect((await box(page, 'top-line')).y).toBe(0)
      // The way back is the strip itself: one press, and nobody is looked as any more.
      await page.getByTestId('topLine.back').click()
      await expect(page.getByTestId('topLine.strip')).toHaveCount(0)
      await expect(page.getByTestId('topLine.you')).toHaveText(/Tú\s+Aldara/)
    })
  }

  for (const language of LANGUAGES) {
    test(`test_the_count_of_the_inbox_takes_no_room_from_who_looks_on_a_phone_of_360_px_${language}`, async ({
      page,
    }) => {
      await prefer(page, language, 'light')
      await open(page, 360, 740)
      await page.getByTestId('kitLayout.news').click()
      const bars = page.locator('[data-region="top-line"] a')

      for (const isLarge of [false, true]) {
        if (isLarge) await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
        for (const who of CASES) {
          await sayWhoLooks(page, who)
          const chip = page.getByTestId('topLine.you')
          await expect(chip.locator('rt-state-pill')).toBeVisible()
          expect(await cutWords(bars), who).toEqual([])
          await expectNoOverflow(page, who)
          if (!isLarge) expect((await chip.boundingBox())!.height, who).toBe(52)
        }
      }
    })
  }

  for (const [width, rail] of [
    [1024, RAIL_NARROW],
    [1440, RAIL],
  ] as const) {
    test(`test_a_desktop_of_${width}_px_has_a_rail_of_${rail}_px_and_no_bar_at_its_foot`, async ({
      page,
    }) => {
      await open(page, width)

      await expect(region(page, 'nav')).toBeHidden()
      await expect(page.getByTestId('nav.home')).toBeHidden()
      expect((await box(page, 'rail')).width).toBe(rail)
      // Five rows as tall as each other: beside the icon where the rail is wide, under it
      // where it is narrow, and a word is one line either way.
      const rows = await heights(page, '[data-testid^="rail."][href]')
      expect(rows).toHaveLength(5)
      expect(new Set(rows).size).toBe(1)
      await expect(page.locator('[data-testid^="rail."][aria-current="page"]')).toHaveText(/Inicio/)
      // The name of the tree and the quiet line need the wide rail; a reader has them always.
      const tree = page.getByTestId('rail.tree')
      await expect(tree).toContainText('Familia Montefrío')
      expect((await tree.boundingBox())!.width > 1).toBe(width === 1440)

      for (const who of CASES) {
        await sayWhoLooks(page, who)
        await expect(page.getByTestId('topLine.you')).toBeHidden()
        await expect(page.getByTestId('topLine.strip')).toBeHidden()
        await expect(page.getByTestId('topLine.act')).toHaveCount(
          who === 'looking' || who === 'watching' ? 1 : 0
        )
        const search = (await page.getByTestId('topLine.search').boundingBox())!
        // The search keeps its room whatever the right side has to say.
        expect(search.width, who).toBeGreaterThanOrEqual(width === 1440 ? 320 : 240)
        expect(search.width, who).toBeLessThanOrEqual(460)
        await expectNoOverflow(page, `${who} at ${width}`)
      }
      // With a short thing to say, the line is as tall as its token and the search 460px.
      await sayWhoLooks(page, 'you')
      await expect(page.getByTestId('topLine.who')).toHaveText(/Tú eres\s+Aldara Montefrío/)
      if (width === 1440) {
        expect((await box(page, 'top-line')).height).toBe(TOP_LINE_DESKTOP)
        expect((await page.getByTestId('topLine.search').boundingBox())!.width).toBe(460)
        await expect(page.getByTestId('topLine.search')).toContainText('tecla')
      }
    })
  }

  test('test_at_200_percent_text_the_narrow_rail_grows_and_its_words_stay_whole', async ({
    page,
  }) => {
    await open(page, 1024)
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))

    // 5.5rem: the words are twice as large and so is their room.
    expect((await box(page, 'rail')).width).toBe(RAIL_NARROW * 2)
    const rows = await heights(page, '[data-testid^="rail."][href]')
    expect(new Set(rows).size).toBe(1)
    for (const who of CASES) {
      await sayWhoLooks(page, who)
      await expectNoOverflow(page, `${who} at 200 %`)
    }
  })

  test('test_more_options_hang_under_their_pill_on_a_desktop_and_stand_in_the_page_on_a_phone', async ({
    page,
    browserName,
  }) => {
    await open(page, 1440)
    const pill = page.getByTestId('moreOptions.open')
    await pill.click()
    const row = page.getByTestId('kitLayout.share')
    await expect(row).toBeVisible()
    const panel = page.getByRole('group', { name: 'Más opciones' })
    const [options, trigger] = [(await panel.boundingBox())!, (await pill.boundingBox())!]
    expect(options.width).toBe(400)
    expect(options.y).toBeGreaterThanOrEqual(trigger.y + trigger.height)
    await page.keyboard.press(tabKey(browserName))
    await expect(row).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(pill).toBeFocused()

    await open(page, 390, 844)
    await pill.click()
    const [inPage, column] = [(await panel.boundingBox())!, await box(page, 'content')]
    // As wide as the page, under the row of the title: nothing reaches past the edge.
    expect([inPage.x, inPage.width]).toEqual([column.x, column.width])
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await row.click()
    await expect(panel).toHaveCount(0)
  })

  test('test_a_press_on_what_takes_no_focus_leaves_more_options_open_and_its_pill_closes_them', async ({
    page,
  }) => {
    await open(page, 390, 844)
    const pill = page.getByTestId('moreOptions.open')
    const panel = page.getByRole('group', { name: 'Más opciones' })
    await pill.click()
    const paper = (await panel.boundingBox())!
    const pressTheEdge = () => page.mouse.click(paper.x + paper.width / 2, paper.y + 6)

    // The edge of the paper here, and any button inside in Safari: the focus goes to what is
    // around it, before the click.
    await pressTheEdge()
    await expect(panel).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(pill).toBeFocused()

    await pill.click()
    await pressTheEdge()
    await pill.click()
    await expect(panel).toHaveCount(0)
  })

  test('test_the_branches_are_one_pill_that_opens_on_a_phone_and_four_tiles_on_a_desktop', async ({
    page,
  }) => {
    await open(page, 390, 844)
    const pill = page.getByTestId('kitLayout.branch.open')
    const tile = (name: string) => page.getByTestId(`kitLayout.branch.${name}`)
    await expect(pill).toHaveText(/Rama de Aurelio/)
    await expect(pill).toHaveAttribute('aria-expanded', 'false')
    await expect(tile('Obdulia')).toBeHidden()

    await pill.click()
    await expect(pill).toHaveAttribute('aria-expanded', 'true')
    await expect(tile('Aurelio')).toHaveAttribute('aria-pressed', 'true')
    await expect(tile('Clotilde')).toBeDisabled()
    await tile('Obdulia').click()
    // Choosing closes them again, and the pill says the new one.
    await expect(tile('Obdulia')).toBeHidden()
    await expect(pill).toHaveText(/Rama de Obdulia/)

    await open(page, 1440)
    await expect(pill).toBeHidden()
    const tiles = await Promise.all(
      ['Aurelio', 'Obdulia', 'Fermín', 'Clotilde'].map(
        async (name) => (await tile(name).boundingBox())!
      )
    )
    // Side by side, 56px tall at least, in the order of the four grandparents.
    expect(new Set(tiles.map(({ y }) => y)).size).toBe(1)
    expect(tiles.every(({ height }) => height >= 56)).toBe(true)
    expect(tiles.map(({ x }) => x)).toEqual([...tiles.map(({ x }) => x)].sort((a, b) => a - b))
  })
})
