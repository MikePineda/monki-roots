import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { installFakeDialog } from '../../../../testing/fake-dialog'
import { RtModalCoverDirective } from './modal-cover.directive'

@Component({
  imports: [RtModalCoverDirective],
  template: `
    <button type="button" id="opener" (click)="open.set(true)">Más opciones</button>
    <dialog
      rtModalCover
      aria-labelledby="title"
      [shown]="open()"
      [held]="held()"
      (dismissed)="dismissed()"
    >
      <div id="inside">
        <h2 id="title" tabindex="-1">Más opciones</h2>
        <button type="button" id="first">Cerrar</button>
        <a href="#one" id="link">Uno</a>
        <button type="button" id="off" disabled>Dos</button>
        <input id="last" />
      </div>
    </dialog>
  `,
})
class Host {
  readonly open = signal(false)
  readonly held = signal(false)
  readonly asked = signal(0)

  dismissed(): void {
    this.asked.update((count) => count + 1)
    this.open.set(false)
  }
}

describe('RtModalCoverDirective', () => {
  async function render() {
    installFakeDialog()
    const fixture = TestBed.createComponent(Host)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    const dialog = host.querySelector('dialog')!
    const opener = host.querySelector<HTMLElement>('#opener')!
    const settle = () => fixture.whenStable()
    return {
      ...{ fixture, host, dialog, opener, settle },
      openIt: async () => {
        opener.focus()
        opener.click()
        await settle()
      },
      press: async (key: string, shiftKey = false) => {
        const event = new KeyboardEvent('keydown', {
          ...{ key, shiftKey, bubbles: true, cancelable: true },
        })
        document.activeElement!.dispatchEvent(event)
        await settle()
        return event
      },
    }
  }

  afterEach(() => {
    document.body.replaceChildren()
    vi.restoreAllMocks()
  })

  it('test_what_covers_the_page_is_a_modal_so_the_page_behind_is_inert', async () => {
    const { dialog, openIt } = await render()
    // `show`, or the `open` attribute, would leave the page behind within reach of the
    // keyboard and of a screen reader. Only `showModal` takes it away.
    const modal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    expect(dialog.open).toBe(false)

    await openIt()

    expect(dialog.open).toBe(true)
    expect(modal).toHaveBeenCalledTimes(1)
    expect(modal.mock.contexts[0]).toBe(dialog)
  })

  it('test_the_focus_moves_in_to_the_title', async () => {
    const { host, openIt } = await render()

    await openIt()

    expect(document.activeElement).toBe(host.querySelector('#title'))
  })

  it('test_the_focus_is_trapped_among_what_can_be_pressed', async () => {
    const { openIt, press } = await render()
    await openIt()

    // From the title, forwards to the first and round from the last; what is off is passed by.
    const seen: string[] = []
    for (let step = 0; step < 4; step++) {
      expect((await press('Tab')).defaultPrevented).toBe(true)
      seen.push(document.activeElement!.id)
    }
    expect(seen).toEqual(['first', 'link', 'last', 'first'])

    await press('Tab', true)
    expect(document.activeElement?.id).toBe('last')
  })

  it('test_backwards_from_the_title_goes_to_the_last', async () => {
    const { openIt, press } = await render()
    await openIt()

    await press('Tab', true)

    expect(document.activeElement?.id).toBe('last')
  })

  it('test_the_key_that_safari_keeps_for_buttons_is_trapped_as_well', async () => {
    const { host, openIt, settle } = await render()
    await openIt()
    host.querySelector<HTMLElement>('#last')!.focus()
    // Option and Tab: alone, the browser would take it past the end of the dialog.
    const keys = { key: 'Tab', altKey: true, bubbles: true, cancelable: true }

    const forwards = new KeyboardEvent('keydown', keys)
    document.activeElement!.dispatchEvent(forwards)
    await settle()
    expect(forwards.defaultPrevented).toBe(true)
    expect(document.activeElement?.id).toBe('first')

    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { ...keys, shiftKey: true }))
    await settle()
    expect(document.activeElement?.id).toBe('last')
  })

  it('test_the_keys_that_change_the_tab_of_the_browser_are_left_alone', async () => {
    const { openIt } = await render()
    await openIt()

    const event = new KeyboardEvent('keydown', {
      ...{ key: 'Tab', ctrlKey: true, bubbles: true, cancelable: true },
    })
    document.activeElement!.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
  })

  it('test_the_trap_passes_by_what_is_not_shown', async () => {
    const { host, openIt, press } = await render()
    await openIt()
    // As a browser answers for something inside `hidden`.
    host.querySelector<HTMLElement>('#link')!.checkVisibility = () => false
    host.querySelector<HTMLElement>('#first')!.focus()

    await press('Tab')

    expect(document.activeElement?.id).toBe('last')
  })

  it('test_escape_asks_to_close_and_the_focus_returns_to_what_opened_it', async () => {
    const { fixture, dialog, opener, openIt, press } = await render()
    await openIt()

    await press('Escape')

    expect(fixture.componentInstance.asked()).toBe(1)
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('test_the_focus_returns_also_where_the_browser_does_not_give_it_back', async () => {
    const { dialog, opener, openIt, press } = await render()
    // A browser that closes and leaves the focus on what is gone.
    HTMLDialogElement.prototype.close = function () {
      this.open = false
      ;(document.activeElement as HTMLElement | null)?.blur()
    }
    await openIt()

    await press('Escape')

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('test_the_focus_returns_to_a_button_that_was_pressed_and_did_not_take_it', async () => {
    const { host, dialog, opener, settle, press } = await render()
    // Safari: a press on a button leaves the focus where it was, on nothing.
    opener.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    opener.click()
    await settle()
    expect(document.activeElement).toBe(host.querySelector('#title'))

    await press('Escape')

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('test_the_focus_returns_to_the_pressed_button_also_when_the_page_around_it_took_it', async () => {
    const { host, dialog, opener, settle, press } = await render()
    // Safari in the frame of the app: `main` takes the focus that the button does not.
    host.tabIndex = -1
    opener.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    host.focus()
    opener.click()
    await settle()

    await press('Escape')

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('test_whoever_had_the_focus_gets_it_back_whatever_was_pressed_before', async () => {
    const { host, opener, openIt, press } = await render()
    const other = document.createElement('button')
    host.append(other)
    other.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await openIt()

    await press('Escape')

    expect(document.activeElement).toBe(opener)
  })

  it('test_a_press_on_the_veil_asks_to_close_and_one_inside_does_not', async () => {
    const { fixture, host, dialog, openIt, settle } = await render()
    await openIt()

    host.querySelector<HTMLElement>('#title')!.click()
    await settle()
    expect(dialog.open).toBe(true)

    // The dialog has no padding of its own: what hits it directly is the veil.
    dialog.click()
    await settle()
    expect(dialog.open).toBe(false)
    expect(fixture.componentInstance.asked()).toBe(1)
  })

  it('test_a_press_that_began_inside_and_ended_on_the_veil_closes_nothing', async () => {
    const { host, dialog, openIt, settle } = await render()
    await openIt()

    // Selecting a text and letting go outside: the click lands on what both have in common.
    host
      .querySelector<HTMLElement>('#inside')!
      .dispatchEvent(new Event('pointerdown', { bubbles: true }))
    dialog.click()
    await settle()
    expect(dialog.open).toBe(true)

    dialog.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    dialog.click()
    await settle()
    expect(dialog.open).toBe(false)
  })

  it('test_a_browser_that_closes_it_by_itself_is_heard', async () => {
    const { fixture, dialog, openIt, settle } = await render()
    await openIt()

    dialog.open = false
    dialog.dispatchEvent(new Event('close'))
    await settle()

    expect(fixture.componentInstance.open()).toBe(false)
  })

  it('test_while_it_is_held_nothing_closes_it_and_a_browser_that_does_finds_it_open_again', async () => {
    const { fixture, dialog, opener, openIt, press, settle } = await render()
    await openIt()
    fixture.componentInstance.held.set(true)
    await settle()

    // Taken before the browser makes a closing of it.
    expect((await press('Escape')).defaultPrevented).toBe(true)
    dialog.click()
    // The back gesture twice in a row: some browsers close it without asking.
    dialog.open = false
    dialog.dispatchEvent(new Event('close'))
    await settle()
    expect([dialog.open, fixture.componentInstance.asked()]).toEqual([true, 0])

    fixture.componentInstance.held.set(false)
    await settle()
    await press('Escape')
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('test_a_late_close_does_not_shut_what_was_opened_again', async () => {
    const { fixture, dialog, openIt, settle } = await render()
    await openIt()
    fixture.componentInstance.open.set(false)
    await settle()
    await openIt()

    // The event of the first closing, which a browser sends a task later.
    dialog.dispatchEvent(new Event('close'))
    await settle()

    expect(dialog.open).toBe(true)
    expect(fixture.componentInstance.open()).toBe(true)
  })
})
