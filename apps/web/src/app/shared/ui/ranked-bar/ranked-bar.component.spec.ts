import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtRankedBarComponent } from './ranked-bar.component'

@Component({
  selector: 'app-probe',
  imports: [RtRankedBarComponent],
  template: `
    <button rt-ranked-bar type="button" name="Glim" value="1,200" [share]="1"></button>
    <button
      rt-ranked-bar
      type="button"
      name="Vex"
      value="300"
      note="1 approximate"
      [share]="0.25"
      [selected]="true"
    ></button>
  `,
})
class Probe {}

describe('RtRankedBarComponent', () => {
  it('test_a_ranked_bar_says_its_number_and_is_a_choice', async () => {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const [first, second] = (fixture.nativeElement as HTMLElement).querySelectorAll('button')

    expect(first.textContent).toContain('1,200')
    expect(second.textContent).toContain('1 approximate')
    expect(second.querySelector<HTMLElement>('[data-bar]')!.style.width).toBe('25%')
    expect([first, second].map((row) => row.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
    ])
  })
})
