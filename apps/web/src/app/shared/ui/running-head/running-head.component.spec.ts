import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtButtonComponent } from '../button/button.component'
import { RtRunningHeadComponent } from './running-head.component'

/** Rows of 100 px under a heading of 100 px, seen from `scrolled`. */
let scrolled = 0
const at = (top: number) => ({ box: () => new DOMRect(0, top - scrolled, 300, 100) })

@Component({
  imports: [RtButtonComponent, RtRunningHeadComponent],
  template: `
    <rt-running-head
      [text]="'Fila ' + position()"
      [after]="heading"
      [passes]="rows"
      [(position)]="position"
    >
      <button rt-button type="button">Volver</button>
    </rt-running-head>
  `,
})
class Host {
  readonly heading = at(0)
  readonly rows = Array.from({ length: 9 }, (_, row) => at(100 + row * 100))
  readonly position = signal(0)
}

describe('RtRunningHeadComponent', () => {
  /** What the component wants to hear when the page changes its height. */
  let resized: () => void
  beforeEach(() => {
    resized = () => undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly callback: () => void) {}
        observe(element: Element) {
          if (element === document.body) resized = this.callback
        }
        disconnect = () => undefined
      }
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  async function render(from = 0) {
    scrolled = from
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const scrollTo = async (top: number) => {
      scrolled = top
      window.dispatchEvent(new Event('scroll'))
      await fixture.whenStable()
      return host.querySelector('p')?.textContent?.trim()
    }
    return { fixture, host, scrollTo }
  }

  it('test_the_running_head_comes_when_the_heading_is_gone_and_leaves_with_it', async () => {
    const { host, scrollTo } = await render()
    expect(host.querySelector('p, button')).toBeNull()

    expect(await scrollTo(100)).toBeUndefined()
    expect(await scrollTo(101)).toBe('Fila 1')
    expect(host.querySelector('button')?.textContent).toBe('Volver')
    expect(await scrollTo(0)).toBeUndefined()
    expect(host.querySelector('p, button')).toBeNull()
  })

  it('test_under_the_top_line_of_the_app_the_running_head_comes_when_the_heading_is_under_it', async () => {
    // The frame of the app says how tall its top line is now.
    document.documentElement.style.setProperty('--frame-top', '68px')
    try {
      const { scrollTo } = await render()

      // The heading ends at 100 px: 32 px down, its foot is at the foot of the top line.
      expect(await scrollTo(32)).toBeUndefined()
      // One more and it is under it, though the first row is still whole in the window.
      expect(await scrollTo(33)).toBe('Fila 0')
    } finally {
      document.documentElement.style.removeProperty('--frame-top')
    }
  })

  it('test_the_running_head_names_the_first_row_it_does_not_cover', async () => {
    const { host, scrollTo } = await render()
    await scrollTo(300)
    vi.spyOn(host.querySelector('rt-running-head > div')!, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 300, 60)
    )

    // From 60 px down: the row that starts at 0 is under it, the next one is not.
    expect(await scrollTo(300)).toBe('Fila 3')
    expect(await scrollTo(340)).toBe('Fila 3')
    expect(await scrollTo(341)).toBe('Fila 4')
    expect(await scrollTo(5000)).toBe('Fila 8')
  })

  it('test_the_running_head_is_there_from_the_start_on_a_page_already_scrolled', async () => {
    const { host } = await render(300)

    expect(host.querySelector('p')?.textContent).toBe('Fila 2')
  })

  it('test_the_running_head_follows_a_window_that_changes_its_size', async () => {
    const { fixture, host } = await render()
    scrolled = 300
    window.dispatchEvent(new Event('resize'))
    await fixture.whenStable()

    expect(host.querySelector('p')?.textContent).toBe('Fila 2')
  })

  it('test_the_running_head_follows_a_page_that_grows_without_a_scroll', async () => {
    const { fixture, host } = await render()
    scrolled = 300
    resized()
    await fixture.whenStable()

    expect(host.querySelector('p')?.textContent).toBe('Fila 2')
  })

  it('test_the_page_knows_the_measured_height_only_while_the_head_is_there', async () => {
    const { fixture, host, scrollTo } = await render()
    const height = () => document.documentElement.style.getPropertyValue('--running-head')
    await scrollTo(300)
    vi.spyOn(host.querySelector('rt-running-head > div')!, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 300, 105)
    )
    await scrollTo(301)
    expect(height()).toBe('105px')
    await scrollTo(0)
    expect(height()).toBe('')

    await scrollTo(300)
    vi.spyOn(host.querySelector('rt-running-head > div')!, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 300, 97)
    )
    await scrollTo(301)
    expect(height()).toBe('97px')
    fixture.destroy()
    expect(height()).toBe('')
  })

  it('test_on_a_desktop_its_column_gives_it_its_edges_and_on_a_phone_the_window', async () => {
    const { host, scrollTo } = await render()
    await scrollTo(300)
    const head = host.querySelector('rt-running-head')!
    const bar = head.querySelector('div')!

    // A box without height in the column, that stays under the top line.
    expect([...head.classList]).toEqual(
      expect.arrayContaining(['contents', 'desktop:sticky', 'desktop:block', 'desktop:h-0'])
    )
    expect([...bar.classList]).toEqual(
      expect.arrayContaining(['fixed', 'right-0', 'max-w-(--column-max)', 'px-4'])
    )
    // Nothing of the window is left there to place it.
    expect([...bar.classList]).toEqual(
      expect.arrayContaining(['desktop:static', 'desktop:max-w-none', 'desktop:mx-0'])
    )
  })

  it('test_in_a_card_it_reaches_the_edges_of_the_card_and_not_only_of_its_rows', async () => {
    @Component({
      imports: [RtRunningHeadComponent],
      template: `<rt-running-head inCard text="Fila 3" [after]="heading" />`,
    })
    class InCard {
      readonly heading = at(0)
    }
    scrolled = 300
    const fixture = TestBed.createComponent(InCard)
    await fixture.whenStable()
    const bar = (fixture.nativeElement as HTMLElement).querySelector('rt-running-head > div')!

    expect([...bar.classList]).toEqual(expect.arrayContaining(['desktop:-mx-4', 'px-4']))
    expect([...bar.classList]).not.toContain('desktop:px-0')
  })

  it('test_the_running_head_announces_nothing_while_it_changes', async () => {
    const { host, scrollTo } = await render()
    await scrollTo(400)

    expect(host.querySelector('[aria-live], [role]')).toBeNull()
    expect(host.closest('[aria-live]')).toBeNull()
  })

  it('test_the_running_head_stops_listening_when_its_page_is_left', async () => {
    const { fixture } = await render()
    const box = vi.spyOn(fixture.componentInstance.heading, 'box')
    fixture.destroy()
    window.dispatchEvent(new Event('scroll'))

    expect(box).not.toHaveBeenCalled()
  })
})
