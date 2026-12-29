import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, provideRouter } from '@angular/router'
import { asDesktop } from '../../../../testing/desktop-window'
import { spokenText } from '../../../../testing/spoken-text'
import { RtTopLineComponent, type TopLineNews, type TopLineWho } from './top-line.component'

@Component({ selector: 'app-blank', template: '' })
class Blank {}

const YOU: TopLineWho = {
  face: { initials: 'QT' },
  short: 'Tú',
  shortDetail: 'Quorina',
  label: 'Tú eres',
  name: 'Quorina Tarnáblix',
}
const OUTSIDE: TopLineWho = {
  icon: 'user',
  short: 'Tú',
  label: 'Tú eres',
  name: 'Hijo o hija de Zorbel y de Mirvela',
}
const LOOKING: TopLineWho = {
  face: { initials: 'K' },
  short: 'Como Krellia',
  label: 'Estás viendo el árbol como lo vería',
  name: 'Krellia Vexlantis',
  action: 'Volver a ti',
  strip: { text: 'Ves lo que vería Krellia', action: 'Volver a ti' },
}
const WATCHING: TopLineWho = {
  icon: 'eye',
  short: 'Solo miras',
  label: 'Solo miras. El árbol se dibuja desde',
  name: 'Zelpha Glimworth',
  action: 'Decir quién soy',
}

@Component({
  imports: [RtTopLineComponent],
  template: `
    <input id="field" />
    <rt-top-line
      youLink="/tu"
      youLabel="Tú y ajustes"
      searchLink="/buscar"
      searchShort="Buscar"
      [searching]="searching()"
      [who]="who()"
      [news]="news()"
      (act)="acted.set(acted() + 1)"
    >
      <input rtTopLineSearch id="search-field" />
    </rt-top-line>
  `,
})
class Host {
  readonly who = signal(YOU)
  readonly acted = signal(0)
  readonly news = signal<TopLineNews | null>(null)
  readonly searching = signal(false)
}

