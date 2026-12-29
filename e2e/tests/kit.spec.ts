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

/** Every card to share has its image. If not, says which ones gave up and which still wait. */
async function expectEveryCardDrawn(page: Page) {
  const missing = () =>
    page.locator('rt-share-card').evaluateAll((cards) =>
      cards
        .filter((card) => card.querySelector('img') === null)
        .map((card) => {
          const state = card.querySelector('[data-failed]') ? 'gave up' : 'still loading'
          return `${card.getAttribute('data-testid')}: ${state}`
        })
    )
  await expect(page.locator('rt-share-card')).not.toHaveCount(0)
  await expect.poll(missing, 'cards without an image').toEqual([])
}

/** What a token is on this element, as the browser computes a colour. */
const tokenOn = (page: Page, testId: string, token: string) =>
  page.getByTestId(testId).evaluate((host, name) => {
    const probe = document.createElement('i')
    probe.style.color = `var(--${name})`
    host.append(probe)
    const { color } = getComputedStyle(probe)
    probe.remove()
    return color
  }, token)

/** The box, the edge and the corners of what covers the page, and the veil behind it. */
const coverOf = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((host) => {
    const dialog = host.querySelector('dialog')!
    const { left, right, top, bottom, width } = dialog.getBoundingClientRect()
    const look = getComputedStyle(dialog)
    return {
      box: { left, width, top, right: innerWidth - right, foot: innerHeight - bottom },
      paper: look.backgroundColor,
      edge: [look.borderTopColor, look.borderTopWidth, look.borderBottomWidth],
      corners: [
        ...[look.borderTopLeftRadius, look.borderTopRightRadius],
        ...[look.borderBottomRightRadius, look.borderBottomLeftRadius],
      ],
      veil: getComputedStyle(dialog, '::backdrop').backgroundColor,
      motion: [look.transitionDuration, getComputedStyle(dialog, '::backdrop').transitionDuration],
    }
  })

/** Opens something of the kit from the keyboard, as its button would be pressed. */
async function openFrom(page: Page, opener: string, opened: string) {
  await page.getByTestId(opener).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId(opened).getByRole('dialog')).toBeVisible()
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished))
  )
}

