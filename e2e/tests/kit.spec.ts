import type { Page } from '@playwright/test'
import { expectNoSeriousViolations } from '../accessibility.ts'
import { expect, test } from '../fixtures.ts'
import { tabKey } from '../keyboard.ts'

const THEMES = ['light', 'dark'] as const
/** Two phones, and a desktop. */
const WIDTHS = [360, 390, 1280]

// The kit is in no production build: it runs on the development server.
test.use({ baseURL: `http://127.0.0.1:${process.env.KIT_PORT}` })

async function openKit(page: Page, width = 390) {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/__kit')
  await expect(page.getByTestId('kit.dark')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

test.describe('ui-kit', () => {
  for (const width of WIDTHS) {
    test(`test_kit_has_no_horizontal_overflow_at_${width}_px`, async ({ page }) => {
      await openKit(page, width)

      for (const language of ['es', 'en']) {
        await page.getByTestId(`shell.language.${language}`).click()
        await expect(page.locator('html')).toHaveAttribute('lang', language)
        // An element past the edge counts even where the page itself does not scroll.
        const past = await page.evaluate(() =>
          [...document.querySelectorAll('body *')]
            .filter((element) => !element.closest('.sr-only'))
            .filter((element) => element.getBoundingClientRect().right > innerWidth + 0.5)
            .map((element) => element.outerHTML.slice(0, 120))
        )
        expect(past, language).toEqual([])
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        )
        expect(overflow, language).toBeLessThanOrEqual(0)
      }
    })

    for (const theme of THEMES) {
      test(`test_axe_finds_no_serious_violations_in_the_${theme}_kit_at_${width}_px`, async ({
        page,
      }) => {
        await openKit(page, width)
        await page.getByTestId(`shell.theme.${theme}`).click()
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)

        await expectNoSeriousViolations(page)
      })
    }
  }

  test('test_the_small_pieces_fit_a_phone_with_text_at_200_percent', async ({ page }) => {
    await openKit(page, 360)
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))

    for (const theme of THEMES) {
      for (const piece of [
        ...['faces', 'card', 'round', 'passphrase', 'people', 'who', 'options', 'relation'],
        ...['modes', 'look', 'note', 'table'],
      ]) {
        const past = await page.getByTestId(`kit.${theme}.${piece}`).evaluate((root) =>
          [root, ...root.querySelectorAll('*')]
            // What is typed in a field moves inside it: that is not a cut.
            .filter((element) => element.localName !== 'input')
            .filter(({ scrollWidth, clientWidth }) => {
              const box = root.getBoundingClientRect()
              return box.right > innerWidth + 0.5 || scrollWidth > clientWidth + 1
            })
            .map((element) => element.outerHTML.slice(0, 120))
        )
        expect(past, `${theme} ${piece}`).toEqual([])
      }
    }
  })

  for (const [width, large] of [
    [390, 76],
    [1280, 96],
  ]) {
    test(`test_a_face_is_a_circle_of_its_size_at_${width}_px`, async ({ page }) => {
      await openKit(page, width)
      const faces = page.getByTestId('kit.light.faceSizes').locator('rt-face')
      await expect(faces).toHaveCount(4)

      const boxes = await faces.evaluateAll((all) =>
        all.map((face) => {
          const { width: across, height } = face.getBoundingClientRect()
          const round = getComputedStyle(face.firstElementChild!).borderRadius
          return { across, height, round: parseFloat(round) >= across / 2 }
        })
      )

      // In a row, in the head of a sheet, at the head of a person, and that head on a desktop.
      expect(boxes.map(({ across }) => across)).toEqual([44, 56, large, 168])
      for (const { across, height, round } of boxes) {
        expect(height).toBe(across)
        expect(round).toBe(true)
      }
    })
  }

  test('test_initials_are_38_percent_of_their_face_in_the_display_face', async ({ page }) => {
    await openKit(page)
    const initials = page.getByTestId('kit.light.faces').locator('rt-face span').first()

    const { size, family, across } = await initials.evaluate((element) => ({
      size: parseFloat(getComputedStyle(element).fontSize),
      family: getComputedStyle(element).fontFamily.split(',')[0],
      across: element.getBoundingClientRect().width,
    }))

    expect(family).toMatch(/^"?Fraunces"?$/)
    expect(across).toBe(56)
    expect(size).toBeCloseTo(56 * 0.38, 1)
  })

  test('test_buttons_and_fields_are_56_px_tall_and_fully_round', async ({ page }) => {
    await openKit(page, 360)
    const frame = page.getByTestId('kit.light')
    const field = frame.getByTestId('kit.light.passphrase').locator('input').locator('..')
    const shapes = await Promise.all(
      [
        frame.getByRole('button', { name: 'Entrar al árbol' }).first(),
        frame.getByRole('button', { name: 'Ver el mapa' }).first(),
        field,
      ].map((one) =>
        one.evaluate((element) => {
          const { height } = element.getBoundingClientRect()
          return { height, round: parseFloat(getComputedStyle(element).borderRadius) >= height / 2 }
        })
      )
    )

    expect(shapes).toEqual([
      { height: 56, round: true },
      { height: 56, round: true },
      { height: 56, round: true },
    ])
    const round = frame.getByTestId('kit.light.round').getByRole('button', { name: 'Acercar' })
    expect(await round.evaluate((one) => [one.clientWidth, one.clientHeight])).toEqual([46, 46])
  })

  test('test_a_field_in_use_has_an_edge_of_2_px_in_the_accent', async ({ page }) => {
    await openKit(page)
    const input = page.getByTestId('kit.light.passphrase').locator('input')
    const edge = () =>
      input.locator('..').evaluate((box) => {
        const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(box)
        const probe = document.createElement('span')
        probe.style.color = 'var(--accent)'
        box.append(probe)
        const accent = getComputedStyle(probe).color
        probe.remove()
        return { outline: `${outlineStyle} ${outlineWidth}`, isAccent: outlineColor === accent }
      })
    expect((await edge()).outline).not.toBe('solid 2px')

    await input.focus()

    expect(await edge()).toEqual({ outline: 'solid 2px', isAccent: true })
  })

  test('test_every_name_of_a_list_of_people_begins_at_one_edge_after_its_face', async ({
    page,
  }) => {
    await openKit(page, 360)
    const rows = page.getByTestId('kit.light.people').locator('[rt-person-row]')
    await expect(rows).toHaveCount(4)

    const edges = await rows.evaluateAll((all) =>
      all.map((row) => {
        const face = row.querySelector('rt-face')!.getBoundingClientRect()
        const name = row.querySelector('.type-name-row, .type-name-legendary')!
        return {
          face: [face.width, face.height],
          gap: name.getBoundingClientRect().x - face.right,
          height: row.getBoundingClientRect().height,
        }
      })
    )

    expect(new Set(edges.map(({ gap }) => gap)).size).toBe(1)
    for (const { face, height } of edges) {
      expect(face).toEqual([44, 44])
      expect(height).toBeGreaterThanOrEqual(64)
    }
    // A long name wraps and its row grows: nothing is cut.
    expect(Math.max(...edges.map(({ height }) => height))).toBeGreaterThan(64)
  })

  test('test_the_modes_of_a_page_are_tabs_that_the_arrows_walk', async ({ page }) => {
    await openKit(page)
    const tabs = page.getByTestId('kit.light.modes').getByRole('tab')
    await expect(tabs).toHaveCount(4)
    await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true')
    await expect(tabs.nth(0)).toHaveCSS('font-weight', '700')
    await expect(tabs.nth(1)).toHaveCSS('font-weight', '600')

    await tabs.nth(0).focus()
    await page.keyboard.press('ArrowRight')

    await expect(tabs.nth(1)).toBeFocused()
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
    await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'false')
    const heights = await tabs.evaluateAll((all) => all.map((tab) => tab.clientHeight + 2))
    expect(heights).toEqual([48, 48, 48, 48])
  })

  test('test_an_answer_that_is_chosen_keeps_its_size_and_gets_a_check', async ({ page }) => {
    await openKit(page, 360)
    const options = page.getByTestId('kit.light.options').locator('[rt-option]')
    const father = options.nth(1)
    const size = () =>
      father.evaluate((one) => {
        const { width, height } = one.getBoundingClientRect()
        return [width, height]
      })
    const before = await size()
    await expect(father).not.toHaveAttribute('aria-pressed', 'true')

    await father.click()

    await expect(father).toHaveAttribute('aria-pressed', 'true')
    await expect(options.nth(0)).toHaveAttribute('aria-pressed', 'false')
    await expect(father.locator('svg')).toHaveCount(1)
    expect(await size()).toEqual(before)
    expect(before[1]).toBeGreaterThanOrEqual(64)
  })

  test('test_stat_tile_fits_a_bce_year_at_360_px', async ({ page }) => {
    await openKit(page, 360)
    const number = page.getByTestId('kit.light.bce').locator('dd')

    await expect(number).toHaveText('50\u00a0a.\u00a0C.')
    const { height, line, fits } = await number.evaluate((element) => ({
      height: element.clientHeight,
      line: parseFloat(getComputedStyle(element).lineHeight),
      fits: element.scrollWidth <= element.clientWidth,
    }))
    expect(height).toBe(line)
    expect(fits).toBe(true)
  })

  test('test_every_kind_of_share_card_is_drawn_whole', async ({ page }) => {
    await openKit(page, 360)

    for (const theme of THEMES) {
      for (const [card, height] of [
        ...[['shortCard', 1350] as const, ['longCard', 1350] as const],
        ...[
          ['mapCard', 1350] as const,
          ['periodsCard', 1350] as const,
          ['ledgerCard', 1350] as const,
        ],
        ...[
          ['fanCard', 1920] as const,
          ['generationsCard', 1920] as const,
          ['stepsCard', 1920] as const,
        ],
      ]) {
        const image = page.getByTestId(`kit.${theme}.${card}`).getByRole('img')
        await expect(image).toBeVisible()
        const size = await image.evaluate((element: HTMLImageElement) => [
          element.naturalWidth,
          element.naturalHeight,
        ])
        expect(size, `${theme} ${card}`).toEqual([1080, height])
      }
    }
  })

  test('test_every_touch_target_is_at_least_44_px', async ({ page }) => {
    await openKit(page, 360)

    const small = await page.evaluate(() =>
      [...document.querySelectorAll('button, a, input')]
        .map((element) => ({ element, box: element.getBoundingClientRect() }))
        .filter(({ box }) => box.width < 44 || box.height < 44)
        .map(({ element, box }) => `${box.width}x${box.height} ${element.textContent}`)
    )

    expect(small).toEqual([])
  })

  test('test_kit_uses_the_self_hosted_fonts', async ({ page }) => {
    await openKit(page)

    const loaded = await page.evaluate(() =>
      [...document.fonts]
        .filter((font) => font.status === 'loaded')
        .map((font) => `${font.family.replaceAll('"', '')} ${font.style}`)
    )

    expect(loaded).toContain('Fraunces normal')
    expect(loaded).toContain('Fraunces italic')
    expect(loaded).toContain('Nunito Sans normal')
    // The share cards of the kit are still drawn in the two faces of the atlas.
    expect(loaded).toContain('Libre Caslon Condensed normal')
    expect(loaded).toContain('Source Sans 3 normal')
  })

  test('test_the_display_face_is_soft_and_never_wonky', async ({ page }) => {
    await openKit(page)
    const title = page.locator('.type-title').first()
    await expect(title).toBeVisible()

    const set = await title.evaluate((element) => {
      const { fontFamily, fontVariationSettings, fontOpticalSizing, fontWeight } =
        getComputedStyle(element)
      return {
        family: fontFamily.split(',')[0],
        fontVariationSettings,
        fontOpticalSizing,
        fontWeight,
      }
    })

    expect(set.family).toMatch(/^"?Fraunces"?$/)
    expect(set.fontVariationSettings.replaceAll("'", '"')).toBe('"SOFT" 100, "WONK" 0')
    expect(set.fontOpticalSizing).toBe('auto')
    expect(set.fontWeight).toBe('560')
  })

  test('test_keyboard_focus_shows_a_ring', async ({ page, browserName }) => {
    await openKit(page)
    await page.getByTestId('shell.language.en').focus()
    await page.keyboard.press(tabKey(browserName))
    await expect(page.locator('button:focus')).toHaveCount(1)
    await expect(page.getByTestId('shell.language.en')).not.toBeFocused()

    const outline = await page.evaluate(() => {
      const { outlineStyle, outlineWidth } = getComputedStyle(document.activeElement!)
      return `${outlineStyle} ${outlineWidth}`
    })
    expect(outline).toBe('solid 3px')
  })

  test('test_selected_segment_is_heavier_than_the_others', async ({ page }) => {
    await openKit(page)

    await expect(page.getByTestId('shell.language.es')).toHaveCSS('font-weight', '700')
    await expect(page.getByTestId('shell.language.en')).toHaveCSS('font-weight', '600')
  })

  test('test_passphrase_can_be_revealed_without_leaving_the_field', async ({ page }) => {
    await openKit(page)
    const field = page.getByTestId('kit.light.passphrase')
    const input = field.locator('input')
    await input.focus()
    await expect(input).toHaveAttribute('type', 'password')

    await field.getByRole('button', { name: 'Mostrar la frase' }).click()

    await expect(input).toHaveAttribute('type', 'text')
    await expect(input).toBeFocused()
  })

  test('test_chart_and_table_show_the_same_rows', async ({ page }) => {
    await openKit(page)
    const chart = page.getByTestId('kit.light.branches')
    await expect(chart.getByRole('listitem')).toHaveCount(4)

    await chart.getByRole('button', { name: 'Tabla' }).click()

    await expect(chart.getByRole('row')).toHaveCount(5)
    await expect(chart.getByRole('listitem')).toHaveCount(0)
  })

  test('test_reduced_motion_removes_every_transition', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openKit(page)

    const moving = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((element) => parseFloat(getComputedStyle(element).transitionDuration) > 0)
        .map((element) => element.outerHTML.slice(0, 120))
    )
    expect(moving).toEqual([])
  })
})
