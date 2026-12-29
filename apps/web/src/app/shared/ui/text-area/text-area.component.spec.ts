import { TestBed } from '@angular/core/testing'
import { RtTextAreaComponent } from './text-area.component'

describe('RtTextAreaComponent', () => {
  async function render(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(RtTextAreaComponent)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    for (const [name, value] of Object.entries({ label: '¿Qué no cuadra?', ...inputs })) {
      fixture.componentRef.setInput(name, value)
    }
    await fixture.whenStable()
    return { fixture, host, field: host.querySelector('textarea')! }
  }

  afterEach(() => document.body.replaceChildren())

  it('test_it_is_named_by_its_visible_label_and_described_by_who_reads_it', async () => {
    const { host, field } = await render({ hint: 'Solo lo lees tú.', count: '0 de 1000' })
    const described = field.getAttribute('aria-describedby')!

    expect(host.querySelector('label')!.htmlFor).toBe(field.id)
    expect(host.querySelector(`#${described}`)?.textContent).toBe('Solo lo lees tú.')
  })

  it('test_it_writes_what_is_typed_to_its_value_with_its_lines', async () => {
    const { fixture, field } = await render()
    field.value = 'Una línea.\nOtra.'
    field.dispatchEvent(new Event('input'))

    expect(fixture.componentInstance.value()).toBe('Una línea.\nOtra.')
  })

  it('test_a_text_that_is_too_long_is_not_cut_and_says_what_is_wrong', async () => {
    const { host, field } = await render({ error: 'Quita 2 letras.', value: 'x'.repeat(5000) })

    expect(field.value).toHaveLength(5000)
    expect(field.hasAttribute('maxlength')).toBe(false)
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(host.querySelector('[aria-live="polite"]')?.textContent?.trim()).toBe('Quita 2 letras.')
  })

  it('test_the_count_is_never_announced_with_every_letter', async () => {
    const { host } = await render({ count: '71 de 1000' })
    const count = host.querySelector('[data-part="count"]')!

    expect(count.textContent).toBe('71 de 1000')
    expect(count.closest('[aria-live], [role="status"]')).toBeNull()
  })

  it('test_while_it_is_on_its_way_it_keeps_the_focus_and_takes_no_letter', async () => {
    const { fixture, field } = await render({ value: 'Nació antes.' })
    fixture.componentInstance.focus()
    fixture.componentRef.setInput('fixed', true)
    await fixture.whenStable()

    expect(field.readOnly).toBe(true)
    expect(field.disabled).toBe(false)
    expect(document.activeElement).toBe(field)
  })
})
