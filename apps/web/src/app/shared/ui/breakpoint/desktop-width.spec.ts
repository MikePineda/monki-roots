import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { isDesktopWide } from './desktop-width'

@Component({ template: `` })
class Asker {
  readonly desktop = isDesktopWide()
}

/** A window that answers one question about its width, and can change its answer. */
function fakeWindow(wide: boolean) {
  const asked: string[] = []
  const heard = new Set<(event: MediaQueryListEvent) => void>()
  vi.stubGlobal('matchMedia', (media: string) => {
    asked.push(media)
    return {
      media,
      matches: wide,
      addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
        heard.add(listener),
      removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
        heard.delete(listener),
    }
  })
  const resize = (matches: boolean) =>
    heard.forEach((listener) => listener({ matches } as MediaQueryListEvent))
  return { asked, heard, resize }
}

describe('isDesktopWide', () => {
  const root = document.documentElement

  beforeEach(() => root.style.setProperty('--breakpoint-desktop', '64rem'))
  afterEach(() => {
    root.style.removeProperty('--breakpoint-desktop')
    vi.unstubAllGlobals()
  })

  it('test_the_width_of_a_desktop_is_asked_with_the_token_and_no_other_number', () => {
    const { asked } = fakeWindow(true)

    const { desktop } = TestBed.createComponent(Asker).componentInstance

    expect(asked).toEqual(['(min-width: 64rem)'])
    expect(desktop()).toBe(true)
  })

  it('test_a_window_that_grows_or_shrinks_is_followed_until_the_asker_goes', () => {
    const { heard, resize } = fakeWindow(false)
    const fixture = TestBed.createComponent(Asker)
    const { desktop } = fixture.componentInstance
    expect(desktop()).toBe(false)

    resize(true)
    expect(desktop()).toBe(true)
    resize(false)
    expect(desktop()).toBe(false)

    fixture.destroy()
    expect(heard.size).toBe(0)
  })

  it('test_without_the_token_or_a_window_that_answers_it_is_a_phone', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(TestBed.createComponent(Asker).componentInstance.desktop()).toBe(false)

    const { asked } = fakeWindow(true)
    root.style.removeProperty('--breakpoint-desktop')

    expect(TestBed.createComponent(Asker).componentInstance.desktop()).toBe(false)
    expect(asked).toEqual([])
  })
})
