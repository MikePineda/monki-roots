import { TestBed } from '@angular/core/testing'
import { RtShareBarsComponent } from './share-bars.component'

describe('RtShareBarsComponent', () => {
  it('test_each_bar_is_a_part_of_its_own_whole_with_its_numbers_written', async () => {
    const fixture = TestBed.createComponent(RtShareBarsComponent)
    fixture.componentRef.setInput('bars', [
      { id: 1, label: '2 de 2 papás', share: 1 },
      { id: 2, label: '1 de 4 abuelos', share: 0.25 },
      { id: 3, label: '0 de 8 bisabuelos', share: 0 },
    ])
    await fixture.whenStable()
    const rows = [...(fixture.nativeElement as HTMLElement).querySelectorAll('li')]
    const bars = rows.map((row) => row.querySelector<HTMLElement>('[data-bar]')!)

    expect(rows.map((row) => row.textContent!.trim())).toEqual([
      ...['2 de 2 papás', '1 de 4 abuelos', '0 de 8 bisabuelos'],
    ])
    expect(bars.map((bar) => bar.style.width)).toEqual(['100%', '25%', '0%'])
    // Something is never drawn as nothing, nor nothing as something.
    expect(bars.map((bar) => bar.classList.contains('min-w-0.5'))).toEqual([true, true, false])
    expect(bars.every((bar) => bar.closest('[aria-hidden="true"]'))).toBe(true)
  })
})
