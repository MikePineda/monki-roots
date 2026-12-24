import { TestBed } from '@angular/core/testing'
import { deepFamily, drawnFamily, fullFamily, treeMark } from '../../../../testing/drawn-family'
import type { TreeDrawing, TreeMark } from './family-tree-marks'
import type { TreeWindow } from './family-tree-window'
import { RtFamilyTreeComponent } from './family-tree.component'

const LABELS = {
  ...{ label: 'Tree', keysLabel: 'Keys', openLabel: 'Open the page' },
  ...{ wholeLabel: 'Whole', focusLabel: 'Focus', zoomInLabel: 'In', zoomOutLabel: 'Out' },
  beyondLabel: (count: number) => `${count} more above`,
}

describe('RtFamilyTree', () => {
  const portrait = { src: '/p/2', width: 4, height: 5 }

  async function render(drawing: TreeDrawing, window: TreeWindow | null = null) {
    const fixture = TestBed.createComponent(RtFamilyTreeComponent)
    for (const [name, value] of Object.entries({ ...LABELS, drawing, window })) {
      fixture.componentRef.setInput(name, value)
    }
    const chosen: TreeMark[] = []
    const acts: string[] = []
    const windows: (TreeWindow | null)[] = []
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
      ...{ fixture, host, stage, chosen, acts, windows, settle },
      card: (id: string) => host.querySelector<HTMLElement>(`[data-mark="${id}"]`),
      place: () => host.getAttribute('data-window')!.split(' ').map(Number),
      button: async (id: string) => {
        host.querySelector<HTMLElement>(`[data-testid="familyTree.${id}"]`)!.click()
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

  afterEach(() => document.body.replaceChildren())

  const small = () => drawnFamily(['1', '2', '3', '4', '5?', '3+'])

  it('test_a_press_says_who_and_a_gap_says_nothing', async () => {
    const { card, chosen } = await render(small())
    for (const id of ['2', '3+', '5', '1']) card(id)!.click()

    expect(chosen.map(({ id }) => id)).toEqual(['2', '3+', '1'])
    expect(card('5')!.getAttribute('role')).toBe('img')
  })

  it('test_a_finger_near_a_small_mark_means_that_mark', async () => {
    const { stage, chosen, card, place } = await render(fullFamily(6))
    const host = card('100')!.closest<HTMLElement>('rt-tree-card')!
    const [x, y] = place()
    const at = (more: number) => ({
      clientX: x + parseFloat(host.style.left) + more,
      clientY: y - parseFloat(host.style.bottom) - 1,
      bubbles: true,
    })
    expect(host.dataset['size']).toBe('dot')
    stage.dispatchEvent(new MouseEvent('click', at(1)))
    expect(chosen.map(({ id }) => id)).toEqual(['100'])

    stage.dispatchEvent(new MouseEvent('click', { ...at(0), clientY: -300 }))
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
    const { card, pointer, place, settle, chosen, windows, button } = await render(small())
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
    expect(windows.at(-1)).toMatchObject({ leaf: expect.any(Number) })
    await button('whole')
    expect(place().slice(0, 2)).toEqual([x, y])
    expect(windows.at(-1)).toBeNull()
  })

  it('test_two_fingers_and_the_buttons_enlarge_it', async () => {
    const { host, pointer, place, settle, button } = await render(fullFamily(4))
    const leaf = () => place()[2]
    const whole = leaf()
    expect(host.querySelectorAll('[data-size="mini"], [data-size="dot"]').length).toBeGreaterThan(
      10
    )
    pointer('pointerdown', 150, 200, 1)
    pointer('pointerdown', 200, 200, 2)
    pointer('pointermove', 300, 200, 2)
    pointer('pointerup', 300, 200, 2)
    pointer('pointerup', 150, 200, 1)
    await settle()
    expect(leaf()).toBeGreaterThanOrEqual(2.9 * whole)

    for (let times = 0; times < 5; times++) await button('zoomIn')
    expect(leaf()).toBe(164)
    expect(host.querySelector('[data-size="mini"], [data-size="dot"]')).toBeNull()
    for (let times = 0; times < 9; times++) await button('zoomOut')
    expect(leaf()).toBe(whole)
  })

  it('test_a_wheel_moves_what_is_out_of_sight_and_leaves_the_rest_to_the_page', async () => {
    const { stage, place, settle, button } = await render(fullFamily(6))
    const turn = (init: WheelEventInit) => {
      const event = new WheelEvent('wheel', { ...init, cancelable: true, bubbles: true })
      stage.dispatchEvent(event)
      return event.defaultPrevented
    }
    // All of it is in sight.
    expect(turn({ deltaY: 40 })).toBe(false)
    expect(turn({ deltaY: -100, ctrlKey: true, clientX: 200, clientY: 200 })).toBe(true)
    await button('zoomIn')
    await button('zoomIn')
    const [, y] = place()
    expect(turn({ deltaY: -40 })).toBe(true)
    await settle()
    expect(place()[1]).toBe(y + 40)
    for (let times = 0; times < 200; times++) turn({ deltaY: 100 })
    expect(turn({ deltaY: 100 })).toBe(false)
  })

  it('test_the_next_focus_starts_where_its_card_was_and_glides', async () => {
    const { host, card, draw, windows, place, settle } = await render(small())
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
    host.querySelector('[data-tree-stage] > div')!.dispatchEvent(new Event('transitionend'))
    await settle()
    expect(host.hasAttribute('data-moving')).toBe(false)
  })

  it('test_an_opened_branch_grows_and_whoever_is_under_it_stays', async () => {
    const page = await render(small())
    const footOf = (id: string) => {
      const [x, y] = page.place()
      const { left, bottom, width } = page.card(id)!.closest<HTMLElement>('rt-tree-card')!.style
      return [x + parseFloat(left) + parseFloat(width) / 2, y - parseFloat(bottom)]
    }
    const [x, y] = footOf('3')
    page.windows.length = 0
    page.card('3+')!.click()
    await page.draw({
      ...drawnFamily(['1', '2', '3', '4', '5?', '6', '7', '6+', '7.']),
      generations: 2,
    })
    const start = page.windows[0]!
    const moved = page.windows.at(-1)!
    const [nowX, nowY] = footOf('3')

    expect(Math.abs(nowX - (moved.x - start.x) - x)).toBeLessThanOrEqual(2)
    expect(Math.abs(nowY - (moved.y - start.y) - y)).toBeLessThanOrEqual(2)
  })

  it('test_what_was_kept_is_not_moved_by_the_first_measure', async () => {
    const real = { clientWidth: 800, clientHeight: 700 }
    const spies = Object.entries(real).map(([name, value]) =>
      vi.spyOn(HTMLElement.prototype, name as 'clientWidth', 'get').mockReturnValue(value)
    )
    const { place } = await render(small(), { leaf: 90, x: 111, y: 333 })
    for (const spy of spies) spy.mockRestore()

    expect(place()).toEqual([111, 333, 90])
  })

  it('test_it_comes_back_as_it_was_left', async () => {
    const left = { leaf: 90, x: 111, y: 333 }
    const { place } = await render(small(), left)

    expect(place()).toEqual([111, 333, 90])
  })

  it('test_a_portrait_that_arrives_later_moves_nothing', async () => {
    const { card, draw, place, press } = await render(small(), { leaf: 90, x: 111, y: 333 })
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
    async (leaf) => {
      const drawing = small()
      Object.assign(drawing.ancestors[1], { portrait, initials: 'KG' })
      drawing.ancestors[2].initials = 'QÑ'
      const { card, settle } = await render(drawing, { leaf, x: 200, y: 400 })
      const box = (id: string) => {
        const { minHeight, width } = card(id)!.closest<HTMLElement>('rt-tree-card')!.style
        return `${minHeight} ${width}`
      }
      const before = box('2')
      expect(box('3')).toBe(before)
      expect(card('3')!.querySelector('rt-portrait')!.textContent.trim()).toBe('QÑ')
      card('2')!.querySelector('img')!.dispatchEvent(new Event('error'))
      await settle()

      expect(card('2')!.querySelector('rt-portrait')!.textContent.trim()).toBe('KG')
      expect(box('2')).toBe(before)
    }
  )

  it('test_a_dot_is_full_for_whoever_has_a_portrait', async () => {
    const drawing = fullFamily(5)
    drawing.ancestors[40].portrait = portrait
    const { card, host } = await render(drawing)

    expect(card('41')!.className).toContain('bg-ink-3')
    expect(card('42')!.className).not.toContain('bg-ink-3')
    expect(card('41')!.textContent).toContain('Invented 41')
    // Nobody asks for an image that is not shown.
    expect(host.querySelector('img')).toBeNull()
  })

  it('test_the_way_to_a_branch_is_no_button_when_it_is_small_and_leads_to_who_is_below', async () => {
    const { card, chosen, press } = await render(small(), { leaf: 50, x: 200, y: 400 })
    expect(card('3+')!.getAttribute('role')).toBe('img')
    expect(card('3+')!.getAttribute('aria-label')).toBe('Invented 3+')
    card('3+')!.click()
    expect(chosen.map(({ id }) => id)).toEqual(['3'])

    card('3')!.focus()
    await press('ArrowUp')
    expect(document.activeElement).toBe(card('3'))
  })

  it('test_generations_without_room_are_counted_in_words', async () => {
    const { host, button } = await render({ ...fullFamily(7), known: 74 })
    const beyond = () => host.querySelector('[data-testid="familyTree.beyond"]')?.textContent.trim()
    expect(beyond()).toMatch(/^6[89] more above$/)

    for (let times = 0; times < 4; times++) await button('zoomIn')
    expect(beyond()).toBeUndefined()
  })

  it('test_only_what_is_in_sight_is_in_the_page', async () => {
    const { host, press, card } = await render(deepFamily(270), { leaf: 164, x: 200, y: 400 })
    expect(host.querySelectorAll('rt-tree-card').length).toBeLessThan(60)

    // The arrows still go all the way up.
    for (let times = 0; times < 40; times++) await press('ArrowUp')
    const at = String(2n ** 40n)
    expect(document.activeElement).toBe(card(at))
    expect(card('1')).toBeNull()
    expect(host.querySelectorAll('rt-tree-card').length).toBeLessThan(60)
  })

  it('test_the_same_person_twice_leads_from_one_place_to_the_other', async () => {
    const drawing = fullFamily(2)
    const actions = [
      { id: 'repeated', label: 'Also there' },
      { id: 'parents', label: 'Other parents' },
    ] as const
    for (const at of [3, 5]) {
      Object.assign(drawing.ancestors[at], { key: 'founder', actions })
    }
    const { host, card, acts, settle, chosen } = await render(drawing, {
      leaf: 164,
      x: 200,
      y: 700,
    })
    host.querySelector<HTMLElement>('[data-action="repeated"][data-of="4"]')!.click()
    await settle()
    expect(card('6')!.className).toContain('outline-accent')
    expect(document.activeElement).toBe(card('6'))

    host.querySelector<HTMLElement>('[data-action="parents"][data-of="6"]')!.click()
    expect(acts).toEqual(['6 parents'])
    expect(chosen).toEqual([])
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
    expect(host.querySelectorAll('path.stroke-surface-0')).toHaveLength(1)
  })
})
