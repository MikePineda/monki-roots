import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { RtLegendMarkerComponent } from '../legend-marker/legend-marker.component'
import type { PortraitSource } from '../portrait/portrait.component'
import { RtEventNoteComponent } from './event-note.component'
import { RtThreadComponent } from './thread.component'
import { RtThreadGapComponent } from './thread-gap.component'
import { RtThreadRowComponent } from './thread-row.component'

@Component({
  selector: 'app-probe',
  imports: [RtEventNoteComponent, RtLegendMarkerComponent, RtThreadComponent, RtThreadRowComponent],
  template: `
    <ol rt-thread label="Hilo de ti a Orsavio">
      <li
        rt-thread-row
        number="Tú"
        name="Aldara"
        detail="Aquí empieza el hilo"
        [origin]="true"
        [branch]="1"
        [link]="link()"
        [portrait]="portrait()"
      ></li>
      <li
        rt-thread-row
        name="Orsavio"
        number="1"
        numberLabel="Generación 1"
        detail="c. 1452"
        note="Port Glimmer"
        [branch]="1"
        [legendary]="true"
      >
        <rt-legend-marker heading="Aquí empieza la leyenda" text="Antes de 1500." />
        <rt-event-note year="1521" text="Cae Tenochtitlan" />
      </li>
    </ol>
  `,
})
class Probe {
  readonly link = signal<string | undefined>(undefined)
  readonly portrait = signal<PortraitSource | undefined>(undefined)
}

