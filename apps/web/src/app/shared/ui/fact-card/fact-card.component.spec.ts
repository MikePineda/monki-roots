import { TestBed } from '@angular/core/testing'
import { RtFactCardComponent } from './fact-card.component'

describe('RtFactCardComponent', () => {
  async function render(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(RtFactCardComponent)
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value)
    await fixture.whenStable()
    return fixture.nativeElement as HTMLElement
  }
  const fact = { heading: 'El apellido más común', sentence: '12 llevan el apellido Tarnablix.' }

  it('test_the_number_is_for_the_eye_and_the_sentence_for_everybody', async () => {
    const host = await render({ ...fact, figure: '12', level: 3 })

    expect(host.querySelector('[role="heading"]')?.getAttribute('aria-level')).toBe('3')
    expect(host.querySelector('[data-figure]')?.textContent?.trim()).toBe('12')
    expect(host.querySelector('[data-figure]')?.getAttribute('aria-hidden')).toBe('true')
    expect(host.textContent).toContain(fact.sentence)
  })

  it('test_a_figure_in_the_serif_never_asks_for_figures_of_one_width', async () => {
    // The serif has proportional figures only (DESIGN.md, errata 1): asking would do nothing.
    const isTabular = async (figure: string) =>
      (await render({ ...fact, figure }))
        .querySelector('[data-figure]')!
        .classList.contains('tabular-nums')

    expect(await isTabular('1,284')).toBe(false)
    expect(await isTabular('50 a. C.')).toBe(false)
  })

  it('test_a_fact_is_a_card_and_the_fact_of_the_day_is_on_the_warm_wash', async () => {
    const [feed, day] = [await render(fact), await render({ ...fact, tone: 'warm' })]

    expect(feed.classList).toContain('rounded-md')
    expect(feed.classList).toContain('bg-surface-1')
    expect(day.classList).toContain('bg-warm-soft')
    expect(day.classList).not.toContain('bg-surface-1')
  })

  it('test_a_sentence_that_changes_in_its_place_is_read_aloud', async () => {
    const live = async (inputs: object) =>
      (await render({ ...fact, ...inputs })).querySelector('[data-sentence]')!.ariaLive

    expect(await live({})).toBeNull()
    expect(await live({ changes: true })).toBe('polite')
  })

  it('test_a_fact_without_one_number_has_no_empty_figure', async () => {
    expect((await render({ ...fact, figure: null })).querySelector('[data-figure]')).toBeNull()
  })
})
