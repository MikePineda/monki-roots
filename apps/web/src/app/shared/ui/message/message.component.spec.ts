import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { spokenText } from '../../../../testing/spoken-text'
import { RtMessageRowComponent } from './message-row.component'
import { RtMessageComponent } from './message.component'

const TYPED = '<b>hola</b> https://example.com\nשלום 👵🏽 ' + 'x'.repeat(400)

@Component({
  imports: [RtMessageComponent, RtMessageRowComponent],
  template: `
    <rt-message
      label="Aviso sobre"
      heading="Zorbel Glimworth"
      [link]="link()"
      [face]="{ initials: 'ZG' }"
      [state]="{ text: 'Nuevo', tone: 'new' }"
      words="Otro parentesco. Lo dijo así:"
      [typed]="typed"
      [lines]="['Lo mandó:', { typed: 'Brixa' }, 'Hoy, 11:05']"
    >
      <p rtMessageMore>Dice ser hija de Zorbel</p>
      <button type="button">Borrar</button>
    </rt-message>
    <button
      rt-message-row
      type="button"
      heading="Zorbel Glimworth"
      when="Hoy, 11:05"
      [words]="typed"
      isTyped
      [selected]="true"
    ></button>
  `,
})
class Probe {
  readonly typed = TYPED
  readonly link = signal<string | null>('/t/glim/persona/dad')
}

describe('RtMessageComponent', () => {
  async function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] })
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return {
      ...{ fixture, message: host.querySelector('rt-message')! },
      row: host.querySelector('[rt-message-row]')!,
    }
  }

  it('test_what_somebody_typed_is_text_and_never_a_mark_or_a_link', async () => {
    const { message, row } = await render()
    const words = message.querySelector('[data-part="typed"]')!

    expect(words.textContent?.trim()).toBe(TYPED)
    expect(message.querySelector('b')).toBeNull()
    expect([...message.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/t/glim/persona/dad',
    ])
    expect(row.querySelector('a, b')).toBeNull()
  })

  it('test_typed_words_keep_their_lines_and_their_direction_and_break_when_they_must', async () => {
    const words = (await render()).message.querySelector('[data-part="typed"]')!

    expect(words.getAttribute('dir')).toBe('auto')
    expect(words.classList).toContain('whitespace-pre-line')
    expect(words.classList).toContain('wrap-break-word')
  })

  it('test_what_somebody_typed_is_a_quotation_apart_from_the_words_of_the_app', async () => {
    const { message, row } = await render()
    const quotes = [...message.querySelectorAll('blockquote')]

    expect(quotes.map((one) => one.textContent?.trim())).toEqual([TYPED, 'Brixa'])
    for (const quote of quotes) expect(quote.classList).toContain('border-l-2')
    expect(message.querySelector('[data-part="words"]')!.textContent?.trim()).toBe(
      'Otro parentesco. Lo dijo así:'
    )
    expect(row.querySelector('.border-l-2')?.textContent?.trim()).toBe(TYPED)
  })

  it('test_a_message_is_a_group_named_by_whom_it_is_about', async () => {
    const { message } = await render()
    const named = message.getAttribute('aria-labelledby')!.split(' ')
    const name = named.map((id) => spokenText(message.querySelector(`#${id}`))).join(' ')

    expect(message.getAttribute('role')).toBe('group')
    // With the label over it: what tells a name that somebody typed from the words of the app.
    expect(name).toBe('Aviso sobre Zorbel Glimworth')
  })

  it('test_without_an_address_its_heading_is_no_link', async () => {
    const { fixture, message } = await render()
    fixture.componentInstance.link.set(null)
    await fixture.whenStable()

    expect(message.querySelector('a')).toBeNull()
  })

  it('test_what_can_be_done_with_it_comes_last', async () => {
    const { message } = await render()

    expect(spokenText(message)).toMatch(
      /Dice ser hija de Zorbel Lo mandó: Brixa Hoy, 11:05 Borrar$/
    )
  })

  it('test_the_chosen_row_says_that_it_is_the_one_on_screen', async () => {
    const { row } = await render()

    expect(row.getAttribute('aria-current')).toBe('true')
    expect(row.classList).toContain('bg-accent-soft')
  })
})
