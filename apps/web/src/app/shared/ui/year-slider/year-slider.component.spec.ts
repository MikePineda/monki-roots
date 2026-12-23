import { TestBed } from '@angular/core/testing'
import { RtYearSliderComponent } from './year-slider.component'

describe('RtYearSliderComponent', () => {
  async function render(position = 1650) {
    const fixture = TestBed.createComponent(RtYearSliderComponent)
    const moves: number[] = []
    fixture.componentInstance.positionChange.subscribe((to) => moves.push(to))
    for (const [name, value] of Object.entries({
      ...{ label: 'Año', min: -49, max: 2026, position, text: `Año ${position}` },
      ...{ minText: '50 a. C.', maxText: '2026', stepsLabel: 'Pasos' },
      steps: [
        { years: -25, label: '−25', name: '25 años antes' },
        { years: 1, label: '+1', name: '1 año después' },
      ],
    })) {
      fixture.componentRef.setInput(name, value)
    }
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { host, moves, slider: host.querySelector('input')! }
  }

  it('test_the_slider_is_a_native_range_that_says_the_year_in_words', async () => {
    const { slider } = await render()

    expect([slider.type, slider.min, slider.max, slider.value]).toEqual([
      ...['range', '-49', '2026', '1650'],
    ])
    expect(slider.getAttribute('aria-label')).toBe('Año')
    expect(slider.getAttribute('aria-valuetext')).toBe('Año 1650')
  })

  it('test_sliding_and_the_buttons_ask_for_a_position', async () => {
    const { host, slider, moves } = await render()
    slider.value = '1700'
    slider.dispatchEvent(new Event('input'))
    for (const button of host.querySelectorAll('button')) button.click()

    expect(moves).toEqual([1700, 1625, 1651])
  })

  it('test_steps_stop_at_the_ends', async () => {
    const start = await render(-40)
    start.host.querySelectorAll('button')[0].click()
    expect(start.moves).toEqual([-49])

    const end = await render(2026)
    expect([...end.host.querySelectorAll('button')].map(({ disabled }) => disabled)).toEqual([
      ...[false, true],
    ])
  })
})
