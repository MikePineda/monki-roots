import { TestBed } from '@angular/core/testing'
import { RtGenerationRiverComponent, type RiverColumn } from './generation-river.component'

const column = (...counts: number[]): RiverColumn => ({
  bands: counts.map((count, at) => ({ tone: (['unknown', 1, 2] as const)[at], count })),
})

describe('RtGenerationRiverComponent', () => {
  async function render(columns: RiverColumn[], inputs: object = {}) {
    const fixture = TestBed.createComponent(RtGenerationRiverComponent)
    const set = async (values: object) => {
      for (const [name, value] of Object.entries(values)) fixture.componentRef.setInput(name, value)
      await fixture.whenStable()
    }
    await set({ columns, mode: 'share', current: 1, label: 'River', keysLabel: 'keys', ...inputs })
    const host = fixture.nativeElement as HTMLElement
    const chosen: number[] = []
    fixture.componentInstance.choose.subscribe((generation) => chosen.push(generation))
    const stage = host.querySelector<HTMLElement>('[data-river-stage]')!
    const heights = () =>
      [...host.querySelectorAll('[data-column]')].map((drawn) =>
        [...drawn.querySelectorAll('rect')].reduce(
          (sum, rect) => sum + Number(rect.getAttribute('height')),
          0
        )
      )
    return { host, set, chosen, stage, heights }
  }

  it('test_all_columns_are_as_high_in_share_and_as_high_as_their_number_in_size', async () => {
    const { heights, set } = await render([column(0, 2), column(0, 1000), column(0, 500)])
    expect(heights()).toEqual([116, 116, 116])

    await set({ mode: 'size' })
    // Two persons next to a thousand can still be seen.
    expect(heights()).toEqual([3, 116, 58])
  })

  it('test_whoever_has_no_known_country_has_a_band', async () => {
    const { host } = await render([column(3, 1)])
    const bands = [...host.querySelectorAll<SVGElement>('[data-band]')]
    expect(bands.map(({ dataset }) => dataset['band'])).toEqual(['unknown', '1'])
    expect(Number(bands[0].getAttribute('height'))).toBeCloseTo(86)
  })

  it('test_hundreds_of_generations_draw_only_those_near_the_view', async () => {
    const { host, set, stage } = await render(Array.from({ length: 270 }, () => column(1, 2, 3)))
    expect(host.querySelectorAll('[data-column]').length).toBeLessThan(30)

    await set({ current: 200 })
    expect(stage.scrollLeft).toBeGreaterThan(5000)
    stage.dispatchEvent(new Event('scroll'))
    await set({})
    expect(host.querySelector('[data-column="200"]')).not.toBeNull()
    expect(host.querySelector('[data-column="1"]')).toBeNull()
    expect(host.querySelectorAll('rect').length).toBeLessThan(120)
  })

  it('test_the_strip_stays_where_the_reader_left_it_until_the_next_step', async () => {
    const { set, stage } = await render(Array.from({ length: 270 }, () => column(1)))
    stage.scrollLeft = 3000
    stage.dispatchEvent(new Event('scroll'))
    await set({})
    expect(stage.scrollLeft).toBe(3000)
    await set({ current: 2 })
    expect(stage.scrollLeft).toBe(0)
  })

  it('test_a_tap_and_the_keys_ask_for_a_generation_that_is_there', async () => {
    const { chosen, stage, set } = await render(
      Array.from({ length: 270 }, () => column(1)),
      { current: 3 }
    )
    stage.dispatchEvent(new MouseEvent('click', { clientX: 28 * 6 + 3, bubbles: true }))
    const press = (key: string) =>
      stage.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
    for (const key of ['ArrowRight', 'ArrowLeft', 'End', 'Home', 'a']) press(key)
    expect(chosen).toEqual([7, 4, 2, 270, 1])

    await set({ current: 270 })
    press('ArrowRight')
    expect(chosen).toHaveLength(5)
  })
})
