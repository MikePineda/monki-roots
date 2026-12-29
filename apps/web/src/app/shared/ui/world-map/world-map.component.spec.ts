import { TestBed } from '@angular/core/testing'
import type { MapWorld } from './map-marks'
import { RtWorldMapComponent, type MapLine, type MapShade } from './world-map.component'

const square = (x: number, y: number, side: number) => ({
  point: [x + side / 2, y + side / 2] as const,
  box: [x, y, x + side, y + side] as const,
  path: `M${x} ${y}l${side} 0 0 ${side} ${-side} 0z`,
})
const WORLD: MapWorld = {
  ...{ width: 8000, height: 4160, outline: 'M0 0z', graticule: '', land: '' },
  countries: [
    { code: 'AA', ...square(4000, 1000, 600) },
    { code: 'BB', ...square(5000, 1200, 500) },
    { code: 'CC', ...square(1000, 3000, 900) },
    { code: 'DD', point: [4300, 1300] },
    { code: 'EE', point: [5600, 1500] },
  ],
}
const SHADES: MapShade[] = [
  { code: 'AA', tone: 'class-4' },
  { code: 'BB', tone: 'guess' },
  { code: 'EE', tone: 'class-1' },
]

describe('RtWorldMapComponent', () => {
  async function render(options: { shades?: MapShade[]; lines?: MapLine[] } = {}) {
    const fixture = TestBed.createComponent(RtWorldMapComponent)
    const { shades = SHADES, lines = [] } = options
    const inputs = {
      ...{
        world: WORLD,
        shades,
        lines,
        frame: shades.map(({ code }) => code),
        label: 'The world',
        keysLabel: 'keys',
      },
      ...{ zoomInLabel: 'in', zoomOutLabel: 'out', fitLabel: 'fit', wholeLabel: 'whole' },
      wholeScreenLabel: 'whole screen',
    }
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value)
    fixture.nativeElement.querySelector('[data-map-stage]').setPointerCapture = vi.fn()
    const chosen: (string | null)[] = []
    fixture.componentInstance.choose.subscribe((code) => chosen.push(code))
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const find = (selector: string) => host.querySelector<HTMLElement>(selector)
    const window = () => {
      const [x, y, scale] = find('g[transform]')!
        .getAttribute('transform')!
        .match(/-?[\d.]+(?:e-?\d+)?/g)!
        .map(Number)
      return { x, y, scale }
    }
    const press = async (id: string) => {
      find(`[data-testid="map.${id}"]`)!.click()
      await fixture.whenStable()
    }
    const pointer = (type: string, id: number, x: number, y: number) =>
      find('[data-map-stage]')!.dispatchEvent(
        new PointerEvent(type, {
          ...{ pointerId: id, clientX: x, clientY: y, button: 0, buttons: 1, bubbles: true },
        })
      )
    const click = (selector: string, x: number, y: number) =>
      find(selector)!.dispatchEvent(
        new MouseEvent('click', { clientX: x, clientY: y, bubbles: true })
      )
    return { fixture, host, find, window, press, pointer, click, chosen }
  }

  it('test_the_first_view_frames_the_countries_with_ancestors', async () => {
    const { window, press } = await render()
    const first = window()
    const inside = (x: number, y: number) => {
      const [left, top] = [x * first.scale + first.x, y * first.scale + first.y]
      return left > 0 && left < 390 && top > 0 && top < 340
    }

    expect([inside(4000, 1000), inside(5600, 1700)]).toEqual([true, true])
    // The one without ancestors is out of sight.
    expect(inside(1900, 3000)).toBe(false)
    await press('whole')
    expect(window().scale).toBeCloseTo(390 / 8000)
    await press('fit')
    expect(window()).toEqual(first)
  })

  it('test_a_country_without_a_polygon_gets_a_marker', async () => {
    const { host, press } = await render()
    const marks = () =>
      [...host.querySelectorAll('[data-mark]')].map((mark) => mark.getAttribute('data-mark'))

    expect(marks()).toEqual(['EE'])
    // In the whole world the others are still 24 px wide: 500 units are.
    await press('whole')
    expect(marks()).toEqual(['EE'])
  })

  it('test_lines_keep_their_width_while_the_map_grows', async () => {
    const { find, window, press } = await render({
      lines: [{ from: 'AA', to: 'BB', weight: 3 }],
    })
    const width = () =>
      Number(find('[data-line="AA-BB"]')!.getAttribute('stroke-width')) * window().scale

    expect(width()).toBeCloseTo(5)
    await press('zoomIn')
    expect(width()).toBeCloseTo(5)
  })

  it('test_a_drag_moves_the_map_and_is_not_a_tap', async () => {
    const { fixture, window, pointer, click, chosen, press } = await render()
    await press('zoomIn')
    const before = window()
    pointer('pointerdown', 1, 100, 100)
    pointer('pointermove', 1, 130, 90)
    pointer('pointerup', 1, 130, 90)
    click('[data-code="AA"]', 130, 90)
    await fixture.whenStable()

    expect(window().x - before.x).toBeCloseTo(30)
    expect(chosen).toEqual([])
  })

  it('test_changing_the_frame_moves_the_map_only_when_asked', async () => {
    const { fixture, window, press } = await render()
    const first = window()
    fixture.componentRef.setInput('frame', ['CC'])
    await fixture.whenStable()
    expect(window()).toEqual(first)

    await press('fit')
    const second = window()
    expect(second).not.toEqual(first)
    fixture.componentRef.setInput('frame', ['AA'])
    fixture.componentRef.setInput('subject', 'moves')
    await fixture.whenStable()
    expect(window()).not.toEqual(second)
  })

  it('test_the_map_tells_what_is_out_of_sight_when_it_stands_still', async () => {
    const { fixture, press, pointer } = await render()
    const told: (readonly string[])[] = []
    fixture.componentInstance.outsideChange.subscribe((codes) => told.push(codes))
    fixture.componentRef.setInput('watched', ['AA', 'CC'])
    await fixture.whenStable()
    expect(told.at(-1)).toEqual(['CC'])

    await press('zoomIn')
    const before = told.length
    pointer('pointerdown', 1, 300, 100)
    pointer('pointermove', 1, -2000, 100)
    await fixture.whenStable()
    expect(told).toHaveLength(before)
    pointer('pointerup', 1, -2000, 100)
    await fixture.whenStable()
    expect(told.at(-1)).toEqual(['AA', 'CC'])
    await press('whole')
    expect(told.at(-1)).toEqual([])
  })

  it('test_a_line_is_ink_with_a_casing_and_never_the_colour_of_a_control', async () => {
    const { host, find } = await render({ lines: [{ from: 'AA', to: 'BB', weight: 1 }] })
    const line = find('[data-line]')!

    expect(line.getAttribute('class')).toBe('stroke-ink-1')
    expect(line.previousElementSibling!.getAttribute('class')).toBe('stroke-surface-0')
    expect(host.querySelector('marker path')!.getAttribute('class')).toContain('fill-ink-1')
    expect(host.querySelector('svg')!.innerHTML).not.toContain('accent')
  })

  it('test_the_keyboard_moves_and_enlarges_the_map', async () => {
    const { fixture, find, window, press } = await render()
    const before = window()
    const key = async (name: string) => {
      find('[data-map-stage]')!.dispatchEvent(new KeyboardEvent('keydown', { key: name }))
      await fixture.whenStable()
    }
    await press('zoomIn')
    const near = window()
    await key('ArrowRight')
    expect(near.x - window().x).toBeCloseTo(60)
    await key('0')
    expect(window()).toEqual(before)
    await key('+')
    expect(window()).toEqual(near)
  })

  it('test_the_buttons_enlarge_towards_the_most_important_country', async () => {
    const { window, press } = await render()
    await press('whole')
    for (let times = 0; times < 5; times++) await press('zoomIn')
    const { x, y, scale } = window()

    expect(4300 * scale + x).toBeCloseTo(195, 0)
    expect(1300 * scale + y).toBeCloseTo(170, 0)
  })

  it('test_two_fingers_enlarge_the_map', async () => {
    const { fixture, window, pointer } = await render()
    const before = window()
    pointer('pointerdown', 1, 150, 150)
    pointer('pointerdown', 2, 200, 150)
    pointer('pointermove', 2, 250, 150)
    await fixture.whenStable()

    expect(window().scale / before.scale).toBeCloseTo(2)
  })

  it('test_a_tap_says_which_country_and_only_those_with_ancestors', async () => {
    const { click, chosen, find } = await render()
    click('[data-code="AA"]', 5, 5)
    click('[data-land="CC"]', 5, 5)

    expect(chosen).toEqual(['AA', null])
    expect(find('[data-code="CC"]')).toBeNull()
  })

  it('test_a_country_selected_elsewhere_comes_into_sight', async () => {
    const { fixture, window, find } = await render()
    fixture.componentRef.setInput('selected', 'CC')
    await fixture.whenStable()
    const { x, y, scale } = window()

    expect(1450 * scale + x).toBeCloseTo(195, 0)
    expect(3450 * scale + y).toBeGreaterThan(0)
    expect(find('[data-selected]')).not.toBeNull()
  })
})
