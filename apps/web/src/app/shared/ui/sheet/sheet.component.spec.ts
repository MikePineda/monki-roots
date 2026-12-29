import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { installFakeDialog } from '../../../../testing/fake-dialog'
import { RtSheetComponent } from './sheet.component'

@Component({
  imports: [RtSheetComponent],
  template: `
    <button type="button" id="opener" (click)="open.set(true)">Más</button>
    <rt-sheet
      heading="Más"
      closeLabel="Cerrar"
      [lead]="lead()"
      [backLabel]="backLabel()"
      [(open)]="open"
      (back)="wentBack.set(true)"
    >
      <a href="#one" id="one">Uno</a>
      <button type="button" id="last">Dos</button>
    </rt-sheet>
  `,
})
class Host {
  readonly open = signal(false)
  readonly lead = signal<string | undefined>(undefined)
  readonly backLabel = signal<string | undefined>(undefined)
  readonly wentBack = signal(false)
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

  it('test_the_focus_goes_to_the_title_which_has_no_ring_of_a_control', async () => {
    const { dialog, openIt } = await render()
    await openIt()

    const title = dialog.querySelector('h2')!
    expect(document.activeElement).toBe(title)
    // It can take the focus and Tab never stops at it.
    expect(title.getAttribute('tabindex')).toBe('-1')
    expect(title.className).toContain('outline-none')
  })

  it('test_the_sheet_traps_focus_and_closes_on_escape', async () => {
    const { fixture, dialog, press, opener, openIt } = await render()
    await openIt()
    const close = dialog.querySelector('button')!

    // From the title to the way out, which is the first thing to press.
    expect((await press('Tab')).defaultPrevented).toBe(true)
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

  it('test_the_close_button_says_its_word_closes_the_sheet_and_it_opens_again', async () => {
    const { fixture, dialog, openIt } = await render()
    await openIt()
    const close = dialog.querySelector('button')!
    expect(close.textContent?.trim()).toBe('Cerrar')
    close.click()
    await fixture.whenStable()
    expect(dialog.open).toBe(false)

    await openIt()
    expect(dialog.open).toBe(true)
  })

  it('test_a_line_under_the_title_is_there_only_when_it_is_given', async () => {
    const { fixture, dialog, openIt } = await render()
    await openIt()
    const head = () => dialog.querySelector('h2')!.parentElement!
    expect(head().querySelector('p')).toBeNull()

    fixture.componentInstance.lead.set('Solo cambia en este teléfono.')
    await fixture.whenStable()

    expect(head().querySelector('p')?.textContent).toBe('Solo cambia en este teléfono.')
  })

  it('test_inside_a_flow_the_button_goes_back_a_step_and_escape_still_closes', async () => {
    const { fixture, dialog, press, openIt } = await render()
    fixture.componentInstance.backLabel.set('Atrás')
    await openIt()
    const back = dialog.querySelector('button')!
    expect(back.textContent?.trim()).toBe('Atrás')
    expect(dialog.querySelectorAll('button[rt-button]')).toHaveLength(1)

    back.click()
    await fixture.whenStable()
    // Where a step back leads is the flow's to say: the sheet stays.
    expect(fixture.componentInstance.wentBack()).toBe(true)
    expect(dialog.open).toBe(true)

    await press('Escape')
    expect(dialog.open).toBe(false)
  })

  it('test_a_sheet_is_the_paper_of_the_page_over_the_veil_with_an_edge_and_a_round_top', async () => {
    const { dialog } = await render()
    const look = dialog.className.split(/\s+/)

    // The veil, and what tells the sheet from the veiled page by night.
    expect(look).toEqual(
      expect.arrayContaining(['bg-surface-0', 'backdrop:bg-scrim', 'border', 'border-b-0'])
    )
    expect(look).toEqual(expect.arrayContaining(['border-hairline-strong', 'rounded-t-lg']))
    // From the foot, over the navigation, and never the whole screen.
    expect(look).toEqual(expect.arrayContaining(['bottom-0', 'overflow-y-auto']))
    expect(look.some((one) => one.startsWith('max-h-[calc(100dvh-'))).toBe(true)
    // A sheet at every width: only `rt-dialog` changes on a desktop.
    expect(look.filter((one) => one.startsWith('desktop:'))).toEqual([])
  })

  it('test_what_moves_takes_its_time_from_the_token_that_reduced_motion_empties', async () => {
    const { dialog } = await render()
    const look = dialog.className.split(/\s+/)

    expect(look).toContain('duration-(--motion-base)')
    expect(look).toContain('backdrop:duration-(--motion-base)')
    expect(look.filter((one) => /duration-(?!\(--motion-base\))/.test(one))).toEqual([])
  })
})
