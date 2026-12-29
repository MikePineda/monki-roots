import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtMoreOptionsComponent } from './more-options.component'

@Component({
  imports: [RtMoreOptionsComponent],
  template: `
    <rt-more-options label="Más opciones" [(open)]="open">
      <button type="button" id="share">Compartir</button>
    </rt-more-options>
  `,
})
class Host {
  readonly open = signal(false)
}

describe('RtMoreOptionsComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    const pill = host.querySelector<HTMLElement>('[data-testid="moreOptions.open"]')!
    const press = async (element: HTMLElement) => {
      element.click()
      await fixture.whenStable()
    }
    return { fixture, host, pill, press, page: fixture.componentInstance }
  }

  afterEach(() => document.body.replaceChildren())

  it('test_more_options_is_one_pill_with_words_that_says_it_is_closed', async () => {
    const { host, pill } = await render()

    expect(pill.textContent?.trim()).toBe('Más opciones')
    expect(pill.classList).toContain('min-h-(--target)')
    expect(pill.classList).toContain('rounded-full')
    expect(pill.getAttribute('aria-expanded')).toBe('false')
    expect(host.querySelector('#share')).toBeNull()
  })

  it('test_pressing_the_pill_opens_what_it_holds_under_a_name_and_pressing_again_closes_it', async () => {
    const { host, pill, press, page } = await render()

    await press(pill)

    const panel = host.querySelector('[role="group"]')!
    expect(panel.getAttribute('aria-label')).toBe('Más opciones')
    expect(panel.querySelector('#share')).not.toBeNull()
    expect([pill.getAttribute('aria-expanded'), pill.getAttribute('aria-controls')]).toEqual([
      'true',
      panel.id,
    ])
    expect(document.activeElement).toBe(pill)

    await press(pill)

    expect([page.open(), host.querySelector('#share')]).toEqual([false, null])
  })

  it('test_escape_closes_it_and_the_pill_has_the_focus_again', async () => {
    const { fixture, host, pill, press } = await render()
    await press(pill)
    host.querySelector<HTMLElement>('#share')!.focus()

    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    )
    await fixture.whenStable()

    expect(host.querySelector('#share')).toBeNull()
    expect(document.activeElement).toBe(pill)
  })

  it('test_whatever_closes_it_from_inside_can_leave_the_focus_on_the_pill', async () => {
    const { fixture, host, pill, press } = await render()
    await press(pill)
    host.querySelector<HTMLElement>('#share')!.focus()
    const options = fixture.debugElement.children[0].componentInstance as RtMoreOptionsComponent

    options.focus()

    expect(document.activeElement).toBe(pill)
  })

  it('test_on_a_phone_what_it_opens_stands_in_the_row_of_the_pill_and_on_a_desktop_under_its_right_edge', async () => {
    const { host, pill, press } = await render()
    await press(pill)
    const panel = host.querySelector('[role="group"]')!

    // Neither box exists on a phone: the pill and what it opens are items of the head's row.
    expect(host.querySelector('rt-more-options')?.classList).toContain('max-desktop:contents')
    expect(host.querySelector('rt-popover')?.classList).toContain('max-desktop:contents')
    expect(panel.classList).toContain('max-desktop:w-full')
    expect(panel.classList).toContain('desktop:right-0')
    expect(panel.classList).toContain('desktop:w-100')
  })
})
