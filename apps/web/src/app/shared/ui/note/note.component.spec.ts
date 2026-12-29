import { TestBed } from '@angular/core/testing'
import { RtNoteComponent } from './note.component'

describe('RtNoteComponent', () => {
  async function render(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(RtNoteComponent)
    for (const [name, value] of Object.entries({ text: 'Este árbol es privado.', ...inputs })) {
      fixture.componentRef.setInput(name, value)
    }
    await fixture.whenStable()
    return fixture.nativeElement as HTMLElement
  }
  const icon = (host: HTMLElement) => host.querySelector('use')!.getAttribute('href')

  it('test_a_note_is_a_sentence_beside_a_decorative_icon', async () => {
    const host = await render({ icon: 'lock' })

    expect(host.textContent?.trim()).toBe('Este árbol es privado.')
    expect(host.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(icon(host)).toMatch(/#lock$/)
  })

  it('test_a_note_is_a_soft_block_on_the_warm_wash_in_ink_at_500', async () => {
    const host = await render()

    for (const name of ['bg-warm-soft', 'rounded-md', 'text-ink-1', 'type-label', 'font-medium']) {
      expect(host.classList, name).toContain(name)
    }
  })

  it('test_a_note_has_the_info_icon_unless_it_is_about_something_else', async () => {
    expect(icon(await render())).toMatch(/#info$/)
    expect(icon(await render({ icon: 'key-round' }))).toMatch(/#key-round$/)
  })

  it('test_a_note_is_not_an_error_and_never_takes_the_accent', async () => {
    for (const host of [await render(), await render({ tone: 'plain' })]) {
      expect(host.outerHTML).not.toContain('accent')
      expect(host.hasAttribute('role')).toBe(false)
    }
  })

  it('test_a_second_remark_in_a_card_has_no_wash_of_its_own', async () => {
    const host = await render({ tone: 'plain' })

    expect(host.className).not.toMatch(/\bbg-/)
    expect(host.classList).toContain('text-ink-2')
  })
})
