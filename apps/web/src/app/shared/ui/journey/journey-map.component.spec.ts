import { TestBed } from '@angular/core/testing'
import type { MapWorld } from '../world-map/map-marks'
import { RtJourneyMapComponent, type JourneyDot, type JourneyLine } from './journey-map.component'

const WORLD: MapWorld = {
  ...{ width: 8000, height: 4160, outline: 'M0 0z', graticule: '', land: '' },
  countries: [{ code: 'AA', point: [4000, 1000], path: 'M3900 900l200 0 0 200z' }],
}
const dot = (x: number, y: number, more: Partial<JourneyDot> = {}): JourneyDot => ({
  ...{ point: [x, y], tone: 1, size: 1 },
  ...more,
})

describe('RtJourneyMapComponent', () => {
  /** By number: Angular asks for frames of its own, and cancels them. */
  let frames: Map<number, FrameRequestCallback>
  let asked = 0
  beforeEach(() => {
    frames = new Map()
    vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
      frames.set(++asked, run)
      return asked
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  })
  afterEach(() => vi.unstubAllGlobals())

  async function render(inputs: {
    dots: JourneyDot[]
    before?: (readonly [number, number])[]
    lines?: JourneyLine[]
    still?: boolean
  }) {
    const fixture = TestBed.createComponent(RtJourneyMapComponent)
    const set = async (values: object) => {
      for (const [name, value] of Object.entries(values)) fixture.componentRef.setInput(name, value)
      await fixture.whenStable()
    }
    await set({ world: WORLD, label: 'The map', ...inputs })
    const host = fixture.nativeElement as HTMLElement
    const window = () => {
      const [x, y, scale] = host
        .querySelector('g[transform]')!
        .getAttribute('transform')!
        .match(/-?[\d.]+(?:e-?\d+)?/g)!
        .map(Number)
      return { x, y, scale }
    }
    const isSeen = (x: number, y: number) => {
      const at = window()
      const [left, top] = [x * at.scale + at.x, y * at.scale + at.y]
      return left > 0 && left < 390 && top > 0 && top < 300
    }
    const run = async (now: number) => {
      const due = [...frames.values()]
      frames.clear()
      for (const frame of due) frame(now)
      await fixture.whenStable()
    }
    return { host, set, window, isSeen, run }
  }

  it('test_the_view_holds_the_places_of_both_steps', async () => {
    const { isSeen } = await render({ dots: [dot(1500, 1500)], before: [[4500, 900]] })
    expect([isSeen(1500, 1500), isSeen(4500, 900), isSeen(7000, 3000)]).toEqual([true, true, false])
  })

  it('test_a_step_glides_to_its_view_and_a_still_map_jumps', async () => {
    const { set, window, isSeen, run } = await render({ dots: [dot(1500, 1500)] })
    const first = window()
    await set({ dots: [dot(5500, 2500)] })
    expect(window()).toEqual(first)
    await run(1000)
    await run(1200)
    expect(window()).not.toEqual(first)
    await run(2000)
    expect(isSeen(5500, 2500)).toBe(true)
    const last = window()
    await run(3000)
    expect(window()).toEqual(last)

    await set({ still: true, dots: [dot(1500, 1500)] })
    expect(isSeen(1500, 1500)).toBe(true)
  })

  it('test_a_step_without_places_leaves_the_map_where_it_is', async () => {
    const { set, window } = await render({ dots: [dot(1500, 1500)], still: true })
    const first = window()
    await set({ dots: [], before: [] })
    expect(window()).toEqual(first)
  })

  it('test_places_of_one_colour_and_size_are_one_path', async () => {
    const dots = [...Array(500).keys()].map((at) => dot(1000 + at, 1000, { tone: 2 }))
    const { host } = await render({ dots: [...dots, dot(900, 900, { size: 3, tone: 'other' })] })
    const paths = [...host.querySelectorAll<SVGElement>('[data-dots]')]

    expect(paths.map(({ dataset }) => [dataset['tone'], dataset['dots']])).toEqual([
      ['other', '1'],
      ['2', '500'],
    ])
    expect(host.querySelectorAll('path').length).toBeLessThan(20)
  })

  it('test_a_line_goes_from_the_parents_to_the_children_and_is_as_wide_as_its_weight', async () => {
    const line = { from: [4000, 900], to: [1500, 1500], weight: 3 } as const
    const { host, window } = await render({ dots: [dot(4000, 900)], lines: [line] })
    const drawn = host.querySelector('[data-line]')!

    expect(drawn.getAttribute('d')).toMatch(/^M4000 900Q.* 1500 1500$/)
    expect(Number(drawn.getAttribute('stroke-width')) * window().scale).toBeCloseTo(5)
  })
})
