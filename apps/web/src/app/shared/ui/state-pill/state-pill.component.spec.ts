import { TestBed } from '@angular/core/testing'
import { spokenText } from '../../../../testing/spoken-text'
import { RtStatePillComponent } from './state-pill.component'

describe('RtStatePillComponent', () => {
  async function render(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(RtStatePillComponent)
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value)
    await fixture.whenStable()
    return fixture.nativeElement as HTMLElement
  }

  it('test_the_words_say_the_state_and_nothing_of_it_is_a_control', async () => {
    const pill = await render({ text: 'Resuelto', tone: 'past', icon: 'check' })

    expect(spokenText(pill)).toBe('Resuelto')
    expect(pill.querySelector('a, button, [tabindex]')).toBeNull()
  })

  it('test_a_number_alone_is_read_with_what_it_counts', async () => {
    const pill = await render({ text: '3', tone: 'count', label: '3 nuevos' })

    expect(pill.querySelector('[aria-hidden]')?.textContent).toBe('3')
    expect(spokenText(pill.querySelector(':not([aria-hidden])'))).toBe('3 nuevos')
  })

  it.each([
    ['count', 'bg-accent-fill'],
    ['new', 'bg-accent-soft'],
    ['past', 'bg-surface-2'],
  ])('test_each_state_has_its_ground: %s', async (tone, ground) => {
    expect((await render({ text: 'x', tone })).classList).toContain(ground)
  })
})
