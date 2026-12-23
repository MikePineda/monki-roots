import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { installFakeDialog } from '../../../../testing/fake-dialog'
import { RtSheetComponent } from './sheet.component'

@Component({
  imports: [RtSheetComponent],
  template: `
    <button type="button" id="opener" (click)="open.set(true)">Más</button>
    <rt-sheet heading="Más" closeLabel="Cerrar" [(open)]="open">
      <a href="#one" id="one">Uno</a>
      <button type="button" id="last">Dos</button>
    </rt-sheet>
  `,
})
class Host {
  readonly open = signal(false)
}

describe('RtSheetComponent', () => {
  async function render() {
    installFakeDialog()
    const fixture = TestBed.createComponent(Host)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    const dialog = host.querySelector('dialog')!
    const press = async (key: string, shiftKey = false) => {
      const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true })
      document.activeElement!.dispatchEvent(event)
      await fixture.whenStable()
      return event
    }
    const opener = host.querySelector<HTMLElement>('#opener')!
    const openIt = async () => {
      opener.focus()
      opener.click()
      await fixture.whenStable()
    }
    return { fixture, host, dialog, press, opener, openIt }
  }

  afterEach(() => document.body.replaceChildren())

  it('test_a_closed_sheet_holds_nothing', async () => {
    const { dialog, host } = await render()

    expect(dialog.open).toBe(false)
    expect(host.querySelector('#one')).toBeNull()
  })

  it('test_an_open_sheet_is_a_modal_named_by_its_heading', async () => {
    const shown = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    const { dialog, openIt } = await render()
    shown.mockRestore()
    installFakeDialog()
    await openIt()

    expect(dialog.open).toBe(true)
    const heading = document.getElementById(dialog.getAttribute('aria-labelledby')!)
    expect(heading?.textContent).toBe('Más')
  })

  it('test_the_sheet_traps_focus_and_closes_on_escape', async () => {
    const { fixture, dialog, press, opener, openIt } = await render()
    await openIt()
    const close = dialog.querySelector('button')!
    expect(document.activeElement).toBe(close)

    // Backwards from the first goes to the last, and forwards from the last to the first.
    expect((await press('Tab', true)).defaultPrevented).toBe(true)
    expect(document.activeElement?.id).toBe('last')
    expect((await press('Tab')).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(close)
    // In between too: Safari does not stop at buttons by itself.
    await press('Tab')
    expect(document.activeElement?.id).toBe('one')

    await press('Escape')

    expect(dialog.open).toBe(false)
    expect(fixture.componentInstance.open()).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('test_a_press_outside_closes_the_sheet_and_one_inside_does_not', async () => {
    const { fixture, dialog, openIt } = await render()
    await openIt()

    dialog.querySelector('h2')!.click()
    await fixture.whenStable()
    expect(dialog.open).toBe(true)

    dialog.click()
    await fixture.whenStable()
    expect(dialog.open).toBe(false)
  })

  it('test_the_close_button_closes_the_sheet_and_it_opens_again', async () => {
    const { fixture, dialog, openIt } = await render()
    await openIt()
    dialog.querySelector('button')!.click()
    await fixture.whenStable()
    expect(dialog.open).toBe(false)

    await openIt()
    expect(dialog.open).toBe(true)
  })
})
