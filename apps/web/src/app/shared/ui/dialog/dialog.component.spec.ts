import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { installFakeDialog } from '../../../../testing/fake-dialog'
import { RtDialogComponent } from './dialog.component'

@Component({
  imports: [RtDialogComponent],
  template: `
    <button type="button" id="opener" (click)="open.set(true)">Compartir</button>
    <rt-dialog
      heading="Compartir"
      lead="La tarjeta habla por ti."
      closeLabel="Cerrar"
      [closeKeyLabel]="withKey()"
      [backLabel]="backLabel()"
      [busy]="busy()"
      [(open)]="open"
      (back)="wentBack.set(true)"
    >
      <button type="button" id="inside">Guardar la imagen</button>
    </rt-dialog>
  `,
})
class Host {
  readonly open = signal(false)
  readonly withKey = signal<string | undefined>('Cerrar (Esc)')
  readonly backLabel = signal<string | undefined>(undefined)
  readonly busy = signal(false)
  readonly wentBack = signal(false)
}

describe('RtDialogComponent', () => {
  async function render() {
    installFakeDialog()
    const fixture = TestBed.createComponent(Host)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    const dialog = host.querySelector('dialog')!
    const opener = host.querySelector<HTMLElement>('#opener')!
    const openIt = async () => {
      opener.focus()
      opener.click()
      await fixture.whenStable()
    }
    return { fixture, host, dialog, opener, openIt }
  }

  afterEach(() => document.body.replaceChildren())

  it('test_a_closed_dialog_holds_nothing', async () => {
    const { dialog, host } = await render()

    expect(dialog.open).toBe(false)
    expect(host.querySelector('#inside')).toBeNull()
  })

  it('test_an_open_dialog_is_named_by_its_title_and_gives_it_the_focus', async () => {
    const { dialog, openIt } = await render()
    await openIt()

    const title = document.getElementById(dialog.getAttribute('aria-labelledby')!)
    expect(dialog.open).toBe(true)
    expect(title?.textContent).toBe('Compartir')
    expect(document.activeElement).toBe(title)
    expect(title?.parentElement?.querySelector('p')?.textContent).toBe('La tarjeta habla por ti.')
  })

  it('test_escape_the_veil_and_its_button_close_it_and_the_focus_returns', async () => {
    const { fixture, dialog, opener, openIt } = await render()
    const ways = [
      () => dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })),
      () => dialog.click(),
      () => dialog.querySelector('button')!.click(),
    ]

    for (const close of ways) {
      await openIt()
      expect(dialog.open).toBe(true)

      close()
      await fixture.whenStable()

      expect(dialog.open).toBe(false)
      expect(fixture.componentInstance.open()).toBe(false)
      expect(document.activeElement).toBe(opener)
    }
  })

  it('test_while_it_is_busy_no_way_out_closes_it', async () => {
    const { fixture, dialog, openIt } = await render()
    await openIt()
    fixture.componentInstance.busy.set(true)
    await fixture.whenStable()
    const way = dialog.querySelector('button')!
    expect(way.getAttribute('aria-disabled')).toBe('true')

    way.click()
    dialog.click()
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await fixture.whenStable()
    expect(dialog.open).toBe(true)

    fixture.componentInstance.busy.set(false)
    await fixture.whenStable()
    way.click()
    await fixture.whenStable()
    expect(dialog.open).toBe(false)
  })

  it('test_it_is_a_sheet_on_a_phone_and_a_dialog_in_the_middle_from_a_desktop_on', async () => {
    const { dialog } = await render()
    const look = dialog.className.split(/\s+/)

    // The same paper, edge and veil as a sheet, at the foot.
    expect(look).toEqual(
      expect.arrayContaining(['bg-surface-0', 'backdrop:bg-scrim', 'border-hairline-strong'])
    )
    expect(look).toEqual(expect.arrayContaining(['bottom-0', 'rounded-t-lg', 'border-b-0']))
    // From 1024px: in the middle, as wide as a dialog, round and with an edge all over.
    expect(look).toEqual(
      expect.arrayContaining([
        'desktop:inset-0',
        'desktop:m-auto',
        'desktop:w-(--dialog)',
        'desktop:rounded-lg',
      ])
    )
    expect(look).toContain('desktop:border-b')
  })

  it('test_inside_a_flow_the_button_goes_back_a_step_and_names_no_key', async () => {
    const { fixture, dialog, openIt } = await render()
    fixture.componentInstance.backLabel.set('Atrás')
    await openIt()
    const back = dialog.querySelector('button')!
    // Escape closes the whole dialog: it is not the key of this button.
    expect(back.textContent?.trim()).toBe('Atrás')

    back.click()
    await fixture.whenStable()

    expect(fixture.componentInstance.wentBack()).toBe(true)
    expect(dialog.open).toBe(true)
  })

  it('test_the_key_is_named_on_a_desktop_only', async () => {
    const { fixture, dialog, openIt } = await render()
    await openIt()
    const words = () =>
      [...dialog.querySelector('button')!.querySelectorAll('span')].map((one) => ({
        text: one.textContent?.trim(),
        shown: one.className,
      }))

    expect(words()).toEqual([
      { text: 'Cerrar', shown: 'desktop:hidden' },
      { text: 'Cerrar (Esc)', shown: 'max-desktop:hidden' },
    ])

    // Without a name for the key, the same word at every width.
    fixture.componentInstance.withKey.set(undefined)
    await fixture.whenStable()
    expect(words()).toEqual([])
    expect(dialog.querySelector('button')!.textContent?.trim()).toBe('Cerrar')
  })
})