const isInsideTheCover = (page: Page) =>
  page.evaluate(() => document.activeElement?.closest('dialog[open]') != null)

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
        ...['modes', 'look', 'note', 'table', 'message'],
      ]) {
        const past = await page.getByTestId(`kit.${theme}.${piece}`).evaluate((root) =>
          [root, ...root.querySelectorAll('*')]
            // What is typed in a field moves inside it: that is not a cut.
            .filter(({ localName }) => localName !== 'input' && localName !== 'textarea')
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
    await expectEveryCardDrawn(page)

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

  test('test_a_slow_device_that_draws_many_cards_loses_none', async ({ page }) => {
    // Every card takes a third of a second more: together, longer than one may wait for its fonts.
    await page.addInitScript(() => {
      const pen = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...asked) {
        const until = performance.now() + (this.width === 1080 ? 350 : 0)
        while (performance.now() < until);
        return pen.apply(this, asked as never)
      } as typeof pen
    })
    await openKit(page, 360)
    await expectEveryCardDrawn(page)
  })

  test('test_a_slow_start_with_slow_fonts_loses_no_card', async ({ page }) => {
    // The page is busy for longer than a card may wait, right when it asks for its fonts.
    await page.route(/(caslon|source-sans).*woff2/, async (route) => {
      await new Promise((next) => setTimeout(next, 1000))
      await route.continue()
    })
    await page.addInitScript(() => {
      const load = FontFaceSet.prototype.load
      let isFirst = true
      FontFaceSet.prototype.load = function (...asked) {
        if (isFirst) {
          setTimeout(() => {
            const until = performance.now() + 3500
            while (performance.now() < until);
          })
        }
        isFirst = false
        return load.apply(this, asked)
      }
    })
    await openKit(page, 360)

    await expectEveryCardDrawn(page)
  })

  test('test_fonts_that_arrive_after_a_card_gave_up_still_bring_it', async ({ page }) => {
    let arrive = () => undefined as void
    const late = new Promise<void>((resolve) => (arrive = resolve))
    await page.route(/(caslon|source-sans).*woff2/, async (route) => {
      await late
      await route.continue()
    })
    // Not `openKit`, which waits for every font.
    await page.goto('/__kit')
    const failed = page.locator('rt-share-card [data-failed]')
    await expect(failed.first()).toBeVisible()

    arrive()

    await expectEveryCardDrawn(page)
  })

  test('test_every_touch_target_is_at_least_44_px', async ({ page }) => {
    await openKit(page, 360)

    // Of what is displayed: the navigation of a desktop and the tiles of a closed picker
    // are in the page of a phone without a box, and nobody can touch them.
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('button, a, input')]
        .filter((element) => element.checkVisibility())
        .map((element) => ({ element, box: element.getBoundingClientRect() }))
        .filter(({ box }) => box.width < 44 || box.height < 44)
        .map(({ element, box }) => `${box.width}x${box.height} ${element.textContent}`)
    )

    expect(small).toEqual([])
  })

  test('test_kit_uses_the_self_hosted_fonts', async ({ page }) => {
    await openKit(page)

    const readLoaded = () =>
      page.evaluate(() =>
        [...document.fonts]
          .filter((font) => font.status === 'loaded')
          .map((font) => `${font.family.replaceAll('"', '')} ${font.style}`)
      )
    // A card asks for its faces one after the other, and the last one ends the wait.
    await expect.poll(readLoaded).toContain('Source Sans 3 normal')
    const loaded = await readLoaded()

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
    // The languages are the last thing of the page on a phone: from the first to the second.
    await page.getByTestId('shell.language.es').focus()
    await page.keyboard.press(tabKey(browserName))
    await expect(page.locator('button:focus')).toHaveCount(1)
    await expect(page.getByTestId('shell.language.es')).not.toBeFocused()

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

  for (const theme of THEMES) {
    test(`test_a_sheet_is_the_paper_of_the_page_over_the_veil_in_the_${theme}_theme`, async ({
      page,
    }) => {
      await openKit(page, 360)
      await openFrom(page, `kit.${theme}.openSheet`, `kit.${theme}.sheet`)

      const sheet = await coverOf(page, `kit.${theme}.sheet`)
      // From edge to edge at the foot, as tall as what it holds.
      expect(sheet.box).toMatchObject({ left: 0, width: 360, right: 0, foot: 0 })
      expect(sheet.box.top).toBeGreaterThanOrEqual(48)
      expect(sheet.paper).toBe(await tokenOn(page, `kit.${theme}.sheet`, 'surface-0'))
      // The edge tells it from the veiled page, which by night is almost its colour.
      const edge = await tokenOn(page, `kit.${theme}.sheet`, 'hairline-strong')
      expect(sheet.edge).toEqual([edge, '1px', '0px'])
      expect(sheet.corners).toEqual(['24px', '24px', '0px', '0px'])
      expect(sheet.veil).toBe(await tokenOn(page, `kit.${theme}.sheet`, 'scrim'))
      expect(sheet.veil).toBe(theme === 'light' ? 'rgba(34, 28, 21, 0.6)' : 'rgba(5, 7, 10, 0.7)')
      expect(sheet.motion).toEqual(['0.18s', '0.18s'])
      // The veil is over everything else: whatever is pressed there is the sheet's.
      const hit = await page.evaluate(() => document.elementFromPoint(8, 8)?.localName)
      expect(hit).toBe('dialog')

      await expectNoSeriousViolations(page)
    })
  }

  test('test_from_600_px_a_sheet_is_560_px_wide_in_the_middle_of_the_foot', async ({ page }) => {
    await openKit(page, 1280)
    await openFrom(page, 'kit.light.openSheet', 'kit.light.sheet')

    const { box, corners } = await coverOf(page, 'kit.light.sheet')
    expect(box).toMatchObject({ left: 360, width: 560, right: 360, foot: 0 })
    expect(corners).toEqual(['24px', '24px', '0px', '0px'])
    // A sheet stays a sheet: it never names a key.
    await expect(
      page.getByTestId('kit.light.sheet').getByRole('button', { name: 'Cerrar', exact: true })
    ).toBeVisible()
  })

  for (const [width, cover] of [
    [360, 'Sheet'],
    [360, 'Dialog'],
    [1280, 'Dialog'],
  ] as const) {
    test(`test_the_focus_goes_in_stays_and_returns_by_each_way_out_${cover}_${width}_px`, async ({
      page,
      browserName,
    }) => {
      await openKit(page, width)
      const [opener, opened] = [`kit.dark.open${cover}`, `kit.dark.${cover.toLowerCase()}`]
      const dialog = page.getByTestId(opened).getByRole('dialog')
      const leave = [
        () => dialog.getByRole('button', { name: /^Cerrar/ }).click(),
        () => page.keyboard.press('Escape'),
        // On the veil, above and beside whatever covers the page.
        () => page.mouse.click(8, 8),
      ]

      for (const way of leave) {
        await openFrom(page, opener, opened)
        // The title names it and has the focus, so a screen reader starts there.
        await expect(dialog.getByRole('heading', { level: 2 })).toBeFocused()
        await expect(dialog).toHaveAccessibleName(
          cover === 'Sheet' ? 'Más opciones' : 'Compartir con la familia'
        )
        for (const key of [...Array(6).fill(tabKey(browserName)), 'Shift+Tab', 'Shift+Tab']) {
          await page.keyboard.press(key === 'Shift+Tab' ? `Shift+${tabKey(browserName)}` : key)
          expect(await isInsideTheCover(page), key).toBe(true)
        }

        await way()

        await expect(dialog).toBeHidden()
        await expect(page.getByTestId(opener)).toBeFocused()
      }
    })
  }

  test('test_a_button_that_was_pressed_gets_the_focus_back', async ({ page }) => {
    await openKit(page, 360)
    // Safari gives a pressed button no focus: the sheet remembers what was pressed.
    await page.getByTestId('kit.light.openSheet').click()
    await expect(page.getByTestId('kit.light.sheet').getByRole('heading')).toBeFocused()

    await page.keyboard.press('Escape')

    await expect(page.getByTestId('kit.light.openSheet')).toBeFocused()
  })

  test('test_the_page_behind_what_covers_it_cannot_be_reached', async ({ page, browserName }) => {
    await openKit(page, 360)
    await openFrom(page, 'kit.light.openSheet', 'kit.light.sheet')

    // Not by a script that asks for the focus, as a late answer of the page would.
    await page.getByTestId('kit.light.openSheet').evaluate((opener: HTMLElement) => opener.focus())
    expect(await isInsideTheCover(page)).toBe(true)
    // Nor by a press: whatever is under the veil is not what gets it.
    const language = await page.locator('html').getAttribute('lang')
    await page.getByTestId('kit.light.openSheet').scrollIntoViewIfNeeded()
    const hits = await page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>('rt-theme-frame button, rt-theme-frame a')]
          .filter((control) => !control.closest('dialog'))
          .map((control) => {
            const { x, y, width, height } = control.getBoundingClientRect()
            return document.elementFromPoint(x + width / 2, y + height / 2)
          })
          .filter((hit) => hit !== null && !hit.closest('dialog')).length
    )
    expect(hits).toBe(0)
    await expect(page.locator('html')).toHaveAttribute('lang', language!)

    // Nor by a screen reader: only what is in the sheet is in the tree it reads.
    if (browserName === 'chromium') {
      const devtools = await page.context().newCDPSession(page)
      const { nodes } = await devtools.send('Accessibility.getFullAXTree')
      const said = nodes
        .filter((node) => !node.ignored && ['heading', 'button', 'link'].includes(node.role?.value))
        .map((node) => `${node.role?.value}: ${node.name?.value}`)
      // In no order that means anything: the tree comes as a list.
      expect(said.sort()).toEqual([
        'button: Cerrar',
        'button: Ver el mapa',
        'heading: Más opciones',
        'link: Qué hay en cada página',
        'link: Ver el recorrido otra vez',
      ])
    }
  })

  test('test_the_page_does_not_scroll_behind_what_covers_it', async ({ page, browserName }) => {
    await openKit(page, 360)
    const at = () => page.evaluate(() => Math.round(scrollY))
    // As somebody who scrolled to the button. WebKit makes the scroll of a focus a moment
    // later, and never when a sheet opens before it.
    await page.getByTestId('kit.light.openSheet').scrollIntoViewIfNeeded()
    const before = await at()
    expect(before).toBeGreaterThan(0)
    await openFrom(page, 'kit.light.openSheet', 'kit.light.sheet')
    const open = await at()
    expect(open, `before ${before}, with the sheet open ${open}`).toBe(before)

    await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden')
    // Mobile WebKit has no wheel to turn.
    if (browserName === 'chromium') {
      await page.mouse.move(180, 40)
      await page.mouse.wheel(0, 400)
      await page.mouse.move(180, 800)
      await page.mouse.wheel(0, 400)
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))))
      expect(await at()).toBe(before)
    }

    await page.keyboard.press('Escape')
    await expect(page.getByTestId('kit.light.sheet').getByRole('dialog')).toBeHidden()
    // Two frames, for a scroll that the closing or the focus might bring.
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    )
    const closed = await at()
    expect(closed, `before ${before}, open ${open}, after closing ${closed}`).toBe(before)

    // The same wheel moves the page once nothing covers it.
    if (browserName !== 'chromium') return
    await page.mouse.wheel(0, 400)
    await expect.poll(at).toBeGreaterThan(before)
  })

  test('test_a_sheet_taller_than_the_screen_scrolls_inside_itself', async ({ page }) => {
    await openKit(page, 360)
    await page.setViewportSize({ width: 360, height: 520 })
    await openFrom(page, 'kit.dark.openLongSheet', 'kit.dark.longSheet')
    const dialog = page.getByTestId('kit.dark.longSheet').getByRole('dialog')
    const before = await page.evaluate(() => Math.round(scrollY))

    // Never the whole screen: a strip of the veiled page stays above it, enough to press.
    const { box } = await coverOf(page, 'kit.dark.longSheet')
    expect(box.top).toBeGreaterThanOrEqual(48)
    expect(box.foot).toBe(0)
    const room = await dialog.evaluate((one) => one.scrollHeight - one.clientHeight)
    expect(room).toBeGreaterThan(0)
    const end = page.getByTestId('kit.dark.longSheetEnd')
    await expect(end).not.toBeInViewport()

    await end.scrollIntoViewIfNeeded()

    await expect(end).toBeInViewport({ ratio: 1 })
    expect(await dialog.evaluate((one) => one.scrollTop)).toBeGreaterThan(0)
    expect(await page.evaluate(() => Math.round(scrollY))).toBe(before)
    // The title went up with the rest: the way out by the veil and by Escape stays.
    await page.mouse.click(8, 8)
    await expect(dialog).toBeHidden()
  })

  test('test_what_covers_the_page_fits_a_phone_with_text_at_200_percent', async ({ page }) => {
    await openKit(page, 360)
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))

    for (const cover of ['Sheet', 'LongSheet', 'Dialog']) {
      const opened = `kit.light.${cover[0].toLowerCase()}${cover.slice(1)}`
      await openFrom(page, `kit.light.open${cover}`, opened)
      const dialog = page.getByTestId(opened).getByRole('dialog')

      const past = await dialog.evaluate((root) =>
        [root, ...root.querySelectorAll('*')]
          .filter(({ scrollWidth, clientWidth, localName }) => {
            const box = root.getBoundingClientRect()
            const isCut = localName !== 'svg' && scrollWidth > clientWidth + 1
            return box.left < -0.5 || box.right > innerWidth + 0.5 || isCut
          })
          .map((element) => element.outerHTML.slice(0, 120))
      )
      expect(past, cover).toEqual([])
      // The way out stands over the title instead of squeezing it, and both are whole.
      const close = dialog.getByRole('button', { name: 'Cerrar', exact: true })
      await close.scrollIntoViewIfNeeded()
      await expect(close).toBeInViewport({ ratio: 1 })
      expect((await coverOf(page, opened)).box.top).toBeGreaterThanOrEqual(48)

      await close.click()
      await expect(dialog).toBeHidden()
    }
  })

  for (const theme of THEMES) {
    test(`test_a_dialog_is_in_the_middle_of_a_desktop_and_names_its_key_${theme}`, async ({
      page,
    }) => {
      await openKit(page, 1280)
      await openFrom(page, `kit.${theme}.openDialog`, `kit.${theme}.dialog`)

      const dialog = await coverOf(page, `kit.${theme}.dialog`)
      expect(dialog.box).toMatchObject({ left: 380, width: 520, right: 380 })
      expect(Math.abs(dialog.box.top - dialog.box.foot)).toBeLessThanOrEqual(1)
      expect(dialog.corners).toEqual(['24px', '24px', '24px', '24px'])
      const edge = await tokenOn(page, `kit.${theme}.dialog`, 'hairline-strong')
      expect(dialog.edge).toEqual([edge, '1px', '1px'])
      expect(dialog.paper).toBe(await tokenOn(page, `kit.${theme}.dialog`, 'surface-0'))
      expect(dialog.veil).toBe(await tokenOn(page, `kit.${theme}.dialog`, 'scrim'))
      await expect(
        page.getByTestId(`kit.${theme}.dialog`).getByRole('button', { name: 'Cerrar (Esc)' })
      ).toBeVisible()

      await expectNoSeriousViolations(page)
    })
  }

  test('test_a_dialog_is_a_sheet_on_a_phone_and_names_no_key', async ({ page }) => {
    await openKit(page, 360)
    await openFrom(page, 'kit.light.openDialog', 'kit.light.dialog')

    const { box, corners, edge } = await coverOf(page, 'kit.light.dialog')
    expect(box).toMatchObject({ left: 0, width: 360, right: 0, foot: 0 })
    expect(corners).toEqual(['24px', '24px', '0px', '0px'])
    expect(edge.slice(1)).toEqual(['1px', '0px'])
    const close = page.getByTestId('kit.light.dialog').getByRole('button', { name: /^Cerrar/ })
    await expect(close).toHaveAccessibleName('Cerrar')
  })

  for (const theme of THEMES) {
    test(`test_a_popover_hangs_under_its_button_and_leaves_the_page_in_reach_${theme}`, async ({
      page,
      browserName,
    }) => {
      await openKit(page, 1280)
      const menu = page.getByTestId(`kit.${theme}.menu`)
      const trigger = menu.getByRole('button', { name: 'Más opciones' })
      const panel = menu.getByRole('group', { name: 'Más opciones' })
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')

      await trigger.click()

      await expect(panel).toBeVisible()
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await expect(trigger).toBeFocused()
      const [button, box] = [(await trigger.boundingBox())!, (await panel.boundingBox())!]
      expect(box).toMatchObject({ x: button.x, y: button.y + button.height + 8, width: 400 })
      const look = await panel.evaluate((one) => {
        const { backgroundColor, borderTopColor, borderTopWidth, borderRadius } =
          getComputedStyle(one)
        return [backgroundColor, borderTopColor, borderTopWidth, borderRadius]
      })
      expect(look).toEqual([
        await tokenOn(page, `kit.${theme}.menu`, 'surface-0'),
        await tokenOn(page, `kit.${theme}.menu`, 'hairline-strong'),
        ...['1px', '24px'],
      ])
      // No veil and nothing inert: the page beside it is as it was.
      await expect(page.locator('dialog[open]')).toHaveCount(0)
      await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden')
      await expectNoSeriousViolations(page)

      // Tab goes from the button into it, and Escape gives the focus back.
      await page.keyboard.press(tabKey(browserName))
      await expect(panel.getByRole('button').first()).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await expect(trigger).toBeFocused()

      // The focus that walks out of it closes it.
      await trigger.click()
      for (let step = 0; step < 3; step++) await page.keyboard.press(tabKey(browserName))
      await expect(panel).toBeHidden()

      // And a press on the page beside it, which the page still gets.
      await trigger.click()
      await expect(panel).toBeVisible()
      await page.getByTestId(`kit.${theme}.openDialog`).click()
      await expect(panel).toBeHidden()
      await expect(page.getByTestId(`kit.${theme}.dialog`).getByRole('dialog')).toBeVisible()
    })
  }

  test('test_the_answers_of_a_search_open_560_px_wide_under_the_field', async ({ page }) => {
    await openKit(page, 1280)
    const results = page.getByTestId('kit.light.results')
    const field = results.getByRole('searchbox')
    const panel = results.getByRole('group', { name: 'Personas encontradas' })
    await expect(panel).toBeHidden()

    await field.fill('mont')

    await expect(panel).toBeVisible()
    await expect(field).toBeFocused()
    const [above, box] = [(await results.boundingBox())!, (await panel.boundingBox())!]
    expect(box).toMatchObject({ x: above.x, y: above.y + above.height + 8, width: 560 })
    await expect(panel.getByRole('status')).toHaveText('2 personas con «mont»')

    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(field).toBeFocused()
  })

  test('test_on_a_phone_a_popover_opens_in_the_page_under_its_button', async ({ page }) => {
    await openKit(page, 360)
    const menu = page.getByTestId('kit.light.menu')
    await menu.getByRole('button', { name: 'Más opciones' }).click()
    await expect(menu.getByRole('group')).toBeVisible()
    expect(await menu.getByRole('group').evaluate((one) => getComputedStyle(one).position)).toBe(
      'static'
    )
    await page.getByTestId('kit.light.results').getByRole('searchbox').fill('mont')
    const panel = page.getByTestId('kit.light.results').getByRole('group')
    await expect(panel).toBeVisible()
    // One at a time: the focus that went to the field closed the menu.
    await expect(menu.getByRole('group')).toBeHidden()

    expect(await panel.evaluate((one) => getComputedStyle(one).position)).toBe('static')
    const past = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((element) => !element.closest('.sr-only'))
        .filter((element) => element.getBoundingClientRect().right > innerWidth + 0.5)
        .map((element) => element.outerHTML.slice(0, 120))
    )
    expect(past).toEqual([])
    await expectNoSeriousViolations(page)
  })

  test('test_the_buttons_of_a_whole_screen_are_circles_of_48_px_with_the_way_out_alone', async ({
    page,
  }) => {
    await openKit(page, 390)
    const stage = page.getByTestId('kit.light').locator('rt-stage-frame')
    await stage.getByTestId('stage.enter').click()
    const leave = page.getByTestId('stage.leave')
    await expect(leave).toBeFocused()

    const controls = 'button[data-testid^="familyTree."], button[data-testid="stage.leave"]'
    const buttons = await stage.locator(controls).evaluateAll((all) =>
      all
        .filter((button) => button.checkVisibility({ visibilityProperty: true }))
        .map((button) => {
          const { x, y, width, height } = button.getBoundingClientRect()
          const round = parseFloat(getComputedStyle(button).borderRadius) >= width / 2
          return { x, y, width, height, round, leaves: button.dataset['testid'] === 'stage.leave' }
        })
    )
    const [others, exits] = [
      buttons.filter((one) => !one.leaves),
      buttons.filter((one) => one.leaves),
    ]
    expect(buttons.map(({ width, height, round }) => [width, height, round])).toEqual(
      buttons.map(() => [48, 48, true])
    )
    // A row from the top left, and the way out alone at the top right.
    expect(others.length).toBeGreaterThan(1)
    expect(new Set(others.map(({ y }) => y))).toEqual(new Set([8]))
    expect(Math.min(...others.map(({ x }) => x))).toBe(8)
    expect(exits).toHaveLength(1)
    expect(exits[0]).toMatchObject({ x: 390 - 8 - 48, y: 8 })
    expect(Math.max(...others.map(({ x, width }) => x + width))).toBeLessThan(exits[0].x)

    await page.keyboard.press('Escape')
    await expect(stage.getByTestId('stage.enter')).toBeFocused()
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

    // Neither does what covers the page slide in, nor its veil fade.
    await openFrom(page, 'kit.light.openDialog', 'kit.light.dialog')
    expect((await coverOf(page, 'kit.light.dialog')).motion).toEqual(['0s', '0s'])
    await page.keyboard.press('Escape')
    await page.getByTestId('kit.light.menu').getByRole('button').click()
    const panel = page.getByTestId('kit.light.menu').getByRole('group')
    expect(await panel.evaluate((one) => getComputedStyle(one).transitionDuration)).toBe('0s')
  })
})
