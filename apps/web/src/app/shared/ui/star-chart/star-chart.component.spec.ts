import { TestBed } from '@angular/core/testing'
import { installFakeCanvas, removeFakeCanvas } from '../../../../testing/fake-canvas'
import { RtStarChartComponent } from './star-chart.component'
import type { StarName, StarSky } from './star-marks'

/** The pole, two parents and somebody far out behind the one on the left. */
const SKY: StarSky = {
  ...{ x: [0, -0.3, 0.3, -0.9], y: [0, 0, 0, 0], hangsFrom: [-1, 0, 0, 1] },
  ...{ magnitudes: [1, 1, 1, 5], isHollow: [0, 0, 0, 1], isDouble: [0, 0, 0, 1] },
  ...{ radii: [0, 0.3, 0.6, 0.9], boundaries: [Math.PI] },
}
const NAMES: StarName[] = [{ lines: ['Glim', 'bisabuelo'], x: -0.5, y: 0.4, stars: 1 }]

describe('RtStarChartComponent', () => {
  let strokes: ReturnType<typeof installFakeCanvas>['strokes']
  let frames: FrameRequestCallback[]

  beforeEach(() => {
    strokes = installFakeCanvas().strokes
    frames = []
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame))
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    removeFakeCanvas()
  })

  async function render(sky = SKY) {
    const theme = document.createElement('div')
    theme.dataset['theme'] = 'dark'
    document.body.append(theme)
    const fixture = TestBed.createComponent(RtStarChartComponent)
    theme.append(fixture.nativeElement)
    const inputs = {
      ...{ sky, names: NAMES, label: 'The sky', keysLabel: 'keys' },
      ...{
        zoomInLabel: 'in',
        zoomOutLabel: 'out',
        wholeLabel: 'whole',
        wholeScreenLabel: 'screen',
      },
    }
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value)
    fixture.nativeElement.querySelector('[data-star-stage]').setPointerCapture = vi.fn()
    const chosen: (number | null)[] = []
    fixture.componentInstance.choose.subscribe((star) => chosen.push(star))
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const stage = host.querySelector<HTMLElement>('[data-star-stage]')!
    /** Runs the frame that was asked for, and says what it painted. */
    const painted = async () => {
      await fixture.whenStable()
      strokes.length = 0
      for (const frame of frames.splice(0)) frame(0)
      return [...strokes]
    }
    const press = async (id: string) => {
      host.querySelector<HTMLElement>(`[data-testid="stars.${id}"]`)!.click()
      await fixture.whenStable()
    }
    const pointer = (type: string, id: number, x: number, y: number) =>
      stage.dispatchEvent(
        new PointerEvent(type, {
          ...{ pointerId: id, clientX: x, clientY: y, button: 0, buttons: 1, bubbles: true },
        })
      )
    const click = (x: number, y: number) =>
      stage.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: y, bubbles: true }))
    const scale = () => Number(host.dataset['scale'])
    const select = async (star: number | null) => {
      fixture.componentRef.setInput('selected', star)
      await fixture.whenStable()
      return host.dataset['selectedAt']?.split(' ').map(Number)
    }
    return { fixture, host, stage, painted, press, pointer, click, chosen, scale, select }
  }

  it('test_the_sky_is_painted_with_the_tokens_of_its_theme', async () => {
    const { painted } = await render()
    const colours = new Set((await painted()).map(({ colour }) => colour))

    expect(colours).toContain('dark var(--ink-1)')
    expect(colours).toContain('dark var(--hairline)')
    expect([...colours].every((colour) => colour.startsWith('dark var(--'))).toBe(true)
  })

  it('test_red_is_for_the_selected_star_alone', async () => {
    const { painted, select } = await render()
    const isRed = (colour: string) => colour.includes('accent')

    expect((await painted()).filter(({ colour }) => isRed(colour))).toEqual([])
    await select(1)
    expect((await painted()).filter(({ colour }) => isRed(colour))).toHaveLength(1)
  })

  it('test_rings_and_constellations_are_named', async () => {
    const { painted } = await render()
    const words = (await painted()).flatMap(({ text }) => text ?? [])
    expect(words).toEqual(['1', '2', '3', 'Glim', 'bisabuelo'])
  })

  it('test_whoever_is_the_pole_is_written_under_it_and_no_name_covers_them', async () => {
    const { fixture, painted } = await render()
    fixture.componentRef.setInput('poleName', 'Tú')
    const words = async () => (await painted()).flatMap(({ text }) => text ?? [])
    expect(await words()).toContain('Tú')
    fixture.componentRef.setInput('names', [{ lines: ['Glim'], x: 0, y: 0.06, stars: 9 }])
    const found = await words()
    expect(found).toContain('Tú')
    expect(found).not.toContain('Glim')
  })

  it('test_a_legendary_star_is_an_outline_as_soon_as_there_is_room_for_a_hole', async () => {
    const { painted, press } = await render()
    // The far one is a pale grain of dust in the whole sky.
    expect((await painted()).map(({ colour }) => colour)).toContain('dark var(--ink-3)')
    for (let times = 0; times < 6; times++) await press('zoomIn')
    await press('zoomIn')
    const before = (await painted()).filter(({ colour }) => colour === 'dark var(--ink-2)').length
    expect(before).toBeGreaterThan(1)
  })

  it('test_a_name_never_crosses_the_seam_between_both_sides_of_the_family', async () => {
    const { fixture, painted } = await render()
    const wordsAt = async (y: number) => {
      const names = [{ lines: ['Glim'], x: -0.05, y, stars: 1 }]
      fixture.componentRef.setInput('names', names)
      return (await painted()).flatMap(({ text }) => text ?? [])
    }

    expect(await wordsAt(-0.75)).not.toContain('Glim')
    // Under the pole there is no seam.
    expect(await wordsAt(0.75)).toContain('Glim')
  })

  it('test_a_tap_chooses_the_star_and_the_empty_sky_none', async () => {
    const { click, chosen, select } = await render()
    const [x, y] = (await select(1))!
    click(x + 5, y - 3)
    await vi.waitFor(() => expect(chosen).toEqual([1]))
    click(195, 350)
    await vi.waitFor(() => expect(chosen).toEqual([1, null]))
  })

  it('test_a_second_tap_enlarges_around_the_finger_and_chooses_nobody', async () => {
    const { fixture, click, chosen, scale, select } = await render()
    const before = await select(1)
    click(before![0], before![1])
    click(before![0], before![1])
    await fixture.whenStable()

    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(chosen).toEqual([])
    expect(scale()).toBeGreaterThan(2)
    const after = [...fixture.nativeElement.dataset['selectedAt'].split(' ').map(Number)]
    // Whole pixels, so one of rounding.
    expect(Math.hypot(after[0] - before![0], after[1] - before![1])).toBeLessThanOrEqual(1)
  })

  it('test_a_drag_moves_the_sky_and_is_not_a_tap', async () => {
    const { fixture, host, press, pointer, click, chosen, select } = await render()
    await press('zoomIn')
    const [x, y] = (await select(0))!
    pointer('pointerdown', 1, 100, 100)
    pointer('pointermove', 1, 130, 90)
    pointer('pointerup', 1, 130, 90)
    click(130, 90)
    await fixture.whenStable()

    expect(host.dataset['selectedAt']).toBe(`${x + 30} ${y - 10}`)
    expect(chosen).toEqual([])
  })

  it('test_a_finger_moves_an_image_and_the_stars_are_drawn_again_when_it_lets_go', async () => {
    const { press, pointer, painted } = await render()
    await press('zoomIn')
    await painted()
    pointer('pointerdown', 1, 100, 100)
    pointer('pointermove', 1, 130, 100)
    await painted()
    pointer('pointermove', 1, 140, 100)
    const moving = (await painted()).length
    pointer('pointerup', 1, 140, 100)
    const still = (await painted()).length

    expect(moving).toBeGreaterThan(0)
    // The same window, and now with every star of it.
    expect(still).toBeGreaterThan(moving + 4)
  })

  it('test_two_fingers_enlarge_the_sky_and_the_button_shows_it_whole_again', async () => {
    const { fixture, scale, pointer, press } = await render()
    pointer('pointerdown', 1, 150, 150)
    pointer('pointerdown', 2, 200, 150)
    pointer('pointermove', 2, 250, 150)
    await fixture.whenStable()
    expect(scale()).toBeCloseTo(2)

    await press('whole')
    expect(scale()).toBe(1)
  })

  it('test_the_keyboard_moves_and_enlarges_the_sky', async () => {
    const { fixture, stage, scale, select } = await render()
    const key = async (name: string) => {
      stage.dispatchEvent(new KeyboardEvent('keydown', { key: name }))
      await fixture.whenStable()
    }
    await key('+')
    expect(scale()).toBe(2)
    const [x] = (await select(0))!
    await key('ArrowRight')
    expect((await select(0))![0]).toBe(x - 60)
    await key('0')
    expect(scale()).toBe(1)
  })

  it('test_a_star_chosen_with_a_button_comes_into_sight', async () => {
    const { select, press } = await render()
    await select(2)
    for (let times = 0; times < 4; times++) await press('zoomIn')

    // Star 1 is far to the left of star 2 by now.
    const [x, y] = (await select(1))!
    expect([x, y]).toEqual([195, 195])
  })

  it('test_another_sky_starts_whole', async () => {
    const { fixture, press, scale } = await render()
    await press('zoomIn')
    fixture.componentRef.setInput('sky', { ...SKY })
    await fixture.whenStable()
    expect(scale()).toBe(1)
  })
})