describe('RtTopLineComponent', () => {
  async function render(who: TopLineWho = YOU, url = '/') {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', pathMatch: 'full', component: Blank },
          { path: 'tu', component: Blank },
          { path: 'buscar', component: Blank },
        ]),
      ],
    })
    const fixture = TestBed.createComponent(Host)
    fixture.componentInstance.who.set(who)
    document.body.append(fixture.nativeElement as HTMLElement)
    const router = TestBed.inject(Router)
    await router.navigateByUrl(url)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="topLine.${id}"]`)
    /** What is read: a face beside a name is for the eye only. */
    const text = (id: string) => {
      const read = find(id)?.cloneNode(true) as HTMLElement | undefined
      read?.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove())
      return read?.textContent?.replace(/\s+/g, ' ').trim()
    }
    const key = async (name: string, from: EventTarget, held: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...held,
      })
      from.dispatchEvent(event)
      await fixture.whenStable()
      return event
    }
    return { fixture, host, find, text, key, router, page: fixture.componentInstance }
  }

  afterEach(() => document.body.replaceChildren())

  it('test_what_waits_is_counted_at_the_end_of_both_ways_to_the_page_about_you', async () => {
    const { fixture, page, find } = await render()
    expect(find('you')!.querySelector('rt-state-pill')).toBeNull()

    page.news.set({ count: '3', label: '3 nuevos' })
    await fixture.whenStable()

    for (const id of ['you', 'settings']) {
      expect(find(id)!.lastElementChild!.localName, id).toBe('rt-state-pill')
      expect(spokenText(find(id)), id).toMatch(/ 3 nuevos$/)
    }
  })

  it.each([
    ['somebody who said it is them', YOU, 'Tú Quorina', 'Tú eres Quorina Tarnáblix Tú y ajustes'],
    [
      'somebody the tree does not have',
      OUTSIDE,
      'Tú',
      'Tú eres Hijo o hija de Zorbel y de Mirvela Tú y ajustes',
    ],
    [
      'whoever sees it as another person',
      LOOKING,
      'Como Krellia',
      'Estás viendo el árbol como lo vería Krellia Vexlantis Volver a ti Tú y ajustes',
    ],
    [
      'whoever only looks',
      WATCHING,
      'Solo miras',
      'Solo miras. El árbol se dibuja desde Zelpha Glimworth Decir quién soy Tú y ajustes',
    ],
  ])('test_the_top_line_says_who_looks_for_%s', async (_, who, chip, desktop) => {
    const { text } = await render(who)

    expect(text('you')).toBe(chip)
    expect(text('who')).toBe(desktop)
  })

  it('test_a_name_on_the_chip_goes_to_the_next_line_whole_before_it_is_cut', async () => {
    const { find } = await render(LOOKING)
    const words = [...find('you')!.querySelectorAll('span')].find(
      (one) => one.children.length === 0 && one.textContent === 'Como Krellia'
    )!

    // Safari has the hyphens of Spanish, and would write "Como Kre-" and "llia".
    expect(words.classList).not.toContain('hyphens-auto')
    expect(words.classList).toContain('wrap-break-word')
  })

  it('test_short_of_room_the_eye_has_the_words_of_the_chip_and_a_reader_all_of_them', async () => {
    const { find, text } = await render(WATCHING)
    const short = find('who')!.querySelector('[data-part="short"]')!

    expect(short.textContent!.trim()).toBe('Solo miras')
    expect(short.getAttribute('aria-hidden')).toBe('true')
    expect(short.classList).toContain('@top-line:hidden')
    expect(short.nextElementSibling!.classList).toContain('@max-top-line:sr-only')
    expect(text('who')).toContain('Solo miras. El árbol se dibuja desde Zelpha Glimworth')
  })

  it('test_a_person_has_their_face_and_anybody_else_an_icon_in_a_circle_at_both_sizes', async () => {
    const faces = async (who: TopLineWho) => {
      const { find } = await render(who)
      TestBed.resetTestingModule()
      return ['you', 'who'].map((id) => [
        find(id)!.querySelector('rt-face') !== null,
        find(id)!.querySelector('rt-icon-circle use')?.getAttribute('href')?.split('#')[1] ?? null,
      ])
    }

    expect(await faces(YOU)).toEqual([
      [true, null],
      [true, null],
    ])
    expect(await faces(OUTSIDE)).toEqual([
      [false, 'user'],
      [false, 'user'],
    ])
    expect(await faces(WATCHING)).toEqual([
      [false, 'eye'],
      [false, 'eye'],
    ])
  })

  it('test_only_whoever_sees_the_tree_as_another_person_has_the_strip_and_its_way_back', async () => {
    for (const who of [YOU, OUTSIDE, WATCHING]) {
      expect((await render(who)).find('strip')).toBeNull()
      TestBed.resetTestingModule()
    }
    const { find, text, page } = await render(LOOKING)

    expect(text('strip')).toBe('Ves lo que vería Krellia Volver a ti')
    expect(find('strip')!.classList).toContain('bg-accent-soft')
    expect(find('strip')!.classList).toContain('desktop:hidden')
    find('back')!.click()
    find('act')!.click()

    expect(page.acted()).toBe(2)
  })

  it('test_the_chip_of_a_phone_and_the_side_of_a_desktop_are_never_shown_together', async () => {
    const { find } = await render()

    expect(find('you')!.classList).toContain('desktop:hidden')
    expect(find('who')!.classList).toContain('max-desktop:hidden')
  })

  it('test_the_chip_and_the_pill_lead_to_the_page_about_you_and_are_washed_while_it_is_open', async () => {
    const elsewhere = await render()
    const links = (find: (id: string) => HTMLElement | null) => [find('you')!, find('settings')!]

    expect(links(elsewhere.find).map((link) => link.getAttribute('href'))).toEqual(['/tu', '/tu'])
    expect(links(elsewhere.find).map((link) => link.getAttribute('aria-current'))).toEqual([
      null,
      null,
    ])
    expect(elsewhere.find('you')!.classList).not.toContain('bg-accent-soft')
    TestBed.resetTestingModule()

    const there = await render(YOU, '/tu')
    expect(links(there.find).map((link) => link.getAttribute('aria-current'))).toEqual([
      'page',
      'page',
    ])
    expect(links(there.find).map((link) => link.classList.contains('bg-accent-soft'))).toEqual([
      true,
      true,
    ])
  })

  it('test_on_a_phone_the_search_is_a_link_with_one_word', async () => {
    const { find, host } = await render()
    const search = find('search')!

    expect(search.getAttribute('href')).toBe('/buscar')
    // One word beside the chip, so the pill is one line of 52px.
    expect(search.textContent.trim()).toBe('Buscar')
    expect(host.querySelector('#search-field')).toBeNull()
  })

  describe('on a desktop', () => {
    let back: () => void
    beforeEach(() => (back = asDesktop()))
    afterEach(() => back())

    it('test_the_search_is_a_field_and_the_slash_key_goes_to_it', async () => {
      const { find, host, key, router } = await render()
      document.body.append(host)
      const field = host.querySelector('#search-field')

      expect(field?.closest('[data-testid="topLine.search"]')).not.toBeNull()
      expect(find('search')!.querySelector('a')).toBeNull()
      await key('/', document.body)
      expect(document.activeElement).toBe(field)
      expect(router.url).toBe('/')
      host.remove()
    })

    it('test_the_page_that_searches_has_no_second_field_over_it', async () => {
      const { find, fixture } = await render()
      fixture.componentInstance.searching.set(true)
      await fixture.whenStable()

      expect(find('search')).toBeNull()
    })
  })

  it('test_the_slash_key_goes_to_the_search_from_anywhere_but_a_field', async () => {
    const { key, router, host } = await render()

    const typed = await key('/', host.querySelector('#field')!)
    expect([router.url, typed.defaultPrevented]).toEqual(['/', false])

    const held = await key('/', document.body, { ctrlKey: true })
    expect([router.url, held.defaultPrevented]).toEqual(['/', false])

    const pressed = await key('/', document.body)
    await vi.waitFor(() => expect(router.url).toBe('/buscar'))
    expect(pressed.defaultPrevented).toBe(true)
  })

  it('test_a_top_line_that_is_gone_hears_no_key', async () => {
    const { fixture, key, router } = await render()
    fixture.destroy()

    const pressed = await key('/', document.body)

    expect([router.url, pressed.defaultPrevented]).toEqual(['/', false])
  })
})
