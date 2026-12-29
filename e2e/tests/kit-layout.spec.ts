import type { Page } from '@playwright/test'
import { expectNoOverflow, expectNoSeriousViolations } from '../accessibility.ts'
import { expect, test } from '../fixtures.ts'
import { tabKey } from '../keyboard.ts'

/**
 * The layout primitives, each on its own page of the kit, against the numbers of
 * docs/design/DESIGN.md ("Layout & Spacing"): a phone of 360 and 390 px, the narrow rail at
 * 1024 px, the design's own 1440 px, and a window past the limit of the content.
 */
const PAGES = [
  'app-frame',
  'split',
  'columns',
  'first-visit-frame',
  'navigation',
  'chosen',
] as const
const PHONES = [360, 390]
const RAIL = 264
const RAIL_NARROW = 88
const PAD = 32
const PAD_NARROW = 24
const GUTTER = 16
const COLUMN_MAX = 560
const CONTENT_MAX = 1240
const FIRST_VISIT_MAX = 920

// The kit is in no production build: it runs on the development server.
test.use({ baseURL: `http://127.0.0.1:${process.env.KIT_PORT}` })

async function openLayout(page: Page, name: (typeof PAGES)[number], width: number, height = 900) {
  await page.setViewportSize({ width, height })
  await page.goto(`/__kit/${name}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

interface Box {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

/** Where something is in the window, to the hundredth of a pixel. */
async function boxOf(page: Page, selector: string): Promise<Box> {
  return page.locator(selector).evaluate((element) => {
    const { left, top, right, bottom, width, height } = element.getBoundingClientRect()
    const round = (value: number) => Math.round(value * 100) / 100
    return {
      ...{ left: round(left), top: round(top), right: round(right), bottom: round(bottom) },
      ...{ width: round(width), height: round(height) },
    }
  })
}

const region = (name: string) => `[data-region="${name}"]`
const part = (name: string) => `[data-part="${name}"]`
const testId = (id: string) => `[data-testid="${id}"]`

/** A share of the content is a fraction of a pixel off a whole number: half a pixel is the same place. */
function expectAt(box: Box, expected: Partial<Box>, message: string) {
  for (const [side, value] of Object.entries(expected)) {
    expect(
      Math.abs(box[side as keyof Box] - value),
      `${message}: ${side} ${box[side as keyof Box]}`
    )
      // Never more than half a pixel from what the design says.
      .toBeLessThanOrEqual(0.5)
  }
}

/** Whatever scrolls by itself inside the page: there should be nothing. */
const innerScrollers = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((element) => /auto|scroll/.test(getComputedStyle(element).overflowY))
      .filter((element) => element.scrollHeight > element.clientHeight + 1)
      .map((element) => element.outerHTML.slice(0, 80))
  )

test.describe('layout primitives of the kit', () => {
  for (const name of PAGES) {
    for (const width of PHONES) {
      test(`test_${name}_has_nothing_past_the_edge_at_${width}_px_in_both_languages_and_at_200_%_text`, async ({
        page,
      }) => {
        await openLayout(page, name, width, 844)

        for (const language of ['es', 'en']) {
          await page.getByTestId(`shell.language.${language}`).click()
          await expect(page.locator('html')).toHaveAttribute('lang', language)
          await expectNoOverflow(page, `${language} at ${width}`)
          await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
          await expectNoOverflow(page, `${language} at ${width} and 200 %`)
          await page.evaluate(() => (document.documentElement.style.fontSize = ''))
        }
        // Every target that is there: the rail and what is in it are not displayed on a phone.
        const small = await page.evaluate(() =>
          [...document.querySelectorAll('button, a, input')]
            .filter((element) => element.checkVisibility())
            .map((element) => ({ element, box: element.getBoundingClientRect() }))
            .filter(({ box }) => box.width < 44 || box.height < 44)
            .map(({ element, box }) => `${box.width}x${box.height} ${element.textContent}`)
        )
        expect(small).toEqual([])
      })
    }

    for (const [width, theme] of [
      [360, 'light'],
      [360, 'dark'],
      [1024, 'dark'],
      [1440, 'light'],
    ] as const) {
      test(`test_axe_finds_no_serious_violations_in_${name}_at_${width}_px_in_the_${theme}_theme`, async ({
        page,
      }) => {
        await openLayout(page, name, width)
        await page.getByTestId(`shell.theme.${theme}`).click()
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
        // The colours are on their way to those of the theme once the choice is drawn: axe
        // waits for the fades it finds, and one that is replaced meanwhile never ends.
        await expect(page.getByTestId(`shell.theme.${theme}`)).toHaveAttribute(
          'aria-pressed',
          'true'
        )

        await expectNoSeriousViolations(page)
      })
    }
  }

  test('test_at_1440_px_the_frame_is_a_rail_of_264_px_a_top_line_of_64_px_and_the_page_beside_them', async ({
    page,
  }) => {
    await openLayout(page, 'app-frame', 1440)
    const content = 1440 - RAIL - 2 * PAD

    expect(content).toBe(1112)
    expectAt(
      await boxOf(page, region('rail')),
      { left: 0, top: 0, width: RAIL, height: 900 },
      'rail'
    )
    expectAt(
      await boxOf(page, region('top-line')),
      { left: RAIL + PAD, top: 0, width: content, height: 64 },
      'top line'
    )
    expectAt(await boxOf(page, region('content')), { left: RAIL + PAD, width: content }, 'page')
    // What stands in a region is as wide as the region gives it.
    expectAt(await boxOf(page, testId('kitLayout.rail')), { left: 0, width: RAIL }, 'in the rail')
    expectAt(
      await boxOf(page, testId('kitLayout.content')),
      { left: RAIL + PAD, width: content },
      'in the page'
    )
    await expect(page.locator(region('nav'))).toBeHidden()
    await expect(page.getByTestId('kitLayout.nav')).toBeHidden()
  })

  test('test_from_1024_to_1279_px_the_rail_is_88_px_and_the_padding_24_px', async ({ page }) => {
    for (const width of [1024, 1279]) {
      await openLayout(page, 'app-frame', width)
      const content = width - RAIL_NARROW - 2 * PAD_NARROW

      expectAt(await boxOf(page, region('rail')), { left: 0, width: RAIL_NARROW }, `rail ${width}`)
      expectAt(
        await boxOf(page, region('content')),
        { left: RAIL_NARROW + PAD_NARROW, width: content },
        `page ${width}`
      )
      expectAt(
        await boxOf(page, region('top-line')),
        { left: RAIL_NARROW + PAD_NARROW, width: content },
        `top line ${width}`
      )
    }

    await page.setViewportSize({ width: 1280, height: 900 })
    expectAt(await boxOf(page, region('rail')), { width: RAIL }, 'rail 1280')
    expectAt(
      await boxOf(page, region('content')),
      { left: RAIL + PAD, width: 1280 - RAIL - 2 * PAD },
      'page 1280'
    )
  })

  test('test_past_1240_px_the_content_grows_no_more_and_stands_in_the_middle_of_what_the_rail_leaves', async ({
    page,
  }) => {
    await openLayout(page, 'app-frame', 1920)
    const left = RAIL + (1920 - RAIL - CONTENT_MAX) / 2

    expectAt(await boxOf(page, region('content')), { left, width: CONTENT_MAX }, 'page')
    expectAt(await boxOf(page, region('top-line')), { left, width: CONTENT_MAX }, 'top line')
    expectAt(await boxOf(page, region('rail')), { left: 0, width: RAIL }, 'rail')
  })

  test('test_below_1024_px_the_frame_is_the_top_line_one_column_and_the_navigation_at_the_foot', async ({
    page,
  }) => {
    for (const width of [...PHONES, 1023]) {
      await openLayout(page, 'app-frame', width, 844)
      // From 600 px on the column is 560 px at most, in the middle.
      const column = Math.min(width - 2 * GUTTER, COLUMN_MAX)
      const left = (width - column) / 2

      await expect(page.locator(region('rail'))).toBeHidden()
      await expect(page.getByTestId('kitLayout.rail')).toBeHidden()
      expectAt(
        await boxOf(page, region('top-line')),
        { left, top: 0, width: column, height: 68 },
        `top line ${width}`
      )
      expectAt(await boxOf(page, region('content')), { left, width: column }, `page ${width}`)
      expectAt(
        await boxOf(page, region('nav')),
        { left: 0, width, bottom: 844 },
        `navigation ${width}`
      )
      const [top, content, nav] = await Promise.all(
        ['top-line', 'content', 'nav'].map((name) => boxOf(page, region(name)))
      )
      expect(top.bottom, `${width}`).toBeLessThanOrEqual(content.top)
      expect(content.top, `${width}`).toBeLessThan(nav.top)
    }
  })

  for (const [width, height] of [
    [360, 844],
    [1440, 900],
  ]) {
    test(`test_the_document_is_the_one_thing_that_scrolls_at_${width}_px_and_the_top_line_stays`, async ({
      page,
    }) => {
      await openLayout(page, 'app-frame', width, height)
      expect(await innerScrollers(page)).toEqual([])

      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))

      expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100)
      expectAt(await boxOf(page, 'rt-app-frame header'), { top: 0 }, 'top line')
      if (width < 1024) {
        expectAt(await boxOf(page, region('nav')), { bottom: height }, 'navigation')
      } else {
        expectAt(await boxOf(page, region('rail')), { top: 0, height }, 'rail')
      }
      expect(await innerScrollers(page)).toEqual([])
    })
  }

  for (const [width, regions] of [
    [360, ['skip', 'top-line', 'content', 'nav']],
    [1440, ['skip', 'rail', 'top-line', 'content']],
  ] as const) {
    test(`test_the_tab_key_goes_through_the_regions_in_the_order_of_the_eye_at_${width}_px_and_nothing_it_stops_at_is_covered`, async ({
      page,
      browserName,
    }) => {
      await openLayout(page, 'app-frame', width, width < 1024 ? 844 : 900)
      // The stops that are there: a phone has no rail and a desktop no navigation at its foot.
      const stops = await page.evaluate(
        () =>
          [...document.querySelectorAll('rt-app-frame :is(a, button)')].filter((stop) =>
            stop.checkVisibility()
          ).length
      )
      const readStop = () =>
        page.evaluate(() => {
          const focused = document.activeElement!
          const box = focused.getBoundingClientRect()
          const edge = (selector: string, side: 'top' | 'bottom', none: number) => {
            const bar = document.querySelector<HTMLElement>(selector)
            return bar?.offsetParent ? bar.getBoundingClientRect()[side] : none
          }
          return {
            region: focused.closest('[data-region]')?.getAttribute('data-region') ?? 'skip',
            name: focused.textContent.trim(),
            ...{ top: box.top, bottom: box.bottom, left: box.left, right: box.right },
            under: edge('rt-app-frame header', 'bottom', 0),
            over: edge('[data-region="nav"]', 'top', innerHeight),
            ring: getComputedStyle(focused).outlineStyle,
          }
        })
      const met: string[] = []

      for (let stop = 0; stop < stops; stop++) {
        await page.keyboard.press(tabKey(browserName))
        // WebKit brings what has the focus into view a moment after it has it.
        await expect
          .poll(async () => {
            const { region, top, bottom, under, over } = await readStop()
            return region !== 'content' || (top >= under && bottom <= over)
          })
          .toBe(true)
        const at = await readStop()
        if (met.at(-1) !== at.region) met.push(at.region)
        // On the screen, with its ring, and in the page clear of what stays over it.
        expect(at.ring, at.name).toBe('solid')
        expect(at.left, at.name).toBeGreaterThanOrEqual(0)
        expect(at.right, at.name).toBeLessThanOrEqual(width)
        expect(at.top, at.name).toBeGreaterThanOrEqual(0)
        if (at.region === 'content') {
          expect(at.top, at.name).toBeGreaterThanOrEqual(at.under)
          expect(at.bottom, at.name).toBeLessThanOrEqual(at.over)
        }
      }

      expect(stops).toBeGreaterThan(20)
      expect(met).toEqual(regions)
    })
  }

  test('test_the_first_stop_of_the_keyboard_skips_rail_and_top_line', async ({
    page,
    browserName,
  }) => {
    await openLayout(page, 'app-frame', 1440)
    const skip = page.getByRole('button', { name: 'Saltar al contenido' })
    await expect(skip).not.toBeInViewport()

    await page.keyboard.press(tabKey(browserName))
    await expect(skip).toBeFocused()
    await expect(skip).toBeInViewport()
    await page.keyboard.press('Enter')

    await expect(page.locator('rt-app-frame main')).toBeFocused()
    await page.keyboard.press(tabKey(browserName))
    expect(
      await page.evaluate(() =>
        document.activeElement?.closest('[data-region]')?.getAttribute('data-region')
      )
    ).toBe('content')
  })

  test('test_at_1440_px_a_stage_and_its_panel_are_708_and_380_px_24_px_apart_and_reach_the_foot', async ({
    page,
  }) => {
    await openLayout(page, 'split', 1440)
    const left = RAIL + PAD
    const foot = 900 - 24

    expectAt(await boxOf(page, part('main')), { left, width: 708, bottom: foot }, 'stage')
    expectAt(
      await boxOf(page, part('side')),
      { left: left + 708 + 24, width: 380, bottom: foot },
      'panel'
    )
    // The last thing of each part is what reaches the foot: the card under its tabs.
    expectAt(
      await boxOf(page, testId('kitLayout.split.main')),
      { left, width: 708, bottom: foot },
      'card of the stage'
    )
    expectAt(
      await boxOf(page, testId('kitLayout.split.side')),
      { width: 380, right: 1440 - PAD, bottom: foot },
      'card of the panel'
    )
    const [main, side] = await Promise.all(['main', 'side'].map((name) => boxOf(page, part(name))))
    expect(main.top).toBe(side.top)
  })

  test('test_the_side_panel_stays_between_360_and_400_px', async ({ page }) => {
    await openLayout(page, 'split', 1024)
    const narrow = 1024 - RAIL_NARROW - 2 * PAD_NARROW
    expectAt(await boxOf(page, part('side')), { width: 360 }, 'panel at 1024')
    expectAt(await boxOf(page, part('main')), { width: narrow - 24 - 360 }, 'stage at 1024')

    await page.setViewportSize({ width: 1920, height: 900 })
    expectAt(await boxOf(page, part('side')), { width: 400 }, 'panel at 1920')
    expectAt(await boxOf(page, part('main')), { width: CONTENT_MAX - 24 - 400 }, 'stage at 1920')
  })

  test('test_at_1440_px_inicio_is_560_and_520_px_and_the_page_of_a_person_540_px_and_the_rest', async ({
    page,
  }) => {
    await openLayout(page, 'split', 1440)
    const left = RAIL + PAD

    await page.getByTestId('kitLayout.split.kind.column').click()
    await expect(page.getByTestId('kitLayout.split')).toHaveAttribute('data-kind', 'column')
    expectAt(await boxOf(page, part('main')), { left, width: 560 }, 'column')
    expectAt(await boxOf(page, part('side')), { left: left + 560 + 32, width: 520 }, 'the rest')

    await page.getByTestId('kitLayout.split.kind.person').click()
    await expect(page.getByTestId('kitLayout.split')).toHaveAttribute('data-kind', 'person')
    expectAt(await boxOf(page, part('main')), { left, width: 540 }, 'person')
    expectAt(await boxOf(page, part('side')), { left: left + 540 + 40, width: 532 }, 'family')
  })

  for (const width of PHONES) {
    test(`test_at_${width}_px_the_side_follows_the_main_part_or_is_a_mode_of_the_page`, async ({
      page,
    }) => {
      await openLayout(page, 'split', width, 844)
      const column = width - 2 * GUTTER
      const main = page.getByTestId('kitLayout.split.main')
      const side = page.getByTestId('kitLayout.split.side')

      for (const kind of ['panel', 'column', 'person']) {
        await page.getByTestId(`kitLayout.split.kind.${kind}`).click()
        const [above, below] = await Promise.all(
          ['main', 'side'].map((name) => boxOf(page, part(name)))
        )
        expectAt(above, { left: GUTTER, width: column }, `main part of ${kind}`)
        expectAt(below, { left: GUTTER, width: column }, `side of ${kind}`)
        expect(above.bottom, kind).toBeLessThanOrEqual(below.top)
      }

      await page.getByTestId('kitLayout.split.phone.main').click()
      await expect(main).toBeVisible()
      await expect(side).toBeHidden()
      // Not displayed, so nobody hears it or reaches it with a key either.
      await expect(page.getByRole('group', { name: 'Parte lateral' })).toHaveCount(0)

      await page.getByTestId('kitLayout.split.phone.side').click()
      await expect(side).toBeVisible()
      await expect(main).toBeHidden()
      await expect(page.getByRole('group', { name: 'Parte principal' })).toHaveCount(0)
    })
  }

  test('test_a_desktop_shows_both_parts_whatever_a_phone_would_show', async ({ page }) => {
    await openLayout(page, 'split', 1024)

    for (const mode of ['main', 'side', 'both']) {
      await page.getByTestId(`kitLayout.split.phone.${mode}`).click()
      await expect(page.getByTestId(`kitLayout.split.phone.${mode}`)).toHaveAttribute(
        'aria-pressed',
        'true'
      )
      await expect(page.getByRole('group', { name: 'Parte principal' })).toBeVisible()
      await expect(page.getByRole('group', { name: 'Parte lateral' })).toBeVisible()
    }
  })

  test('test_at_1440_px_columns_are_equal_and_fill_the_content', async ({ page }) => {
    await openLayout(page, 'columns', 1440)
    const left = RAIL + PAD
    const content = 1112

    for (const [id, count, gap] of [
      ['groups', 3, 32],
      ['cards', 2, 12],
      ['list', 3, 12],
    ] as const) {
      const columns = page.locator(`${testId(`kitLayout.columns.${id}`)} > *`)
      await expect(columns).toHaveCount(count)
      const width = (content - gap * (count - 1)) / count
      const boxes = await columns.evaluateAll((all) =>
        all.map((column) => {
          const { left: x, top, width: wide } = column.getBoundingClientRect()
          return { left: x, top, width: wide }
        })
      )

      boxes.forEach((box, at) => {
        expect(Math.abs(box.left - (left + at * (width + gap))), `${id} ${at}`).toBeLessThan(0.5)
        expect(Math.abs(box.width - width), `${id} ${at}`).toBeLessThan(0.5)
        expect(box.top, `${id} ${at}`).toBe(boxes[0].top)
      })
    }
    await expect(page.getByRole('list').filter({ has: page.getByRole('listitem') })).toHaveCount(1)
  })

  for (const width of PHONES) {
    test(`test_at_${width}_px_columns_are_one_under_the_other_in_their_order`, async ({ page }) => {
      await openLayout(page, 'columns', width, 844)

      for (const id of ['groups', 'cards', 'list']) {
        const boxes = await page
          .locator(`${testId(`kitLayout.columns.${id}`)} > *`)
          .evaluateAll((all) =>
            all.map((column) => {
              const { left, top, bottom, width: wide } = column.getBoundingClientRect()
              return { left, top, bottom, width: wide }
            })
          )

        boxes.forEach((box, at) => {
          expect(box.left, `${id} ${at}`).toBe(GUTTER)
          expect(box.width, `${id} ${at}`).toBe(width - 2 * GUTTER)
          if (at > 0) expect(box.top, `${id} ${at}`).toBeGreaterThan(boxes[at - 1].bottom)
        })
      }
    })
  }

  test('test_at_1440_px_the_first_visit_is_one_column_of_920_px_under_the_name_and_the_language', async ({
    page,
    browserName,
  }) => {
    await openLayout(page, 'first-visit-frame', 1440)
    const left = (1440 - FIRST_VISIT_MAX) / 2

    expectAt(
      await boxOf(page, 'rt-first-visit-frame main'),
      { left, width: FIRST_VISIT_MAX },
      'column'
    )
    const [name, language, column] = await Promise.all(
      [testId('kitLayout.firstVisit.name'), region('language'), 'rt-first-visit-frame main'].map(
        (selector) => boxOf(page, selector)
      )
    )
    // The name of the tree at the top left, the language at the top right, the page under both.
    expectAt(name, { left: PAD }, 'name of the tree')
    expectAt(language, { right: 1440 - PAD }, 'language')
    expect(name.bottom).toBeLessThanOrEqual(column.top)
    expect(language.bottom).toBeLessThanOrEqual(column.top)
    // Lists that are one column on a phone are two cards side by side.
    const lists = await page
      .locator(`${testId('kitLayout.firstVisit.lists')} > *`)
      .evaluateAll((all) => all.map((list) => list.getBoundingClientRect().toJSON() as DOMRect))
    expect(lists).toHaveLength(2)
    expect(lists[0].top).toBe(lists[1].top)
    expect(Math.abs(lists[0].width - (FIRST_VISIT_MAX - 12) / 2)).toBeLessThan(0.5)
    expect(Math.abs(lists[1].right - (left + FIRST_VISIT_MAX))).toBeLessThan(0.5)
    await expect(page.locator('rt-first-visit-frame footer')).toHaveCount(0)

    // Read and reached in that order: the language before the page.
    await page.keyboard.press(tabKey(browserName))
    await expect(page.getByTestId('shell.theme.light')).toBeFocused()
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll('rt-first-visit-frame :is(a, button)')].map((stop) =>
          stop.closest('header') ? 'banner' : stop.closest('main') ? 'page' : 'foot'
        )
      )
    ).toEqual([...Array<string>(5).fill('banner'), ...Array<string>(5).fill('page')])
  })

  for (const width of [...PHONES, 700]) {
    test(`test_at_${width}_px_the_first_visit_is_one_column_with_the_language_at_its_foot`, async ({
      page,
    }) => {
      // Taller than the page, to see what holds the foot of the window.
      await openLayout(page, 'first-visit-frame', width, 1400)
      const column = Math.min(width - 2 * GUTTER, COLUMN_MAX)

      expectAt(
        await boxOf(page, 'rt-first-visit-frame main'),
        { left: (width - column) / 2, width: column },
        'column'
      )
      await expect(page.locator('rt-first-visit-frame header')).toBeHidden()
      const [main, foot, language] = await Promise.all(
        ['rt-first-visit-frame main', 'rt-first-visit-frame footer', testId('shell.language')].map(
          (selector) => boxOf(page, selector)
        )
      )
      expect(main.bottom).toBeLessThanOrEqual(foot.top)
      expectAt(foot, { bottom: 1400 }, 'foot')
      expect(language.bottom).toBeLessThanOrEqual(1400 - GUTTER)
      expect(language.top).toBeGreaterThan(main.bottom - 1)
      const lists = await page
        .locator(`${testId('kitLayout.firstVisit.lists')} > *`)
        .evaluateAll((all) => all.map((list) => list.getBoundingClientRect().toJSON() as DOMRect))
      expect(lists[1].top).toBeGreaterThan(lists[0].bottom)
      // Read and reached in that order: the page before the language.
      expect(
        await page.evaluate(() =>
          [...document.querySelectorAll('rt-first-visit-frame :is(a, button)')].map((stop) =>
            stop.closest('footer') ? 'foot' : stop.closest('main') ? 'page' : 'banner'
          )
        )
      ).toEqual([...Array<string>(5).fill('page'), ...Array<string>(5).fill('foot')])
    })
  }

  test('test_a_window_that_becomes_a_desktop_moves_the_language_from_the_foot_to_the_top', async ({
    page,
  }) => {
    await openLayout(page, 'first-visit-frame', 390, 844)
    await expect(page.locator('rt-first-visit-frame footer')).toBeVisible()
    await page.getByTestId('shell.language.en').click()

    await page.setViewportSize({ width: 1440, height: 900 })

    await expect(page.locator('rt-first-visit-frame footer')).toHaveCount(0)
    await expect(page.locator(`header ${region('language')}`)).toBeVisible()
    // The same choice, drawn once.
    await expect(page.getByTestId('shell.language.en')).toHaveCount(1)
    await expect(page.getByTestId('shell.language.en')).toHaveAttribute('aria-pressed', 'true')
  })

  test('test_reduced_motion_leaves_no_transition_in_the_frames', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const name of PAGES) {
      await openLayout(page, name, 1440)

      const moving = await page.evaluate(() =>
        [...document.querySelectorAll('body *')]
          .filter((element) => parseFloat(getComputedStyle(element).transitionDuration) > 0)
          .map((element) => element.outerHTML.slice(0, 120))
      )
      expect(moving, name).toEqual([])
    }
  })
})
