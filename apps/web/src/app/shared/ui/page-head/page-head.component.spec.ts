import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtPageHeadComponent } from './page-head.component'

@Component({
  imports: [RtPageHeadComponent],
  template: `
    <rt-page-head heading="Mi gente" [lead]="lead()">
      @if (reached()) {
        <a rtPageHeadBack href="#back" id="back">Volver a Mi gente</a>
      }
      @if (reached()) {
        <button rtPageHeadAction type="button" id="action">Compartir</button>
      } @else {
        <button rtPageHeadOptions type="button" id="options">Más opciones</button>
      }
      <div rtPageHeadModes id="modes"></div>
    </rt-page-head>
  `,
})
class Host {
  readonly lead = signal<string | undefined>('Tú estás en el centro.')
  readonly reached = signal(false)
}

describe('RtPageHeadComponent', () => {
  async function render(reached = false) {
    const fixture = TestBed.createComponent(Host)
    fixture.componentInstance.reached.set(reached)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { fixture, host, head: host.querySelector('rt-page-head')! }
  }
  /** Ids of what the head holds, as the eye and the keyboard meet them. */
  const order = (head: Element) =>
    [...head.querySelectorAll('h1, [id], [data-testid="pageHead.lead"]')].map(
      (element) => element.id || element.tagName.toLowerCase()
    )

  it('test_the_title_is_the_one_first_heading_of_the_page_in_display_type', async () => {
    const { head } = await render()
    const titles = head.querySelectorAll('h1')

    expect(titles).toHaveLength(1)
    expect(titles[0].textContent).toBe('Mi gente')
    expect(titles[0].classList).toContain('type-display')
  })

  it('test_with_very_large_text_on_a_phone_the_title_is_smaller_so_that_a_long_word_stays_whole', async () => {
    const { head } = await render()
    const title = head.querySelector('h1')!

    expect(head.classList).toContain('max-desktop:@container')
    expect(title.classList).toContain('max-desktop:@max-words:[--type-display:var(--type-title)]')
  })

  it('test_a_head_shown_inside_another_page_keeps_its_title_out_of_the_first_level', async () => {
    @Component({
      imports: [RtPageHeadComponent],
      template: `<rt-page-head heading="Mi gente" [level]="5" />`,
    })
    class Shown {}
    const fixture = TestBed.createComponent(Shown)
    await fixture.whenStable()
    const head = fixture.nativeElement as HTMLElement
    const title = head.querySelector('[role="heading"]')!

    expect(head.querySelector('h1')).toBeNull()
    expect([title.textContent, title.getAttribute('aria-level')]).toEqual(['Mi gente', '5'])
    expect(title.classList).toContain('type-display')
  })

  it('test_a_head_reads_title_options_lead_and_modes_in_that_order', async () => {
    const { head } = await render()

    expect(order(head)).toEqual(['h1', 'options', 'p', 'modes'])
    expect(head.querySelector('h1')!.parentElement).toBe(
      head.querySelector('#options')!.parentElement
    )
  })

  it('test_a_page_reached_from_another_has_its_way_back_over_the_title_and_one_action', async () => {
    const { head } = await render(true)

    expect(order(head)).toEqual(['back', 'action', 'h1', 'p', 'modes'])
    expect(head.querySelector('#back')!.parentElement).toBe(
      head.querySelector('#action')!.parentElement
    )
  })

  it('test_the_row_of_the_way_back_takes_no_room_when_there_is_none', async () => {
    const { head } = await render()
    const row = head.firstElementChild!

    // Nothing but the marks Angular leaves: that is empty for a browser too.
    expect([row.children.length, row.textContent]).toEqual([0, ''])
    expect(row.classList).toContain('empty:hidden')
  })

  it('test_without_a_lead_there_is_no_empty_line', async () => {
    const { fixture, head } = await render()
    fixture.componentInstance.lead.set(undefined)
    await fixture.whenStable()

    expect(head.querySelector('p')).toBeNull()
  })
})