describe('RtThreadComponent', () => {
  async function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] })
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { fixture, host, rows: [...host.querySelectorAll('li')] }
  }

  it('test_a_portrait_changes_neither_the_edge_of_the_text_nor_what_the_row_says', async () => {
    const { fixture, rows } = await render()
    const text = () => rows[0].querySelector('.type-name-row')!
    const before = { indent: text().parentElement!.className, said: rows[0].textContent }
    fixture.componentInstance.portrait.set({ src: '/faces/one.webp', width: 400, height: 500 })
    await fixture.whenStable()

    const image = rows[0].querySelector('img')!
    expect(image.getAttribute('alt')).toBe('')
    expect(image.closest('rt-portrait')!.className).toContain('--portrait-small')
    expect(text().parentElement!.className).toBe(before.indent)
    expect(rows[0].textContent).toBe(before.said)
    expect(rows[1].querySelector('img')).toBeNull()
  })

  it('test_a_thread_is_a_named_list_with_one_item_per_person', async () => {
    const { host, rows } = await render()
    const list = host.querySelector('ol')!

    expect(list.getAttribute('role')).toBe('list')
    expect(list.getAttribute('aria-label')).toBe('Hilo de ti a Orsavio')
    expect(rows).toHaveLength(2)
    expect(rows[1].textContent).toContain('Generación 1')
  })

  it('test_the_event_and_the_separator_come_before_the_person_in_that_order', async () => {
    const text = (await render()).rows[1].textContent ?? ''
    const order = ['1521', 'Aquí empieza la leyenda', 'Orsavio'].map((part) => text.indexOf(part))

    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(order).not.toContain(-1)
  })

  it('test_a_legendary_row_has_a_dashed_ring_and_an_italic_name', async () => {
    const { rows } = await render()
    const circle = (row: Element) => row.querySelector('div > div > [aria-hidden]')!.classList

    expect(circle(rows[0]).contains('bg-warm-soft')).toBe(true)
    expect(circle(rows[1]).contains('border-dashed')).toBe(true)
    expect([...circle(rows[1])].filter((name) => name.startsWith('bg-'))).toEqual([])
    expect(rows[1].querySelector('.type-name-legendary')?.textContent).toBe('Orsavio')
    expect(rows[0].querySelector('.type-name-row')?.textContent).toBe('Aldara')
  })

  it('test_the_number_of_a_generation_is_heard_in_words_and_seen_in_its_circle', async () => {
    const { rows } = await render()
    const circle = rows[1].querySelector('div > div > [aria-hidden]')!

    expect(circle.textContent).toBe('1')
    expect(rows[1].querySelector('.sr-only')!.textContent).toBe('Generación 1')
  })

  it('test_an_event_stands_between_two_persons_and_leads_nowhere', async () => {
    const event = (await render()).rows[1].querySelector('rt-event-note')!

    expect(event.textContent!.trim()).toBe('1521 · Cae Tenochtitlan')
    expect(event.querySelector('svg')!.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(event.querySelector('a, button, rt-icon')).toBeNull()
  })

  it('test_a_row_is_a_target_only_when_it_leads_somewhere', async () => {
    const { fixture, host } = await render()
    expect(host.querySelectorAll('a, button, [tabindex]')).toHaveLength(0)

    fixture.componentInstance.link.set('/t/glim/p/7')
    await fixture.whenStable()

    const link = host.querySelector('a')!
    expect(link.getAttribute('href')).toBe('/t/glim/p/7')
    expect(link.textContent).toContain('Aldara')
  })

  describe('a row taller than the screen', () => {
    /** The link of the first row, as tall as said, on a screen of 844 px with a head of 113. */
    async function tallRow(height: number, foot?: string) {
      const { fixture, rows } = await render()
      fixture.componentInstance.link.set('/t/glim/persona/1')
      await fixture.whenStable()
      const link = rows[0].querySelector('a')!
      vi.spyOn(link, 'getBoundingClientRect').mockReturnValue({ height } as DOMRect)
      vi.spyOn(window, 'getComputedStyle').mockReturnValue({
        scrollPaddingTop: '113px',
        ...(foot === undefined ? {} : { scrollPaddingBottom: foot }),
      } as CSSStyleDeclaration)
      vi.stubGlobal('innerHeight', 844)
      const shown = (link.scrollIntoView = vi.fn())
      const press = (key: string) =>
        link.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
      return { press, shown }
    }

    afterEach(() => {
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    })

    // A browser brings such a row into view by its foot: its name would stay under the head.
    it('test_a_row_taller_than_the_room_under_the_head_shows_its_top_to_the_keyboard', async () => {
      const { press, shown } = await tallRow(732)

      press('Tab')

      expect(shown).toHaveBeenCalledWith({ block: 'start' })
    })

    it('test_a_row_that_fits_is_left_where_the_browser_put_it', async () => {
      const { press, shown } = await tallRow(731)

      press('Tab')

      expect(shown).not.toHaveBeenCalled()
    })

    // The navigation at the foot of a phone takes its part of the window too.
    it('test_the_room_ends_where_the_navigation_at_the_foot_begins', async () => {
      const { press, shown } = await tallRow(656, '76px')

      press('Tab')

      expect(shown).toHaveBeenCalledWith({ block: 'start' })
    })

    it('test_a_row_that_fits_above_the_navigation_at_the_foot_is_left_alone', async () => {
      const { press, shown } = await tallRow(655, '76px')

      press('Tab')

      expect(shown).not.toHaveBeenCalled()
    })

    it('test_a_desktop_without_a_bar_at_its_foot_takes_nothing_from_the_room', async () => {
      const { press, shown } = await tallRow(731, 'auto')

      press('Tab')

      expect(shown).not.toHaveBeenCalled()
    })

    it('test_only_the_key_that_moves_the_focus_moves_the_page', async () => {
      const { press, shown } = await tallRow(900)

      press('Enter')
      press('ArrowDown')

      expect(shown).not.toHaveBeenCalled()
    })
  })
})

@Component({
  selector: 'app-folded-probe',
  imports: [RtThreadComponent, RtThreadGapComponent, RtThreadRowComponent],
  template: `
    <ol rt-thread label="De ti a Aldara" [compact]="compact()">
      <li rt-thread-row number="Tú" name="Tú" detail="" stretch="begins" [branch]="null"></li>
      <li
        rt-thread-gap
        label="Ver 6 generaciones más"
        [expanded]="open()"
        (press)="open.set(!open())"
      ></li>
    </ol>
  `,
})
class FoldedProbe {
  readonly open = signal(false)
  readonly compact = signal(false)
}

describe('RtThreadComponent, folded', () => {
  it.each([true, false])('test_a_thread_folds_its_middle_compact_%s', async (compact) => {
    const fixture = TestBed.createComponent(FoldedProbe)
    fixture.componentInstance.compact.set(compact)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const button = host.querySelector('button')!

    // The line with its nodes is of the compact one alone.
    expect(host.querySelector('rt-thread-line') !== null).toBe(compact)
    expect(button.getAttribute('aria-expanded')).toBe('false')
    button.click()
    await fixture.whenStable()
    expect(button.getAttribute('aria-expanded')).toBe('true')
  })
})
