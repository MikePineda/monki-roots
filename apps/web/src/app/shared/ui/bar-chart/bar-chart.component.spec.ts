import { TestBed } from '@angular/core/testing'
import { RtBarChartComponent } from './bar-chart.component'

describe('RtBarChartComponent', () => {
  async function rows(bars: unknown[]) {
    const fixture = TestBed.createComponent(RtBarChartComponent)
    fixture.componentRef.setInput('bars', bars)
    await fixture.whenStable()
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('li')]
  }
  const width = (row: Element) => row.querySelector<HTMLElement>('[data-bar]')!.style.width

  it('test_bars_share_one_scale_and_show_their_value', async () => {
    const [longest, half] = await rows([
      { label: 'Aurelio', value: 60, branch: 1 },
      { label: 'Ofelia', value: 30, branch: 2 },
    ])

    expect([width(longest), width(half)]).toEqual(['100%', '50%'])
    expect(half.textContent).toMatch(/Ofelia\s*30/)
  })

  it('test_a_branch_bar_carries_its_shape_and_a_plain_one_uses_ink', async () => {
    const [branch, plain] = await rows([
      { label: 'Aurelio', value: 2, branch: 1 },
      { label: 'Países', value: 1 },
    ])

    expect(branch.querySelector('rt-branch-marker')).not.toBeNull()
    expect(plain.querySelector('.bg-ink-2')).not.toBeNull()
  })

  it('test_bars_of_zero_have_no_length', async () => {
    const [zero] = await rows([{ label: 'Nadie', value: 0 }])

    expect(width(zero)).toBe('0%')
  })
})
