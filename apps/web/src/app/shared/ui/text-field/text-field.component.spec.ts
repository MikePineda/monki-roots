import { TestBed } from '@angular/core/testing'
import { RtTextFieldComponent } from './text-field.component'

describe('RtTextFieldComponent', () => {
  async function render(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(RtTextFieldComponent)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    for (const [name, value] of Object.entries({ label: 'Frase de la familia', ...inputs })) {
      fixture.componentRef.setInput(name, value)
    }
    await fixture.whenStable()
    return { fixture, host, field: host.querySelector('input')! }
  }

  const passphrase = {
    kind: 'passphrase',
    revealLabel: 'Mostrar la frase',
    hideLabel: 'Ocultar la frase',
  }

  afterEach(() => document.body.replaceChildren())

  it('test_text_field_is_named_by_its_visible_label', async () => {
    const { host, field } = await render()
    const label = host.querySelector('label')!

    expect(label.textContent?.trim()).toBe('Frase de la familia')
    expect(label.htmlFor).toBe(field.id)
    expect(field.id).not.toBe('')
  })

  it('test_two_text_fields_never_share_an_id', async () => {
    const [first, second] = [await render(), await render()]

    expect(first.field.id).not.toBe(second.field.id)
  })

  it('test_text_field_writes_what_is_typed_to_its_value', async () => {
    const { fixture, field } = await render({ value: 'río' })
    expect(field.value).toBe('río')

    field.value = 'río manso'
    field.dispatchEvent(new Event('input'))

    expect(fixture.componentInstance.value()).toBe('río manso')
  })

  it('test_passphrase_field_toggles_visibility_and_keeps_focus', async () => {
    const { fixture, host, field } = await render(passphrase)
    const toggle = host.querySelector('button')!
    field.focus()
    expect(field.type).toBe('password')
    expect(toggle.getAttribute('aria-label')).toBe('Mostrar la frase')

    // A press moves the focus on mousedown unless it is prevented.
    const press = new MouseEvent('mousedown', { cancelable: true, bubbles: true })
    toggle.dispatchEvent(press)
    toggle.click()
    await fixture.whenStable()

    expect(press.defaultPrevented).toBe(true)
    expect(field.type).toBe('text')
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar la frase')
    expect(document.activeElement).toBe(field)
  })

  it('test_passphrase_toggle_never_submits_the_form', async () => {
    const { host } = await render(passphrase)

    expect(host.querySelector('button')!.type).toBe('button')
  })

  it('test_plain_text_field_has_no_reveal_button', async () => {
    const { host, field } = await render()

    expect(field.type).toBe('text')
    expect(host.querySelector('button')).toBeNull()
  })

  it('test_field_error_is_announced_and_described_with_an_icon', async () => {
    const { fixture, host, field } = await render({ hint: 'Con acentos' })
    const live = host.querySelector('[aria-live="polite"]')!
    expect(field.hasAttribute('aria-invalid')).toBe(false)
    expect(live.textContent?.trim()).toBe('')

    fixture.componentRef.setInput('error', 'Esa no es la frase.')
    await fixture.whenStable()

    const described = field
      .getAttribute('aria-describedby')!
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent?.trim())
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(live.textContent).toContain('Esa no es la frase.')
    expect(live.querySelector('rt-icon')).not.toBeNull()
    expect(described).toEqual(['Con acentos', 'Esa no es la frase.'])
  })
})
