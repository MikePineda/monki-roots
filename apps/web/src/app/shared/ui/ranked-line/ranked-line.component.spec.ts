import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtRankedLineComponent } from './ranked-line.component'

@Component({
  selector: 'app-probe',
  imports: [RtRankedLineComponent],
  template: `
    <button
      rt-ranked-line
      type="button"
      name="Orsavio de Monteniebla"
      length="68 gen."
      reach="hasta 50 a. C."
      legendaryLabel="Termina en leyenda"
      [rank]="1"
      [share]="1"
      [branch]="1"
      [selected]="true"
    ></button>
    <button
      rt-ranked-line
      type="button"
      name="Ginés Montefrío"
      length="19 gen."
      reach="hasta 1430"
      [rank]="2"
      [share]="0.28"
      [branch]="1"
    ></button>
  `,
})
class Probe {}

describe('RtRankedLineComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
  }

  it('test_a_ranked_line_says_its_place_its_end_and_how_far_it_goes', async () => {
    const [first, second] = await render()

    for (const text of ['1', 'Orsavio de Monteniebla', '68 gen.', 'hasta 50 a. C.']) {
      expect(first.textContent).toContain(text)
    }
    expect(first.textContent).toContain('Termina en leyenda')
    expect(second.textContent).not.toContain('leyenda')
    expect(second.querySelector<HTMLElement>('[data-bar]')!.style.width).toBe('28%')
  })

  it('test_the_selected_line_is_announced_and_has_more_than_a_colour', async () => {
    const [first, second] = await render()
    const icon = (row: Element) => row.querySelector('use')?.getAttribute('href')

    expect([first, second].map((row) => row.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
    ])
    expect(first.classList.contains('line-selected')).toBe(true)
    expect(icon(first)).toContain('#check')
    expect(icon(second)).toContain('#chevron-down')
  })
})
