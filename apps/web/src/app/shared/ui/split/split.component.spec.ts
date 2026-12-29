import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtSplitComponent, type SplitKind, type SplitOnPhone } from './split.component'
import { RtSplitLastDirective } from './split-last.directive'

/** The side is given first: the split puts it after the main part. */
@Component({
  imports: [RtSplitComponent],
  template: `
    <rt-split [kind]="kind()" [phone]="phone()">
      <div rtSplitSide><a id="in-side" href="/">Krellia</a></div>
      <a id="in-main" href="/">Abanico</a>
    </rt-split>
  `,
})
class Host {
  readonly kind = signal<SplitKind>('panel')
  readonly phone = signal<SplitOnPhone>('both')
}

@Component({
  imports: [RtSplitComponent, RtSplitLastDirective],
  template: `
    <rt-split kind="column">
      <a id="album" href="/">Quimbo</a>
      <div rtSplitSide><a id="doors" href="/">Lugares</a></div>
      <ng-template rtSplitLast><a id="fact" href="/">Dato del día</a></ng-template>
    </rt-split>
  `,
})
class HostWithLast {}

describe('RtSplitComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const part = (name: string) => host.querySelector<HTMLElement>(`[data-part="${name}"]`)!
    return { fixture, host, part, split: host.querySelector<HTMLElement>('rt-split')! }
  }

  it('test_the_main_part_is_read_before_the_side_whatever_order_they_are_given_in', async () => {
    const { host, split } = await render()

    expect([...split.children].map((part) => part.getAttribute('data-part'))).toEqual([
      'main',
      'side',
    ])
    // Left before right on a desktop, above before below on a phone: the order of the keyboard.
    expect([...host.querySelectorAll('a')].map((stop) => stop.id)).toEqual(['in-main', 'in-side'])
    expect(host.querySelector('[data-part="main"] #in-main')).not.toBeNull()
    expect(host.querySelector('[data-part="side"] #in-side')).not.toBeNull()
  })

  it('test_the_parts_are_no_landmarks_of_their_own', async () => {
    const { part } = await render()

    for (const name of ['main', 'side']) {
      expect(part(name).tagName, name).toBe('DIV')
      expect(part(name).hasAttribute('role'), name).toBe(false)
    }
  })

  it('test_on_a_phone_the_side_follows_the_main_part_unless_the_page_shows_one_as_a_mode', async () => {
    const { fixture, part } = await render()
    const away = () =>
      ['main', 'side'].filter((name) => part(name).classList.contains('max-desktop:hidden'))
    expect(away()).toEqual([])

    fixture.componentInstance.phone.set('main')
    await fixture.whenStable()
    expect(away()).toEqual(['side'])

    fixture.componentInstance.phone.set('side')
    await fixture.whenStable()
    expect(away()).toEqual(['main'])
  })

  it.each<[SplitKind, string[]]>([
    ['panel', ['--side-panel-min', '--side-panel-share', '--side-panel-max']],
    ['column', ['--column-max']],
    ['person', ['--person-lead']],
  ])('test_a_split_of_kind_%s_takes_its_widths_from_the_tokens', async (kind, tokens) => {
    const { fixture, split } = await render()

    fixture.componentInstance.kind.set(kind)
    await fixture.whenStable()

    expect(split.getAttribute('data-kind')).toBe(kind)
    const columns = [...split.classList].filter((name) => name.includes('grid-cols-'))
    // One column until a desktop, and no width of its own in the two it has there.
    expect(columns).toHaveLength(1)
    expect(columns[0]).toMatch(/^desktop:grid-cols-\[/)
    expect(columns[0].match(/--[\w-]+/g)).toEqual(tokens)
    expect(columns[0]).not.toMatch(/\d(?:px|rem)/)
  })

  describe('what a phone shows at the end of the page', () => {
    const root = document.documentElement
    beforeEach(() => root.style.setProperty('--breakpoint-desktop', '64rem'))
    afterEach(() => {
      root.style.removeProperty('--breakpoint-desktop')
      vi.unstubAllGlobals()
    })

    it.each([
      ['a desktop', true, ['album', 'fact', 'doors'], 'main'],
      ['a phone', false, ['album', 'doors', 'fact'], 'last'],
    ])(
      'test_what_is_last_on_a_phone_and_under_the_main_part_on_a_desktop_is_drawn_once: %s',
      async (_, matches, order, part) => {
        vi.stubGlobal('matchMedia', () => ({
          ...{ matches, addEventListener: () => undefined, removeEventListener: () => undefined },
        }))
        const fixture = TestBed.createComponent(HostWithLast)
        await fixture.whenStable()
        const host = fixture.nativeElement as HTMLElement

        expect([...host.querySelectorAll('a')].map(({ id }) => id)).toEqual(order)
        expect(host.querySelector(`[data-part="${part}"] #fact`)).not.toBeNull()
      }
    )
  })
})
