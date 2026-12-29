import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { RtLifeBarsComponent, type LifeBar } from './life-bars.component'

const bar = (id: string, life: LifeBar['life'], legendary = false): LifeBar => ({
  ...{ id, name: `Zorvan ${id}`, detail: '1700–1760', link: `/${id}`, life, legendary },
})
const years = (startIsEstimate: boolean, endIsEstimate: boolean) => ({
  ...{ start: 0.25, end: 0.5, startIsEstimate, endIsEstimate },
})

describe('RtLifeBarsComponent', () => {
  async function render(bars: LifeBar[], rule: number | null = 0.4) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] })
    const fixture = TestBed.createComponent(RtLifeBarsComponent)
    for (const [name, value] of Object.entries({
      ...{
        heading: 'Generaciones 1 a 12',
        note: 'La raya marca 1750',
        bars,
        branch: 2,
        rule,
        marks: [{ at: 0.5, label: '1800' }],
      },
      legend: { recorded: 'Anotado', estimated: 'Calculado', legendary: 'Leyenda' },
    })) {
      fixture.componentRef.setInput(name, value)
    }
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const pieces = [...host.querySelectorAll('a')].map((row) =>
      [...row.querySelectorAll('[data-piece]')].map((piece) => piece.getAttribute('data-piece'))
    )
    return { host, pieces }
  }

  it('test_only_the_estimated_end_of_a_life_is_dashed', async () => {
    const { pieces, host } = await render([
      bar('a', years(false, false)),
      bar('b', years(false, true)),
      bar('c', years(true, false)),
      bar('d', years(true, true)),
    ])

    expect(pieces).toEqual([
      ['recorded'],
      ['recorded', 'estimated'],
      ['estimated', 'recorded'],
      ['estimated'],
    ])
    for (const piece of host.querySelectorAll('[data-piece]')) {
      const isGuess = piece.getAttribute('data-piece') === 'estimated'
      expect(piece.classList.contains('border-dashed')).toBe(isGuess)
    }
  })

  it('test_a_life_stands_where_its_years_are', async () => {
    const { host } = await render([bar('a', years(false, false))])
    const { left, width } = host.querySelector<HTMLElement>('[data-life]')!.style

    expect([left, width]).toEqual(['25%', '25%'])
    expect(host.querySelector<HTMLElement>('[data-testid="life.rule"]')!.style.left).toBe('40%')
  })

  it('test_somebody_without_years_has_a_row_and_no_bar', async () => {
    const { host } = await render([bar('a', null)], null)

    expect(host.querySelector('a')!.getAttribute('href')).toBe('/a')
    expect(host.querySelector('[data-life]')).toBeNull()
    // No axis either: there is nothing to measure.
    expect(host.textContent).not.toContain('1800')
    expect(host.querySelector('[data-testid="life.rule"]')).toBeNull()
  })

  it('test_a_legendary_life_has_another_texture_and_italics', async () => {
    const { host } = await render([
      bar('a', years(false, false)),
      bar('b', years(false, false), true),
    ])
    const [plain, legendary] = [...host.querySelectorAll('[data-piece]')].map(
      (one) => one.className
    )

    expect(plain).not.toContain('repeating')
    expect(legendary).toContain('repeating')
    expect(host.querySelectorAll('.type-name-legendary')).toHaveLength(1)
  })

  it('test_a_life_of_its_own_branch_has_its_colour_and_one_of_several_the_ink', async () => {
    const { host } = await render([
      bar('a', years(false, false)),
      { ...bar('b', years(false, false)), branch: 3 },
      { ...bar('c', years(false, false)), branch: null },
    ])
    const colours = [...host.querySelectorAll('a')].map((row) =>
      row.style.getPropertyValue('--life')
    )

    expect(host.style.getPropertyValue('--life')).toBe('var(--branch-2)')
    expect(colours).toEqual(['', 'var(--branch-3)', 'var(--ink-2)'])
  })
})
