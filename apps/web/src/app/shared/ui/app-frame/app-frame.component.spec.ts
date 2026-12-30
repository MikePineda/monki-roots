import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtNewsComponent } from '../news/news.component'
import { RtAppFrameComponent } from './app-frame.component'

/** The parts are given in another order than the eye meets them. */
@Component({
  imports: [RtAppFrameComponent],
  template: `
    <rt-app-frame [skipLabel]="skip()" [column]="column()">
      <nav rtFrameNav aria-label="Abajo"><a id="in-nav" href="/">Inicio</a></nav>
      <h1>Mi gente</h1>
      <a id="in-content" href="/">Krellia</a>
      <div rtFrameTopLine><a id="in-top-line" href="/">Buscar</a></div>
      <nav rtFrameRail aria-label="Al lado"><a id="in-rail" href="/">Inicio</a></nav>
    </rt-app-frame>
  `,
})
class Host {
  readonly skip = signal<string | undefined>('Saltar al contenido')
  readonly column = signal(false)
}

describe('RtAppFrameComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const region = (name: string) => host.querySelector<HTMLElement>(`[data-region="${name}"]`)!
    return { fixture, host, region }
  }

  it('test_the_regions_are_read_in_the_order_of_the_eye_whatever_order_they_are_given_in', async () => {
    const { host } = await render()

    // A desktop reads rail, top line, page; a phone top line, page, navigation.
    expect(
      [...host.querySelectorAll('[data-region]')].map((region) =>
        region.getAttribute('data-region')
      )
    ).toEqual(['rail', 'top-line', 'content', 'nav'])
  })

  it('test_a_notice_stands_over_the_page_and_takes_no_room_until_it_says_something', async () => {
    @Component({
      imports: [RtAppFrameComponent],
      template: `<rt-app-frame
        ><h1>Mi gente</h1>
        <p rtFrameNotice id="news"></p
      ></rt-app-frame>`,
    })
    class WithNotice {}
    const fixture = TestBed.createComponent(WithNotice)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const place = host.querySelector('#news')!.parentElement!

    expect(place.compareDocumentPosition(host.querySelector('h1')!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    )
    // Room under it only with a note in it: a stack would give an empty one a gap of its own.
    expect([...place.classList]).toEqual(['has-[rt-note]:pb-4'])
    expect(place.parentElement!.className).not.toMatch(/\bgap-/)
  })

  it('test_the_news_of_the_app_float_at_the_foot_between_the_page_and_the_navigation', async () => {
    @Component({
      imports: [RtAppFrameComponent, RtNewsComponent],
      template: `<rt-app-frame
        ><h1>Mi gente</h1>
        <nav rtFrameNav></nav>
        <rt-news rtFrameNews id="news" icon="refresh-cw" text="Hay algo nuevo" />
      </rt-app-frame>`,
    })
    class WithNews {}
    const fixture = TestBed.createComponent(WithNews)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const news = host.querySelector('#news')!
    const nav = host.querySelector('[data-region="nav"]')!

    expect(news.closest('main')).toBeNull()
    expect(news.compareDocumentPosition(nav)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    // One box keeps both at the foot, in the flow of the page: neither covers the other, and
    // the page ends above them. What is around the news lets a press through.
    const foot = nav.parentElement!
    expect(foot.contains(news)).toBe(true)
    expect([...foot.classList]).toEqual(
      expect.arrayContaining(['sticky', 'bottom-0', 'pointer-events-none'])
    )
    expect([...news.classList]).toContain('pointer-events-auto')
  })

  it('test_the_tab_key_goes_from_the_way_to_skip_through_the_regions_in_that_same_order', async () => {
    const { host } = await render()

    expect(
      [...host.querySelectorAll('a, button')].map((stop) => stop.id || stop.textContent.trim())
    ).toEqual(['Saltar al contenido', 'in-rail', 'in-top-line', 'in-content', 'in-nav'])
  })

  it('test_the_top_line_is_the_banner_and_the_page_is_the_one_main_landmark', async () => {
    const { host, region } = await render()

    expect(host.querySelectorAll('header')).toHaveLength(1)
    expect(host.querySelectorAll('main')).toHaveLength(1)
    expect(region('top-line').closest('header')).not.toBeNull()
    expect(host.querySelector('#in-top-line')?.closest('header')).not.toBeNull()
    expect(region('content').closest('main')).not.toBeNull()
    expect(host.querySelector('main h1')?.textContent).toBe('Mi gente')
    expect(host.querySelector('header')?.closest('main')).toBeNull()
  })

  it('test_the_navigation_brings_its_own_landmark_and_stands_outside_banner_and_page', async () => {
    const { host, region } = await render()

    for (const name of ['rail', 'nav']) {
      expect(region(name).closest('header, main'), name).toBeNull()
      expect(region(name).tagName, name).toBe('DIV')
      expect(region(name).hasAttribute('role'), name).toBe(false)
      expect(region(name).querySelectorAll('nav'), name).toHaveLength(1)
    }
    expect(host.querySelectorAll('nav')).toHaveLength(2)
  })

  it('test_the_rail_is_for_a_desktop_and_the_bottom_navigation_for_a_phone', async () => {
    const { region } = await render()

    // Hidden with `display`, so nobody reads or reaches the one that is not there.
    expect([...region('rail').classList]).toContain('max-desktop:hidden')
    expect([...region('nav').classList]).toContain('desktop:hidden')
    for (const name of ['top-line', 'content']) {
      expect(region(name).closest('[class*="hidden"]'), name).toBeNull()
    }
  })

  it('test_the_first_stop_of_the_keyboard_skips_to_the_page', async () => {
    const { host } = await render()
    const skip = host.querySelector('button')!
    expect(skip.type).toBe('button')
    expect(skip.textContent.trim()).toBe('Saltar al contenido')

    skip.click()

    expect(document.activeElement).toBe(host.querySelector('main'))
    // The page takes the focus from the script only: it is no stop of its own.
    expect(host.querySelector('main')?.getAttribute('tabindex')).toBe('-1')
  })

  it('test_without_words_for_it_there_is_no_button_to_skip', async () => {
    const { fixture, host } = await render()

    fixture.componentInstance.skip.set(undefined)
    await fixture.whenStable()

    expect(host.querySelector('button')).toBeNull()
  })

  it('test_a_frame_without_navigation_or_top_line_still_has_its_page', async () => {
    @Component({
      imports: [RtAppFrameComponent],
      template: `<rt-app-frame><p id="alone">Contenido</p></rt-app-frame>`,
    })
    class Bare {}
    const fixture = TestBed.createComponent(Bare)
    await fixture.whenStable()

    expect((fixture.nativeElement as HTMLElement).querySelector('main #alone')).not.toBeNull()
  })

  it('test_a_page_with_nothing_to_put_beside_itself_keeps_one_column_on_a_desktop_too', async () => {
    const { fixture, region } = await render()
    const wide = region('content').className
    expect(region('content').hasAttribute('data-column')).toBe(false)
    expect(wide).toContain('desktop:max-w-(--content-max)')

    fixture.componentInstance.column.set(true)
    await fixture.whenStable()

    // The column of a phone, centred in what the rail leaves; the top line keeps its width.
    expect(region('content').hasAttribute('data-column')).toBe(true)
    expect(region('content').className).toContain('max-w-(--column-max)')
    expect(region('content').className).not.toContain('--content-max')
    expect(region('top-line').className).toContain('desktop:max-w-(--content-max)')
  })

  describe('what stays over the page', () => {
    /** Stands for the browser: it says a size once it is asked to watch, and again on demand. */
    class FakeObserver {
      static all: FakeObserver[] = []
      readonly watched: Element[] = []
      constructor(readonly report: () => void) {
        FakeObserver.all.push(this)
      }
      observe(element: Element) {
        this.watched.push(element)
      }
      disconnect() {
        this.watched.length = 0
      }
    }
    const root = document.documentElement
    const kept = () =>
      ['--frame-top', '--frame-foot', '--frame-left'].map((name) =>
        root.style.getPropertyValue(name)
      )
    const tall = (element: Element, height: number) =>
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ height } as DOMRect)
    const wide = (element: Element, width: number) =>
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ width } as DOMRect)

    beforeEach(() => {
      FakeObserver.all = []
      vi.stubGlobal('ResizeObserver', FakeObserver)
    })
    afterEach(() => vi.unstubAllGlobals())

    it('test_the_frame_says_how_tall_its_top_line_and_its_navigation_are_now_and_how_wide_its_rail', async () => {
      const { host, region } = await render()
      const [observer] = FakeObserver.all
      tall(host.querySelector('header')!, 116)
      tall(region('nav'), 96)
      wide(region('rail'), 88)

      observer.report()

      // A larger text or a second row makes them taller than their token: what gets the
      // focus stops clear of what they measure (styles.css), and whatever a page keeps at
      // the top of the window stands under the top line and beside the rail.
      expect(observer.watched).toEqual([
        host.querySelector('header'),
        region('nav'),
        region('rail'),
        region('nav').previousElementSibling,
      ])
      expect(kept()).toEqual(['116px', '96px', '88px'])
    })

    it('test_the_foot_of_the_window_counts_the_news_over_the_navigation', async () => {
      const { region } = await render()
      const [observer] = FakeObserver.all
      tall(region('nav'), 68)
      tall(region('nav').previousElementSibling!, 130)

      observer.report()

      expect(kept()[1]).toBe('198px')
    })

    it('test_a_frame_that_is_gone_leaves_nothing_behind', async () => {
      const { fixture, host, region } = await render()
      const [observer] = FakeObserver.all
      tall(host.querySelector('header')!, 68)
      tall(region('nav'), 68)
      wide(region('rail'), 0)
      observer.report()

      fixture.destroy()

      expect(kept()).toEqual(['', '', ''])
      expect(observer.watched).toEqual([])
    })
  })
})
