import { TestBed } from '@angular/core/testing'
import { RtPeriodBarsComponent } from './period-bars.component'

describe('RtPeriodBarsComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(RtPeriodBarsComponent)
    const chosen: string[] = []
    fixture.componentInstance.choose.subscribe((id) => chosen.push(id))
    fixture.componentRef.setInput('label', 'Siglos')
    fixture.componentRef.setInput('selected', 'b')
    fixture.componentRef.setInput('legend', [
      { slot: 1, label: 'Aurelio' },
      { slot: null, label: 'Varios' },
    ])
    fixture.componentRef.setInput('bars', [
      {
        ...{ id: 'a', label: 'Siglo XVII', text: '40', description: 'Aurelio 30, varios 10' },
        parts: [
          { slot: 1, value: 30 },
          { slot: 2, value: 0 },
          { slot: null, value: 10 },
        ],
      },
      {
        ...{ id: 'b', label: 'Siglo XVI', text: '20', description: 'Aurelio 20' },
        parts: [{ slot: 1, value: 20 }],
      },
    ])
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { host, chosen, buttons: [...host.querySelectorAll('button')] }
  }

  it('test_every_bar_is_measured_against_the_longest_one', async () => {
    const { buttons } = await render()
    const widths = buttons.map((button) =>
      [...button.querySelectorAll<HTMLElement>('[data-part]')].map(({ style }) => style.width)
    )

    expect(widths).toEqual([['75%', '25%'], ['50%']])
  })

  it('test_a_period_is_a_button_that_says_its_parts', async () => {
    const { buttons, chosen } = await render()
    buttons[0].click()

    expect(chosen).toEqual(['a'])
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    expect(buttons[0].textContent).toContain('Aurelio 30, varios 10')
  })

  it('test_every_colour_has_its_name', async () => {
    const { host } = await render()

    expect(
      [...host.querySelectorAll('ul:first-child li')].map((li) => li.textContent.trim())
    ).toEqual(['Aurelio', 'Varios'])
  })
})
