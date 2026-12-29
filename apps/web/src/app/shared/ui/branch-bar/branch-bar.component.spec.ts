import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { spokenText } from '../../../../testing/spoken-text'
import { RtBranchBarComponent } from './branch-bar.component'

@Component({
  selector: 'app-probe',
  imports: [RtBranchBarComponent],
  template: `
    <button
      rt-branch-bar
      type="button"
      name="Yortu"
      value="31"
      detail="la más cercana, en la generación 5"
      [share]="0.5"
      [branch]="3"
      [selected]="chosen()"
    ></button>
    <div rt-branch-bar name="Abuela materna" value="sin datos" [branch]="4"></div>
  `,
})
class Probe {
  readonly chosen = signal(false)
}

describe('RtBranchBarComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const [row, plain] = (fixture.nativeElement as HTMLElement).children
    return { fixture, row, plain }
  }

  it('test_a_branch_says_its_name_its_count_and_draws_its_part_of_the_largest', async () => {
    const { row, plain } = await render()

    expect(spokenText(row)).toBe('Yortu 31 la más cercana, en la generación 5')
    const bar = row.querySelector<HTMLElement>('[data-bar]')!
    expect([bar.style.width, bar.classList.contains('bg-branch-3')]).toEqual(['50%', true])
    // Nothing is drawn for nothing.
    expect(plain.querySelector('[data-bar]')).toBeNull()
  })

  it('test_the_chosen_branch_is_told_by_more_than_its_colour', async () => {
    const { fixture, row, plain } = await render()
    expect(row.getAttribute('aria-pressed')).toBe('false')
    expect(plain.hasAttribute('aria-pressed')).toBe(false)

    fixture.componentInstance.chosen.set(true)
    await fixture.whenStable()

    expect(row.getAttribute('aria-pressed')).toBe('true')
    expect(row.querySelector('.bg-accent')).not.toBeNull()
  })
})
