import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtFirstVisitFrameComponent } from './first-visit-frame.component'
import { RtFirstVisitLanguageDirective } from './first-visit-language.directive'

let languagesDrawn = 0

@Component({ selector: 'app-language-probe', template: `<button type="button">English</button>` })
class LanguageProbe {
  constructor() {
    languagesDrawn++
  }
}

@Component({
  imports: [LanguageProbe, RtFirstVisitFrameComponent, RtFirstVisitLanguageDirective],
  template: `
    <rt-first-visit-frame>
      @if (hasLanguage()) {
        <ng-template rtFirstVisitLanguage><app-language-probe /></ng-template>
      }
      <h1>¿Quién eres?</h1>
      <a id="in-content" href="/">Solo quiero mirar</a>
      <p rtFirstVisitName id="name">El árbol de la familia Glimworth</p>
    </rt-first-visit-frame>
  `,
})
class Host {
  readonly hasLanguage = signal(true)
}

/** A window of one width that can change it: `matchMedia` answers and tells. */
function fakeWindow(wide: boolean) {
  const heard = new Set<(event: MediaQueryListEvent) => void>()
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    matches: wide,
    addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
      heard.add(listener),
    removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
      heard.delete(listener),
  }))
  return (matches: boolean) =>
    heard.forEach((listener) => listener({ matches } as MediaQueryListEvent))
}

describe('RtFirstVisitFrameComponent', () => {
  const root = document.documentElement

  beforeEach(() => {
    languagesDrawn = 0
    root.style.setProperty('--breakpoint-desktop', '64rem')
  })
  afterEach(() => {
    root.style.removeProperty('--breakpoint-desktop')
    vi.unstubAllGlobals()
  })

  async function render(wide: boolean) {
    const resize = fakeWindow(wide)
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    /** The landmarks and what can take the focus, as a reader meets them. */
    const order = () =>
      [...host.querySelectorAll('header, main, footer, a, button')].map(
        (stop) => stop.id || (stop.matches('a, button') ? stop.textContent : stop.localName)
      )
    return { fixture, host, order, resize }
  }

  it('test_on_a_phone_the_language_comes_after_the_page_at_its_foot', async () => {
    const { host, order } = await render(false)

    expect(order()).toEqual(['header', 'main', 'in-content', 'footer', 'English'])
    expect(host.querySelector('footer app-language-probe')).not.toBeNull()
    expect(host.querySelector('header app-language-probe')).toBeNull()
  })

  it('test_on_a_desktop_the_language_comes_before_the_page_at_the_top_right', async () => {
    const { host, order } = await render(true)

    // The name of the tree at the left, the language at the right, then the page.
    expect(order()).toEqual(['header', 'English', 'main', 'in-content'])
    expect(host.querySelector('header #name + [data-region="language"] app-language-probe'))
      // After the name in the banner, and nowhere else.
      .not.toBeNull()
    expect(host.querySelector('footer')).toBeNull()
  })

  it('test_the_language_is_drawn_once_wherever_it_stands', async () => {
    const { host } = await render(true)

    expect(languagesDrawn).toBe(1)
    expect(host.querySelectorAll('app-language-probe')).toHaveLength(1)
  })

  it('test_a_window_that_changes_its_width_moves_the_language_and_leaves_one', async () => {
    const { fixture, host, order, resize } = await render(true)

    resize(false)
    await fixture.whenStable()

    expect(order()).toEqual(['header', 'main', 'in-content', 'footer', 'English'])
    expect(host.querySelectorAll('app-language-probe')).toHaveLength(1)
  })

  it('test_the_question_is_in_the_one_main_landmark_and_the_name_of_the_tree_in_the_banner', async () => {
    const { host } = await render(true)

    expect(host.querySelectorAll('main')).toHaveLength(1)
    expect(host.querySelector('main h1')?.textContent).toBe('¿Quién eres?')
    expect(host.querySelector('header #name')).not.toBeNull()
    expect(host.querySelector('main #name')).toBeNull()
  })

  it('test_the_banner_with_the_name_of_the_tree_is_for_a_desktop_only', async () => {
    const { host } = await render(false)

    // A phone says the name of the tree in the page itself, where it says it at all.
    expect([...host.querySelector('header')!.classList]).toContain('max-desktop:hidden')
    expect(host.querySelector('main')?.closest('[class*="hidden"]')).toBeNull()
  })

  it.each([true, false])(
    'test_a_frame_without_a_language_has_no_place_for_it: desktop %s',
    async (wide) => {
      const { fixture, host } = await render(wide)

      fixture.componentInstance.hasLanguage.set(false)
      await fixture.whenStable()

      expect(host.querySelector('footer, [data-region="language"]')).toBeNull()
      expect(host.querySelector('main #in-content')).not.toBeNull()
    }
  )
})
