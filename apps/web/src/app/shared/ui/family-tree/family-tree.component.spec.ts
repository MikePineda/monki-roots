import { TestBed } from '@angular/core/testing'
import { deepFamily, drawnFamily, fullFamily, treeMark } from '../../../../testing/drawn-family'
import { treeLayout } from './family-tree-layout'
import type { TreeDrawing, TreeMark } from './family-tree-marks'
import { placed } from './family-tree-sight'
import { centredOn, namingZoom, type TreeWindow } from './family-tree-window'
import { RtFamilyTreeComponent, type TreeRest } from './family-tree.component'

const LABELS = {
  ...{ label: 'Tree', keysLabel: 'Keys' },
  ...{
    wholeLabel: 'Whole',
    wholeScreenLabel: 'Screen',
    focusLabel: 'Focus',
    zoomInLabel: 'In',
    zoomOutLabel: 'Out',
  },
  ...{ trailLabel: 'The way back', growLabel: 'Open more' },
  higherLabel: (count: number) => `${count} above`,
  rulerLabel: (generation: number, inView: readonly TreeMark[]) =>
    `Gen. ${generation}: ${inView.map(({ id }) => id).join()}`,
  generationLabel: (generation: number) => `Generation ${generation}`,
}

describe('RtFamilyTree', () => {
  const portrait = { src: '/p/2', width: 4, height: 5 }

  async function render(drawing: TreeDrawing, window: TreeWindow | null = null, known = 0) {
    const fixture = TestBed.createComponent(RtFamilyTreeComponent)
    for (const [name, value] of Object.entries({ ...LABELS, drawing, window, known })) {
      fixture.componentRef.setInput(name, value)
    }
    const chosen: TreeMark[] = []
    const acts: string[] = []
    const windows: (TreeWindow | null)[] = []
    const rests: TreeRest[] = []
    const travels: string[] = []
    fixture.componentInstance.rest.subscribe((rest) => rests.push(rest))
    fixture.componentInstance.travel.subscribe((home) => travels.push(home))
    fixture.componentInstance.choose.subscribe((mark) => chosen.push(mark))
    fixture.componentInstance.act.subscribe(({ mark, action }) => acts.push(`${mark.id} ${action}`))
    fixture.componentInstance.windowChange.subscribe((window) => windows.push(window))
    document.body.append(fixture.nativeElement)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const stage = host.querySelector<HTMLElement>('[data-tree-stage]')!
    // No finger is down for the browser.
    stage.setPointerCapture = () => undefined
    const settle = () => fixture.whenStable()
    return {
      ...{ fixture, host, stage, chosen, acts, windows, settle, rests, travels },
      /** Until it has been still for long enough to say so. */
      rested: async () => {
        const times = rests.length
        await vi.waitFor(() => expect(rests.length).toBeGreaterThan(times))
        await settle()
        return rests.at(-1)!
      },
      trail: () =>
        host
          .querySelector('[data-testid="familyTree.trail"]')
          ?.textContent.replace(/\s+/g, ' ')
          .trim(),
      card: (id: string) => host.querySelector<HTMLElement>(`[data-mark="${id}"]`),
      place: () => host.getAttribute('data-window')!.split(' ').map(Number),
      /** On a phone the page has these behind "Más opciones", and calls the drawing. */
      ask: async (what: 'zoomIn' | 'zoomOut' | 'showWhole' | 'showFocus' | 'openHigher') => {
        fixture.componentInstance[what]()
        await settle()
      },
      draw: async (next: TreeDrawing) => {
        fixture.componentRef.setInput('drawing', next)
        await settle()
      },
      press: async (key: string, shiftKey = false) => {
        const target = stage.contains(document.activeElement) ? document.activeElement! : stage
        target.dispatchEvent(
          new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true })
        )
        await settle()
      },
      pointer: (type: string, x: number, y: number, id = 1) =>
        stage.dispatchEvent(
          new PointerEvent(type, {
            ...{ clientX: x, clientY: y, pointerId: id, bubbles: true, buttons: 1, button: 0 },
          })
        ),
    }
  }

  /** Nothing comes nearer step by step unless a test is about that. */
  beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: true })))
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.replaceChildren()
  })

  const footOf = ({ card, place }: Awaited<ReturnType<typeof render>>, id: string) => {
    const [x, y] = place()
    const { left, bottom, width } = card(id)!.closest<HTMLElement>('rt-tree-card')!.style
    return [x + parseFloat(left) + parseFloat(width) / 2, y - parseFloat(bottom)]
  }

  const small = () => drawnFamily(['1', '2', '3', '4', '5?', '3+'])

  it('test_a_press_says_who_and_nobody_stands_in_a_gap', async () => {
    const { card, chosen, host } = await render(small())
    for (const id of ['2', '3+', '1']) card(id)!.click()

    expect(chosen.map(({ id }) => id)).toEqual(['2', '3+', '1'])
    expect(card('5')).toBeNull()
    expect(host.querySelector('[data-line="gap"]')!.getAttribute('d')).not.toBe('')
  })

  it('test_a_tap_near_a_dot_comes_nearer_until_the_name_can_be_read', async () => {
    const page = await render(fullFamily(6), { zoom: 100, x: 195, y: 500 })
    const { stage, chosen, card, settle } = page
    const layout = treeLayout(fullFamily(6), 1)
    const { x, y } = placed(layout, layout.byId.get('100')!, 100)
    expect(card('100')).toBeNull()
    const at = { clientX: 195 + x + 2, clientY: 500 + y - 1, bubbles: true }
    stage.dispatchEvent(new MouseEvent('click', at))
    await settle()

    expect(card('100')!.closest('rt-tree-card')!.getAttribute('data-size')).toBe('small')
    const [left, top] = footOf(page, '100')
    expect(Math.abs(left - 195)).toBeLessThan(2)
    expect(top).toBeGreaterThan(100)
    expect(top).toBeLessThan(560)
    // Now that one can see who it is, a tap says so.
    expect(chosen).toEqual([])
    card('100')!.click()
    expect(chosen.map(({ id }) => id)).toEqual(['100'])

    stage.dispatchEvent(new MouseEvent('click', { ...at, clientY: -3000 }))
    expect(chosen).toHaveLength(1)
  })

  it('test_one_card_is_reached_with_tab_and_the_arrows_go_to_the_others', async () => {
    const { host, card, press, chosen } = await render(small())
    const reachable = () =>
      [...host.querySelectorAll<HTMLElement>('[data-mark][tabindex="0"]')].map(
        ({ dataset }) => dataset['mark']
      )
    expect(reachable()).toEqual(['1'])

    card('1')!.focus()
    await press('ArrowUp', true)
    expect(document.activeElement).toBe(card('3'))
    await press('ArrowLeft')
    await press('ArrowUp')
    expect(reachable()).toEqual(['4'])
    await press('Enter')
    expect(chosen.map(({ id }) => id)).toEqual(['4'])
    await press('Home')
    expect(document.activeElement).toBe(card('1'))
  })

  it('test_a_drag_moves_the_drawing_and_is_no_press', async () => {
    const { card, pointer, place, settle, chosen, windows, ask } = await render(small())
    const [x, y] = place()
    pointer('pointerdown', 100, 100)
    pointer('pointermove', 103, 100)
    await settle()
    expect(place().slice(0, 2)).toEqual([x, y])
    pointer('pointermove', 150, 80)
    pointer('pointerup', 150, 80)
    card('2')!.click()
    await settle()

    expect(place().slice(0, 2)).toEqual([x + 50, y - 20])
    expect(chosen).toEqual([])
    expect(windows.at(-1)).toMatchObject({ zoom: expect.any(Number) })
    await ask('showFocus')
    expect(place().slice(0, 2)).toEqual([x, y])
    expect(windows.at(-1)).toBeNull()
  })

  it('test_two_fingers_and_the_buttons_enlarge_it_up_to_the_farthest_card', async () => {
    const { host, pointer, place, settle, ask, card } = await render(fullFamily(9))
    const zoom = () => place()[2]
    await ask('showWhole')
    const whole = zoom()
    // Up to the grandparents they have a name; everybody above them is a dot.
    expect(host.querySelectorAll('rt-tree-card[data-size="small"]')).toHaveLength(7)
    expect(host.querySelectorAll('rt-tree-card')).toHaveLength(7)
    pointer('pointerdown', 150, 200, 1)
    pointer('pointerdown', 200, 200, 2)
    pointer('pointermove', 300, 200, 2)
    pointer('pointerup', 300, 200, 2)
    pointer('pointerup', 150, 200, 1)
    await settle()
    expect(zoom()).toBeGreaterThanOrEqual(2.9 * whole)

    for (let times = 0; times < 20; times++) await ask('zoomIn')
    const nearest = zoom()
    await ask('zoomIn')
    expect(zoom()).toBe(nearest)
    expect(nearest).toBeGreaterThan(164 * 2 ** 7)
    for (let times = 0; times < 24; times++) await ask('zoomOut')
    // All of it, or as far as a name still goes when all of it is nearer than that.
    expect(zoom()).toBe(Math.min(whole, 84))
    expect(card('1')).not.toBeNull()
  })

  it('test_a_wheel_moves_what_is_out_of_sight_and_leaves_the_rest_to_the_page', async () => {
    const { stage, place, settle, ask } = await render(fullFamily(6))
    const turn = (init: WheelEventInit) => {
      const event = new WheelEvent('wheel', { ...init, cancelable: true, bubbles: true })
      stage.dispatchEvent(event)
      return event.defaultPrevented
    }
    await ask('showWhole')
    // All of it is in sight.
    expect(turn({ deltaY: 40 })).toBe(false)
    expect(turn({ deltaY: -100, ctrlKey: true, clientX: 200, clientY: 200 })).toBe(true)
    await ask('zoomIn')
    await ask('zoomIn')
    await ask('zoomIn')
    const [, y] = place()
    expect(turn({ deltaY: -40 })).toBe(true)
    await settle()
    expect(place()[1]).toBe(y + 40)
    for (let times = 0; times < 900; times++) turn({ deltaY: 100 })
    expect(turn({ deltaY: 100 })).toBe(false)
  })

  it('test_the_next_focus_starts_where_its_card_was_and_goes_to_where_a_focus_stands', async () => {
    const { host, card, draw, windows, place, settle } = await render(small(), {
      zoom: 140,
      x: 200,
      y: 480,
    })
    const [x, y] = place()
    const old = card('2')!.closest<HTMLElement>('rt-tree-card')!
    const foot = {
      x: x + parseFloat(old.style.left) + parseFloat(old.style.width) / 2,
      y: y - parseFloat(old.style.bottom),
    }
    card('2')!.focus()
    card('2')!.click()
    const next = drawnFamily(['1', '2', '3'])
    next.ancestors[0].key = '2'
    windows.length = 0
    await draw(next)

    const start = windows.find((window) => window !== null)!
    expect(Math.abs(start.x - foot.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(start.y - foot.y)).toBeLessThanOrEqual(1)
    expect(windows.at(-1)).toBeNull()
    expect(document.activeElement).toBe(card('1'))
    await settle()
    expect(host.hasAttribute('data-moving')).toBe(false)
  })

  it('test_a_line_that_is_followed_grows_from_whoever_is_under_it_and_shows_its_new_end', async () => {
    const page = await render(small())
    page.card('3')!.focus()
    const [x, y] = footOf(page, '3')
    page.windows.length = 0
    page.card('3+')!.click()
    expect(page.chosen.map(({ id }) => id)).toEqual(['3+'])
    const line = Array.from({ length: 10 }, (_, up) => String(3n * 2n ** BigInt(up + 1)))
    await page.draw(drawnFamily(['1', '2', '3', '4', '5?', ...line, `${line.at(-1)}+`]))
    const start = page.windows[0]!
    const layout = treeLayout(page.fixture.componentInstance.drawing(), 1)
    const foot = placed(layout, layout.byId.get('3')!, start.zoom)

    expect(Math.abs(start.x + foot.x - x)).toBeLessThanOrEqual(2)
    expect(Math.abs(start.y + foot.y - y)).toBeLessThanOrEqual(2)
    // The next step is on the stage, and large enough for a finger.
    const [, top] = footOf(page, `${line.at(-1)}+`)
    // Below the way back, which is over the top of the drawing.
    expect(top - 44).toBeGreaterThan(50)
    expect(top).toBeLessThan(560)
    expect(page.card(`${line.at(-1)}+`)!.tagName).toBe('BUTTON')
  })

  it('test_more_generations_frame_whoever_was_in_the_middle', async () => {
    const [id, before] = ['40', treeLayout(fullFamily(5), 1)]
    const spot = before.byId.get(id)!
    const window = centredOn(before, spot, namingZoom(before, spot), { x: 195, y: 320 })
    const page = await render(fullFamily(5), window)
    await page.draw(fullFamily(8))
    // The couple is whole, with names.
    for (const one of [id, '41']) {
      const [x, y] = footOf(page, one)
      const { style, dataset } = page.card(one)!.closest<HTMLElement>('rt-tree-card')!
      expect(dataset['size']).toMatch(/^(small|full)$/)
      expect(x - parseFloat(style.width) / 2).toBeGreaterThanOrEqual(6)
      expect(x + parseFloat(style.width) / 2).toBeLessThanOrEqual(384)
      expect(y - parseFloat(style.minHeight)).toBeGreaterThan(50)
      expect(y).toBeLessThan(560)
    }
  })

  it('test_a_line_that_is_closed_leads_down_to_who_is_still_there', async () => {
    const page = await render(deepFamily(40), { zoom: 170, x: 200, y: 9000 })
    expect(page.card('1')).not.toBeNull()
    expect(page.trail()).toContain('Generation')
    await page.draw(deepFamily(4))

    const [, y] = footOf(page, '16')
    expect(y).toBeGreaterThan(0)
    expect(y).toBeLessThan(560)
  })

  it('test_coming_nearer_is_seen_step_by_step_unless_somebody_wants_less_motion', async () => {
    const steps: FrameRequestCallback[] = []
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('requestAnimationFrame', (step: FrameRequestCallback) => steps.push(step))
    const { ask, place, host, settle } = await render(small())
    const [, , from] = place()
    await ask('zoomIn')
    const run = async (now: number) => {
      for (const step of steps.splice(0)) step(now)
      await settle()
    }
    await run(0)
    await run(150)
    const [, , between] = place()
    expect(host.hasAttribute('data-moving')).toBe(true)
    expect(between).toBeGreaterThan(from)
    await run(900)
    expect(host.hasAttribute('data-moving')).toBe(false)
    const [, , end] = place()
    expect(end).toBeGreaterThan(between)
    await run(1200)
    expect(place()[2]).toBe(end)
  })

  it('test_coming_nearer_does_not_take_the_focus_back_from_where_it_went_meanwhile', async () => {
    const steps: FrameRequestCallback[] = []
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('requestAnimationFrame', (step: FrameRequestCallback) => steps.push(step))
    const { card, ask, settle } = await render(small())
    const elsewhere = document.createElement('button')
    document.body.append(elsewhere)
    for (const next of [elsewhere, null]) {
      card('1')!.focus()
      await ask('zoomIn')
      steps.at(-1)!(0)
      next?.focus()
      steps.at(-1)!(1000)
      await settle()

      expect(document.activeElement).toBe(next ?? card('1'))
    }
  })

  it('test_the_focus_from_afar_has_its_face_and_its_name_alone_or_beside_a_partner', async () => {
    const window = { zoom: 45, x: 195, y: 400 }
    for (const partners of [[], [treeMark('p')]]) {
      document.body.replaceChildren()
      const { card } = await render({ ...small(), partners }, window)
      expect(card('1')!.closest('rt-tree-card')!.getAttribute('data-size')).toBe('small')
      expect(card('1')!.querySelector('[aria-hidden] > span')!.textContent).toBe('Invented 1')
      expect(card('1')!.querySelector('rt-face')).not.toBeNull()
    }
  })

  it('test_what_was_kept_is_not_moved_by_the_first_measure', async () => {
    const real = { clientWidth: 800, clientHeight: 700 }
    const spies = Object.entries(real).map(([name, value]) =>
      vi.spyOn(HTMLElement.prototype, name as 'clientWidth', 'get').mockReturnValue(value)
    )
    const { place } = await render(small(), { zoom: 90, x: 111, y: 333 })
    for (const spy of spies) spy.mockRestore()

    expect(place()).toEqual([111, 333, 90])
  })

  it('test_it_comes_back_as_it_was_left', async () => {
    const left = { zoom: 90, x: 111, y: 333 }
    const { place } = await render(small(), left)

    expect(place()).toEqual([111, 333, 90])
  })

  it('test_a_portrait_that_arrives_later_moves_nothing', async () => {
    const { card, draw, place, press } = await render(small(), { zoom: 90, x: 111, y: 333 })
    card('1')!.focus()
    await press('ArrowUp')
    const before = place()
    const drawing = small()
    drawing.ancestors[1].portrait = portrait
    await draw(drawing)

    expect(card('2')!.querySelector('img')!.getAttribute('src')).toBe('/p/2')
    expect(place()).toEqual(before)
    expect(document.activeElement).toBe(card('2'))
  })

  it.each([164, 100, 50])(
    'test_an_image_that_fails_leaves_initials_in_the_same_frame: %d',
    async (zoom) => {
      const drawing = small()
      Object.assign(drawing.ancestors[1], { portrait, initials: 'KG' })
      drawing.ancestors[2].initials = 'QÑ'
      const { card, settle } = await render(drawing, { zoom, x: 200, y: 400 })
      const box = (id: string) => {
        const { minHeight, width } = card(id)!.closest<HTMLElement>('rt-tree-card')!.style
        return `${minHeight} ${width}`
      }
      const before = box('2')
      expect(box('3')).toBe(before)
      expect(card('3')!.querySelector('rt-face')!.textContent.trim()).toBe('QÑ')
      card('2')!.querySelector('img')!.dispatchEvent(new Event('error'))
      await settle()

      expect(card('2')!.querySelector('rt-face')!.textContent.trim()).toBe('KG')
      expect(box('2')).toBe(before)
    }
  )

  it('test_a_dot_is_full_for_whoever_has_a_portrait_and_asks_for_no_image', async () => {
    const drawing = fullFamily(6)
    for (const one of drawing.ancestors) one.portrait = portrait
    drawing.ancestors[8].portrait = undefined
    const { host } = await render(drawing, { zoom: 60, x: 200, y: 400 })
    const paths = [...host.querySelectorAll('[data-dots]')].map(
      (path) => path.getAttribute('d')!.match(/M/g)!.length
    )
    const cards = host.querySelectorAll('rt-tree-card').length

    expect(paths).toContain(1)
    expect(paths.reduce((all, one) => all + one, 0) + cards).toBe(127)
    // Only frames, however many there are.
    expect(host.querySelectorAll('img').length).toBeLessThanOrEqual(cards)
  })

  it('test_a_card_of_somebody_else_never_shows_the_face_of_the_one_before', async () => {
    const drawing = deepFamily(40)
    for (const [at, one] of drawing.ancestors.entries()) {
      one.portrait = { ...portrait, src: `/p/${at}` }
    }
    const { host, stage, settle } = await render(drawing, { zoom: 170, x: 200, y: 400 })
    const before = [...host.querySelectorAll('rt-tree-card')]
    const images = [...host.querySelectorAll('img')]
    for (let times = 0; times < 6; times++) {
      stage.dispatchEvent(new WheelEvent('wheel', { deltaY: -900, cancelable: true }))
    }
    await settle()

    // The same elements for other persons, and a new image for each.
    const now = [...host.querySelectorAll('rt-tree-card')]
    expect(now.filter((one) => before.includes(one)).length).toBeGreaterThan(2)
    expect(images.filter((one) => one.isConnected && one.src.endsWith('/p/0'))).toHaveLength(1)
    expect(images.filter((one) => one.isConnected).length).toBeLessThanOrEqual(2)
  })

  it('test_the_way_up_a_line_is_no_button_when_it_is_small_and_a_tap_or_the_keyboard_comes_nearer', async () => {
    const { card, chosen, press, settle } = await render(small(), { zoom: 50, x: 200, y: 400 })
    expect(card('3+')!.getAttribute('role')).toBe('img')
    expect(card('3+')!.getAttribute('aria-label')).toBe('Invented 3+')
    card('3+')!.click()
    await settle()
    expect(card('3+')!.tagName).toBe('BUTTON')
    expect(chosen).toEqual([])
    card('3+')!.click()
    expect(chosen.map(({ id }) => id)).toEqual(['3+'])

    card('3')!.focus()
    await press('ArrowUp')
    expect(document.activeElement).toBe(card('3+'))
    expect(card('3+')!.tagName).toBe('BUTTON')
  })

  // The way back lies over the top of the drawing, as wide as it: in a short stage that is
  // where a finger lands.
  it('test_a_drag_that_starts_on_the_way_back_moves_the_drawing_and_presses_nothing', async () => {
    const page = await render(deepFamily(60), { zoom: 170, x: 200, y: 400 })
    page.card('1')!.focus()
    for (let times = 0; times < 34; times++) await page.press('ArrowUp')
    const trail = page.host.querySelector<HTMLElement>('[data-testid="familyTree.trail"]')!
    const step = trail.querySelector<HTMLElement>('[data-step]')!
    // One line, or it would lie over the end of the line: the names give way.
    expect(trail.classList).not.toContain('flex-wrap')
    expect(step.classList).toContain('truncate')
    const [x, y] = page.place()
    const at = (type: string, clientX: number, clientY: number) =>
      step.dispatchEvent(
        new PointerEvent(type, {
          ...{ clientX, clientY, pointerId: 1, bubbles: true, buttons: 1, button: 0 },
        })
      )

    at('pointerdown', 200, 20)
    at('pointermove', 200, 120)
    at('pointerup', 200, 120)
    // The click that a mouse adds when it lets go over the name it began on.
    step.click()
    await page.settle()

    expect(page.place().slice(0, 2)).toEqual([x, y + 100])
    // Still where it was: nobody was visited.
    expect(page.trail()).toContain('Generation 3')
  })

  it.each([
    ['how much there is above', 'higher', null],
    ['why nothing more opens', 'note', 'There are too many'],
  ])(
    'test_a_drag_that_starts_on_the_line_that_says_%s_moves_the_drawing',
    async (_, line, note) => {
      const page = await render(fullFamily(6), { zoom: 170, x: 200, y: 400 }, 76)
      page.fixture.componentRef.setInput('note', note)
      await page.settle()
      const over = page.host.querySelector<HTMLElement>(`[data-testid="familyTree.${line}"]`)!
      // Without it a phone would take the finger for one that scrolls the page.
      expect(over.classList).toContain('touch-none')
      const [x, y] = page.place()
      const at = (type: string, clientX: number, clientY: number) =>
        over.firstElementChild!.dispatchEvent(
          new PointerEvent(type, {
            ...{ clientX, clientY, pointerId: 1, bubbles: true, buttons: 1, button: 0 },
          })
        )

      at('pointerdown', 200, 20)
      at('pointermove', 200, 120)
      at('pointerup', 200, 120)
      await page.settle()

      expect(page.place().slice(0, 2)).toEqual([x, y + 100])
    }
  )

  it('test_the_way_back_is_said_once_the_focus_is_out_of_sight', async () => {
    const page = await render(deepFamily(60), { zoom: 170, x: 200, y: 400 })
    expect(page.trail()).toBeUndefined()
    page.card('1')!.focus()
    for (let times = 0; times < 34; times++) await page.press('ArrowUp')
    expect(page.trail()).toMatch(
      /^Invented 1 ?› ?Invented 2 ?… ?Invented \d+ ?… ?Generation 3[0-9]$/
    )

    const steps = page.host.querySelectorAll<HTMLElement>('[data-step]')
    steps[2].click()
    await page.settle()
    expect(document.activeElement).toBe(page.card(steps[2].dataset['step']!))
    page.host.querySelector<HTMLElement>('[data-step="1"]')!.click()
    await page.settle()
    expect(page.trail()).toBeUndefined()
    expect(document.activeElement).toBe(page.card('1'))
  })

  it('test_it_says_how_many_generations_are_above_what_one_sees', async () => {
    const page = await render(fullFamily(6), null, 76)
    const higher = () =>
      page.host.querySelector('[data-testid="familyTree.higher"]')?.textContent.trim()
    // All that is drawn is in sight, and less of it from nearer.
    expect(higher()).toBe('70 above')
    await page.ask('zoomIn')
    expect(higher()).toMatch(/^7[1-5] above$/)
  })

  it('test_it_says_nothing_when_everybody_known_is_in_sight', async () => {
    const page = await render(fullFamily(1), null, 1)

    expect(page.host.querySelector('[data-testid="familyTree.higher"]')).toBeNull()
  })

  it('test_a_frame_of_a_line_is_made_again_when_the_stage_changes', async () => {
    let measure = () => undefined as void
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(changed: () => void) {
          measure = changed
        }
        observe = () => undefined
        disconnect = () => undefined
      }
    )
    let size = { clientWidth: 390, clientHeight: 420 }
    for (const name of ['clientWidth', 'clientHeight'] as const) {
      vi.spyOn(HTMLElement.prototype, name, 'get').mockImplementation(() => size[name])
    }
    const page = await render(small(), { zoom: 100, x: 195, y: 400 })
    page.card('3+')!.click()
    const line = Array.from({ length: 10 }, (_, up) => String(3n * 2n ** BigInt(up + 1)))
    const end = `${line.at(-1)}+`
    await page.draw(drawnFamily(['1', '2', '3', '4', '5?', ...line, end]))
    size = { clientWidth: 900, clientHeight: 800 }
    measure()
    await page.settle()
    const [x, y] = footOf(page, end)
    const cut = [...page.host.querySelectorAll<HTMLElement>('rt-tree-card')].filter((card) => {
      const foot = page.place()[1] - parseFloat(card.style.bottom)
      return foot > 801 && foot - parseFloat(card.style.minHeight) < 799
    })
    vi.restoreAllMocks()

    expect(Math.abs(x - 450)).toBeLessThan(2)
    expect(y).toBeLessThan(250)
    expect(cut).toEqual([])
  })

  it('test_all_of_it_stays_all_of_it_with_more_generations', async () => {
    const page = await render(fullFamily(4))
    await page.ask('showWhole')
    await page.draw(fullFamily(8))
    const now = page.place()
    await page.ask('showWhole')

    expect(page.place()).toEqual(now)
  })

  it('test_only_what_is_in_sight_is_in_the_page', async () => {
    const { host, press, card } = await render(deepFamily(270), { zoom: 164, x: 200, y: 400 })
    expect(host.querySelectorAll('rt-tree-card').length).toBeLessThan(60)

    // The arrows still go all the way up.
    for (let times = 0; times < 40; times++) await press('ArrowUp')
    const at = String(2n ** 40n)
    expect(document.activeElement).toBe(card(at))
    expect(card('1')).toBeNull()
    // And read whoever they reach.
    expect(card(at)!.closest('rt-tree-card')!.getAttribute('data-size')).toBe('full')
    expect(host.querySelectorAll('rt-tree-card').length).toBeLessThan(60)
  })

  it('test_somebody_on_three_branches_leads_from_the_full_card_to_each_reference', async () => {
    const drawing = drawnFamily(['1', '2', '3', '4', '5', '6=4', '7=4'])
    drawing.ancestors[3].actions = [
      { id: 'repeated', label: 'Also there' },
      { id: 'parents', label: 'Other parents' },
    ]
    const page = await render(drawing, { zoom: 164, x: 200, y: 700 })
    const { host, card, acts, settle, chosen } = page
    const other = async () => {
      host.querySelector<HTMLElement>('[data-action="repeated"][data-of="4"]')!.click()
      await settle()
    }
    for (const id of ['6', '7', '6']) {
      await other()
      expect(document.activeElement).toBe(card(id))
      expect(card(id)!.className).toContain('outline-accent')
      card(id)!.click()
      await settle()
      expect(document.activeElement).toBe(card('4'))
      expect(card('4')!.className).toContain('outline-accent')
    }

    host.querySelector<HTMLElement>('[data-action="parents"][data-of="4"]')!.click()
    expect(acts).toEqual(['4 parents'])
    expect(chosen).toEqual([])
  })

  it('test_a_reference_is_a_small_card_that_says_it_and_looks_like_no_other', async () => {
    const drawing = drawnFamily(['1', '2', '3', '4', '5', '6=4', '7'])
    const { card } = await render(drawing, { zoom: 170, x: 200, y: 700 })
    const size = (id: string) => card(id)!.closest('rt-tree-card')!.getAttribute('data-size')

    expect([size('4'), size('6')]).toEqual(['full', 'small'])
    expect(card('6')!.tagName).toBe('BUTTON')
    expect(card('6')!.querySelector('rt-icon')).not.toBeNull()
    expect(card('4')!.querySelector('rt-icon')).toBeNull()
    const way = card('6')!.querySelector('rt-icon')!.parentElement!
    expect(way.className).toContain('text-accent')
    expect(way.textContent.trim()).toBe(drawing.ancestors[5].lines[0])
  })

  it('test_the_mark_of_whom_a_reference_led_to_goes_by_itself', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const drawing = drawnFamily(['1', '2', '3', '4', '6=4'])
      const page = await render(drawing, { zoom: 100, x: 200, y: 500 })
      page.card('6')!.click()
      await page.settle()
      expect(page.card('4')!.className).toContain('outline-accent')
      vi.advanceTimersByTime(4100)
      await page.settle()
      expect(page.card('4')!.className).not.toContain('outline-accent')
    } finally {
      vi.useRealTimers()
    }
  })

  it('test_a_reference_to_who_is_not_drawn_asks_for_them_and_goes_there', async () => {
    const drawing = drawnFamily(['1', '2', '3', '4', '5?', '6=8', '4+'])
    const page = await render({ ...drawing, start: 2 }, { zoom: 100, x: 200, y: 500 })
    page.card('6')!.click()
    expect(page.travels).toEqual(['8'])

    const grown = drawnFamily(['1', '2', '3', '4', '5?', '6=8', '8', '9'])
    await page.draw({ ...grown, start: 2, growth: 1 })
    expect(document.activeElement).toBe(page.card('8'))
    expect(page.card('8')!.className).toContain('outline-accent')
  })

  describe('growing', () => {
    const start = 3
    /** Three generations, and more above each great-grandparent; one of them opens. */
    const first = (growth = 0) => ({
      ...drawnFamily([
        ...Array.from({ length: 15 }, (_, at) => `${at + 1}`),
        ...Array.from({ length: 8 }, (_, at) => `${at + 8}+`),
      ]),
      ...{ start, growth },
    })
    const more = (opened: readonly number[], growth = 1) => ({
      ...drawnFamily([
        ...Array.from({ length: 15 }, (_, at) => `${at + 1}`),
        ...Array.from({ length: 8 }, (_, at) => at + 8)
          .filter((id) => !opened.includes(id))
          .map((id) => `${id}+`),
        ...opened.flatMap((id) => [`${2 * id}`, `${2 * id + 1}`]),
        ...opened.flatMap((id) => [4 * id, 4 * id + 1, 4 * id + 2, 4 * id + 3]).map(String),
        ...opened
          .flatMap((id) => [4 * id, 4 * id + 1, 4 * id + 2, 4 * id + 3])
          .map((id) => `${id}+`),
      ]),
      ...{ start, growth },
    })
    const all = [8, 9, 10, 11, 12, 13, 14, 15]
    const drag = (page: Awaited<ReturnType<typeof render>>, x: number, y: number) => {
      page.pointer('pointerdown', 200, 200)
      page.pointer('pointermove', 200 + x, 200 + y)
      page.pointer('pointerup', 200 + x, 200 + y)
      return page.settle()
    }
    /** Without the rounding of the page. */
    const exact = ({ fixture, windows }: Awaited<ReturnType<typeof render>>, id: string) => {
      const window = windows.at(-1)!
      const layout = treeLayout(fixture.componentInstance.drawing(), 1)
      const { x, y } = placed(layout, layout.byId.get(id)!, window.zoom)
      return [window.x + x, window.y + y]
    }

    it('test_nothing_opens_until_somebody_moves_and_then_what_is_near_the_nearest_first', async () => {
      const page = await render(first(), { zoom: 100, x: 200, y: 300 })
      await new Promise((resolve) => setTimeout(resolve, 300))
      expect(page.rests).toEqual([])
      expect(page.host.hasAttribute('data-growing')).toBe(false)

      await drag(page, 0, 200)
      expect(page.host.hasAttribute('data-growing')).toBe(true)
      const { open, near, isAsked } = await page.rested()
      expect(isAsked).toBe(false)
      expect(open).toHaveLength(8)
      expect(open.slice(0, 2).sort()).toEqual(['11+', '12+'])
      expect(near).toContain('1')
      expect(near).toContain('11')
      expect(page.host.hasAttribute('data-growing')).toBe(false)
    })

    it('test_a_line_that_is_far_away_does_not_open', async () => {
      const page = await render(first(), { zoom: 1000, x: 200, y: 3000 })
      await drag(page, 0, 60)
      const { open, near } = await page.rested()

      expect(open.length).toBeLessThan(5)
      expect(near).not.toContain('8')
    })

    it('test_it_waits_while_a_finger_is_down', async () => {
      const page = await render(first(), { zoom: 100, x: 200, y: 300 })
      page.pointer('pointerdown', 200, 200)
      page.pointer('pointermove', 200, 300)
      await page.settle()
      await new Promise((resolve) => setTimeout(resolve, 300))
      expect(page.rests).toEqual([])
      expect(page.fixture.componentInstance.isAtRest()).toBe(false)
      page.pointer('pointerup', 200, 300)
      await page.rested()
      expect(page.fixture.componentInstance.isAtRest()).toBe(true)
    })

    it('test_the_whole_tree_and_the_way_to_the_focus_open_nothing', async () => {
      const page = await render(first(), { zoom: 100, x: 200, y: 300 })
      for (const id of ['showWhole', 'showFocus'] as const) {
        await drag(page, 0, 40)
        await page.ask(id)
        page.rests.length = 0
        await new Promise((resolve) => setTimeout(resolve, 300))
        expect(page.rests, id).toEqual([])
      }
    })

    it.each<[string, TreeWindow]>([
      ['near', { zoom: 170, x: 260, y: 700 }],
      ['afar', { zoom: 60, x: 180, y: 380 }],
      ['among dots', { zoom: 20, x: 200, y: 300 }],
    ])('test_whoever_is_in_the_middle_stays_there: %s', async (_name, window) => {
      const page = await render(first(), window)
      await drag(page, 7, 13)
      await page.rested()
      const before = [...all, 2, 3, 4, 5, 6, 7].map(String)
      const middle = (id: string) => {
        const [x, y] = exact(page, id)
        return Math.hypot(x - 195, y - 280)
      }
      const [anchor] = before.sort((a, b) => middle(a) - middle(b))
      const at = exact(page, anchor)
      const size = page.card(anchor)?.closest<HTMLElement>('rt-tree-card')!.style.width
      await page.draw(more([8, 9, 10, 11]))
      const now = exact(page, anchor)

      expect(Math.abs(now[0] - at[0])).toBeLessThan(1)
      expect(Math.abs(now[1] - at[1])).toBeLessThan(1)
      expect(page.card(anchor)?.closest<HTMLElement>('rt-tree-card')!.style.width).toBe(size)
      // And again while it folds.
      await page.draw(first(2))
      const folded = exact(page, anchor)
      expect(Math.hypot(folded[0] - at[0], folded[1] - at[1])).toBeLessThan(1)
    })

    it.each<[string, TreeWindow]>([
      ['with names', { zoom: 100, x: 195, y: 640 }],
      ['nearer', { zoom: 140, x: 195, y: 800 }],
      ['with whole names', { zoom: 170, x: 195, y: 1260 }],
    ])('test_of_two_equally_near_the_same_one_stays_at_every_step: %s', async (_name, window) => {
      const page = await render(first(), window)
      await drag(page, 0, 40)
      await page.rested()
      const people = Array.from({ length: 15 }, (_, at) => `${at + 1}`)
      const places = () => people.map((id) => exact(page, id))
      const before = places()
      const moved = people.map(() => 0)
      const steps = [[8], [8, 9], [8, 9, 10], [8, 9, 10, 11], [8, 9, 10, 11, 15], all]
      for (const [at, opened] of steps.entries()) {
        await page.draw(more(opened, at + 1))
        for (const [who, [x, y]] of places().entries()) {
          moved[who] = Math.max(moved[who], Math.hypot(x - before[who][0], y - before[who][1]))
        }
      }

      expect(Math.min(...moved)).toBeLessThan(1)
    })

    it('test_whoever_has_the_keyboard_stays_where_they_are_and_keeps_it', async () => {
      const page = await render(first(), { zoom: 100, x: 200, y: 500 })
      page.card('1')!.focus()
      for (const key of ['ArrowUp', 'ArrowUp', 'ArrowUp']) await page.press(key)
      expect(document.activeElement).toBe(page.card('8'))
      await page.rested()
      const at = exact(page, '8')
      await page.draw(more(all))
      const now = exact(page, '8')

      expect(Math.hypot(now[0] - at[0], now[1] - at[1])).toBeLessThan(1)
      expect(document.activeElement).toBe(page.card('8'))
    })

    it('test_a_note_with_the_keyboard_stays_a_button_while_its_neighbours_open', async () => {
      const page = await render(first(), { zoom: 300, x: 200, y: 900 })
      page.card('1')!.focus()
      for (let up = 0; up < 4; up++) await page.press('ArrowUp')
      const at = exact(page, '8+')
      await page.draw(more(all.slice(1)))
      const now = exact(page, '8+')

      expect(Math.hypot(now[0] - at[0], now[1] - at[1])).toBeLessThan(1)
      expect(page.card('8+')!.tagName).toBe('BUTTON')
      expect(document.activeElement).toBe(page.card('8+'))
    })

    it('test_the_keyboard_is_on_the_parent_when_the_note_it_was_on_opens', async () => {
      const page = await render(first(), { zoom: 100, x: 200, y: 500 })
      page.card('1')!.focus()
      for (let up = 0; up < 4; up++) await page.press('ArrowUp')
      expect(document.activeElement).toBe(page.card('8+'))
      await page.draw(more([8]))

      expect(document.activeElement).toBe(page.card('16'))
    })

    it('test_up_from_a_note_opens_it_and_goes_on_to_the_parent', async () => {
      const page = await render(first(), { zoom: 100, x: 200, y: 500 })
      page.card('1')!.focus()
      for (let up = 0; up < 4; up++) await page.press('ArrowUp')
      expect(document.activeElement).toBe(page.card('8+'))
      // It is not taken away from whoever is on it.
      expect((await page.rested()).open).not.toContain('8+')
      await page.press('ArrowUp')
      expect(page.rests.at(-1)).toMatchObject({ open: ['8+'], isAsked: true })
      await page.draw(more([8]))

      expect(document.activeElement).toBe(page.card('16'))
    })

    it('test_a_button_opens_the_nearest_ones_and_brings_them_into_the_stage', async () => {
      const page = await render(first(), { zoom: 100, x: 200, y: 300 })
      await page.ask('openHigher')
      expect(page.rests.at(-1)!.isAsked).toBe(true)
      expect(page.rests.at(-1)!.open).toHaveLength(8)
      await page.draw(more(all))
      const [, y] = exact(page, '32')
      const near = ['44', '45', '46', '47', '48', '49'].map((id) => exact(page, id)[1])

      expect(y).toBe(near[0])
      expect(near[0]).toBeGreaterThan(0)

      await page.draw({ ...fullFamily(3), start, growth: 2 })
      expect(page.fixture.componentInstance.canGrow()).toBe(false)
    })

    it('test_it_says_why_nothing_more_opens', async () => {
      const page = await render(first(), null, 9)
      page.fixture.componentRef.setInput('note', 'There are too many')
      await page.settle()

      const note = page.host.querySelector('[data-testid="familyTree.note"]')
      expect(note!.textContent.trim()).toBe('There are too many')
      expect(page.host.querySelector('[data-testid="familyTree.higher"]')).toBeNull()
    })

    it('test_beside_it_are_the_names_of_the_generations_once_somebody_moves', async () => {
      const page = await render(deepFamily(30), { zoom: 100, x: 200, y: 500 })
      const ruler = () =>
        [...page.host.querySelectorAll<HTMLElement>('[data-generation]')].map((one) => ({
          generation: +one.dataset['generation']!,
          text: one.textContent.trim(),
        }))
      expect(ruler()[0]).toEqual({ generation: 1, text: 'Gen. 1: 2' })
      await drag(page, 0, 3000)
      const high = ruler().map(({ generation }) => generation)
      expect(Math.min(...high)).toBeGreaterThan(1)
      await page.ask('showFocus')
      expect(ruler()).toEqual([])
    })

    it('test_a_generation_is_named_by_whoever_of_it_is_in_view_while_a_finger_moves', async () => {
      const page = await render(fullFamily(3), { zoom: 100, x: 195, y: 500 })
      const layout = treeLayout(fullFamily(3), 1)
      const third = () =>
        page.host.querySelector('[data-generation="2"]')!.textContent.trim().split(': ')[1]
      const inView = () => {
        const [left, top, zoom] = page.place()
        return ['4', '5', '6', '7'].filter((id) => {
          const { x, y, width, height } = placed(layout, layout.byId.get(id)!, zoom)
          return left + x + width / 2 >= 0 && left + x - width / 2 <= 390 && top + y - height <= 560
        })
      }
      page.pointer('pointerdown', 200, 200)
      const seen = new Set<string>()
      for (const x of [200, 120, 40, -40, -120, -200]) {
        page.pointer('pointermove', x, 200)
        await page.settle()
        expect(third()).toBe(inView().join())
        seen.add(third())
      }
      page.pointer('pointerup', -200, 200)

      expect(seen.size).toBeGreaterThan(2)
    })
  })

  it('test_partners_and_children_are_pressed_too', async () => {
    const drawing = drawnFamily(['1'], {
      partners: [treeMark('p1')],
      children: [{ ...treeMark('c1'), partner: 0 }],
    })
    const { card, chosen, host } = await render(drawing)
    card('p1')!.click()
    card('c1')!.click()

    expect(chosen.map(({ id }) => id)).toEqual(['p1', 'c1'])
    // The line of a couple is double.
    expect(host.querySelectorAll('[data-line="couple"]')[0].getAttribute('d')).toMatch(/^M[^M]+$/)
  })
})
