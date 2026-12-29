import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { asDesktop } from '../../../../testing/desktop-window'
import { RtSearchBoxComponent } from './search-box.component'

@Component({
  imports: [RtSearchBoxComponent],
  template: `
    <rt-search-box
      label="Buscar a alguien"
      shortLabel="Buscar"
      resultsLabel="Lo que encontramos"
      keyLabel="tecla"
      closeLabel="Esc para cerrar"
      keysLabel="↑ ↓ para moverte, Enter para abrir"
      [(text)]="text"
      [(open)]="open"
      (submitted)="sent.push($event)"
    >
      <a id="first" href="#first">Krellia</a>
      <button id="second" type="button">Ver a las 12</button>
    </rt-search-box>
    <button id="outside" type="button">Fuera</button>
  `,
})
class Host {
  readonly text = signal('')
  readonly open = signal(false)
  readonly sent: string[] = []
}

describe('RtSearchBoxComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    const input = host.querySelector('input')!
    const popover = () => host.querySelector('[role="group"]')
    const type = async (text: string) => {
      input.focus()
      input.value = text
      input.dispatchEvent(new Event('input'))
      await fixture.whenStable()
    }
    const key = async (name: string) => {
      const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
      document.activeElement!.dispatchEvent(event)
      await fixture.whenStable()
      return event
    }
    const focused = () =>
      document.activeElement === input ? 'the field' : document.activeElement?.id
    return { fixture, host, input, popover, type, key, focused, page: fixture.componentInstance }
  }

  afterEach(() => document.body.replaceChildren())

  it('test_the_field_has_its_name_and_says_which_key_goes_to_it', async () => {
    const { host, input, popover } = await render()

    const name = document.getElementById(input.getAttribute('aria-labelledby')!)!
    expect(name.textContent).toBe('Buscar a alguien')
    // A press anywhere in the pill goes to the field.
    expect(host.querySelector('label')!.control).toBe(input)
    expect(host.textContent).toContain('tecla')
    expect(popover()).toBeNull()
  })

  it('test_the_field_says_all_of_what_it_is_for_only_where_that_fits_whole', async () => {
    for (const [rail, words] of [
      ['narrow', 'Buscar'],
      ['wide', 'Buscar a alguien'],
    ] as const) {
      const undo = asDesktop({ rail })
      const { fixture, input } = await render()
      undo()

      expect(input.placeholder, rail).toBe(words)
      fixture.destroy()
    }
  })

  it('test_the_answers_open_under_the_field_as_somebody_types_and_go_with_the_text', async () => {
    const { type, popover, host, page } = await render()
    await type('krell')

    expect(page.text()).toBe('krell')
    expect(popover()!.getAttribute('aria-label')).toBe('Lo que encontramos')
    expect(host.textContent).toContain('Esc para cerrar')
    expect(host.textContent).toContain('↑ ↓ para moverte')
    expect(host.textContent).not.toContain('tecla')
    await type('  ')
    expect(popover()).toBeNull()
  })

  it('test_the_arrows_go_from_the_field_through_the_answers_and_back', async () => {
    const { type, key, focused } = await render()
    await type('krell')

    const moved = await key('ArrowDown')
    expect([focused(), moved.defaultPrevented]).toEqual(['first', true])
    await key('ArrowDown')
    expect(focused()).toBe('second')
    // Nothing comes after the last one.
    await key('ArrowDown')
    expect(focused()).toBe('second')
    await key('ArrowUp')
    await key('ArrowUp')
    expect(focused()).toBe('the field')
  })

  it('test_escape_closes_the_answers_keeps_the_text_and_leaves_the_focus_in_the_field', async () => {
    const { type, key, focused, popover, page } = await render()
    await type('krell')
    await key('ArrowDown')
    await key('Escape')

    expect(popover()).toBeNull()
    expect([focused(), page.text()]).toEqual(['the field', 'krell'])
    // The next arrow opens them again.
    await key('ArrowDown')
    expect(popover()).not.toBeNull()
  })

  it('test_enter_in_the_field_asks_for_all_the_answers', async () => {
    const { type, key, page } = await render()
    await type('krell')
    await key('Enter')

    expect(page.sent).toEqual(['krell'])
  })

  it('test_the_answers_go_when_the_focus_or_a_press_leaves_them', async () => {
    const { type, popover, host, fixture } = await render()
    await type('krell')
    host.querySelector<HTMLElement>('#outside')!.focus()
    await fixture.whenStable()
    expect(popover()).toBeNull()
  })
})
