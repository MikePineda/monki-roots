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

  it('test_a_field_can_carry_the_button_that_sends_its_form', async () => {
    const { host, field } = await render({ submitLabel: 'Ir', numeric: true })
    const button = host.querySelector('button')!

    expect([button.type, button.textContent.trim()]).toEqual(['submit', 'Ir'])
    expect([field.inputMode, field.getAttribute('enterkeyhint')]).toEqual(['numeric', 'go'])
  })

  it('test_a_search_field_can_be_emptied_and_keeps_the_focus', async () => {
    const { fixture, host, field } = await render({ kind: 'search', clearLabel: 'Borrar' })
    expect(field.type).toBe('search')
    expect(host.querySelector('button')).toBeNull()

    fixture.componentRef.setInput('value', 'montef')
    await fixture.whenStable()
    const clear = host.querySelector('button')!
    expect(clear.getAttribute('aria-label')).toBe('Borrar')
    clear.click()
    await fixture.whenStable()

    expect(fixture.componentInstance.value()).toBe('')
    expect(document.activeElement).toBe(field)
  })

  it('test_enter_still_submits_a_form_and_closes_the_keyboard_of_a_search', async () => {
    const enter = () => new KeyboardEvent('keydown', { key: 'Enter', cancelable: true })
    const secret = await render(passphrase)
    const pressed = enter()
    secret.field.focus()
    secret.field.dispatchEvent(pressed)
    expect(pressed.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(secret.field)

    const search = await render({ kind: 'search' })
    search.field.focus()
    search.field.dispatchEvent(enter())
    expect(document.activeElement).not.toBe(search.field)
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

  it('test_the_passphrase_is_neither_corrected_nor_capitalised', async () => {
    const { field } = await render(passphrase)

    expect(field.autocomplete).toBe('current-password')
    expect(field.getAttribute('autocapitalize')).toBe('none')
    expect(field.getAttribute('autocorrect')).toBe('off')
    expect(field.getAttribute('spellcheck')).toBe('false')
  })

  it('test_an_error_that_is_not_about_the_value_does_not_call_it_invalid', async () => {
    const { host, field } = await render({
      error: 'Conéctate a internet.',
      errorLead: 'No hay conexión.',
      errorKind: 'other',
    })

    expect(field.hasAttribute('aria-invalid')).toBe(false)
    expect(host.querySelector('[aria-live] strong')?.textContent).toBe('No hay conexión.')
    expect(field.getAttribute('aria-describedby')).not.toBeNull()
  })

  it('test_a_disabled_field_disables_its_button_too', async () => {
    const { host, field } = await render({ ...passphrase, disabled: true })

    expect(field.disabled).toBe(true)
    expect(host.querySelector('button')!.disabled).toBe(true)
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

  it('test_a_field_is_a_pill_as_tall_as_a_button_on_the_paper_of_a_card', async () => {
    const box = (await render()).field.parentElement!.classList

    for (const name of [
      ...['rounded-full', 'min-h-(--control)', 'bg-surface-1'],
      ...['border', 'border-hairline-strong'],
    ]) {
      expect(box, name).toContain(name)
    }
  })

  it('test_the_label_stands_above_the_pill_in_bold_ink', async () => {
    const { host, field } = await render()
    const label = host.querySelector('label')!

    expect(label.classList).toContain('type-body-strong')
    expect(label.classList).toContain('text-ink-1')
    expect(label.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(field.classList).toContain('type-body')
  })

  it.each([
    [{ kind: 'search' }, 'search'],
    [passphrase, 'key-round'],
    [{ kind: 'text', icon: 'users' }, 'users'],
  ])('test_the_pill_begins_with_its_icon_in_the_accent: %o', async (inputs, name) => {
    const { field } = await render(inputs)
    const icon = field.parentElement!.firstElementChild!

    expect(icon.localName).toBe('rt-icon')
    expect(icon.classList).toContain('text-accent')
    expect(icon.querySelector('use')!.getAttribute('href')).toMatch(new RegExp(`#${name}$`))
    expect(icon.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('test_a_plain_field_begins_with_its_text', async () => {
    const { field } = await render()

    expect(field.parentElement!.firstElementChild).toBe(field)
  })

  it('test_a_field_in_use_shows_it_all_round_its_pill', async () => {
    const box = (await render()).field.parentElement!.classList

    // The utility is an edge of 2px in the accent while the input has the focus.
    expect(box).toContain('ring-field')
  })

  it('test_what_was_typed_wrong_has_a_heavier_edge_in_ink_never_in_the_accent', async () => {
    const box = (await render({ error: 'Esa no es la frase.' })).field.parentElement!.classList

    expect(box).toContain('border-2')
    expect(box).toContain('border-ink-1')
    expect([...box].some((name) => name.includes('accent'))).toBe(false)
  })

  it('test_a_field_that_is_off_has_a_dashed_edge_on_the_sunken_tone', async () => {
    const { field } = await render({ ...passphrase, disabled: true })
    const box = field.parentElement!.classList

    for (const name of ['border-dashed', 'border-hairline-strong', 'bg-surface-2']) {
      expect(box, name).toContain(name)
    }
    expect(field.parentElement!.firstElementChild!.classList).toContain('text-ink-3')
  })

  it('test_the_passphrase_button_can_say_a_word_after_its_icon_and_keeps_its_whole_name', async () => {
    const { fixture, host } = await render({
      ...passphrase,
      ...{ revealText: 'Mostrar', hideText: 'Ocultar' },
    })
    const toggle = host.querySelector('button')!
    expect(toggle.textContent.trim()).toBe('Mostrar')
    expect(toggle.getAttribute('aria-label')).toBe('Mostrar la frase')
    expect(toggle.querySelector('use')!.getAttribute('href')).toMatch(/#eye$/)

    toggle.click()
    await fixture.whenStable()

    expect(toggle.textContent.trim()).toBe('Ocultar')
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar la frase')
  })

  it('test_a_passphrase_can_be_pasted', async () => {
    const { field } = await render(passphrase)
    const paste = new Event('paste', { cancelable: true, bubbles: true })
    field.dispatchEvent(paste)

    expect(paste.defaultPrevented).toBe(false)
    expect(field.hasAttribute('onpaste')).toBe(false)
  })
})
