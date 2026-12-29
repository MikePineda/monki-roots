import { Location } from '@angular/common'
import { MOCK_PLATFORM_LOCATION_CONFIG } from '@angular/common/testing'
import type { EnvironmentProviders, Provider } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { redactLiving, type TreeData } from '@monkiroots/shared'
import { installFakeDialog } from '../../../testing/fake-dialog'
import { FakeBrowserTabs } from '../../../testing/fake-tree-lock-channel'
import { FakeTreeServer, PASSPHRASE } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { settledTree } from '../../../testing/settled-tree'
import { spokenText } from '../../../testing/spoken-text'
import { FAKE_SECRET } from '../../../testing/visitor-requests'
import { rememberViewer } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { LanguageService } from '../../core/i18n/language.service'
import { EntryText } from '../../core/navigation/entry_text'
import type { TreeWorkerRequest } from '../../core/tree/tree_worker_protocol'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { THEME_STORAGE_KEY } from '../../core/theme/theme.service'
import { TREE_LOCK_CHANNEL } from '../../core/tree/tree_lock_channel'
import { TreeStore } from '../../core/tree/tree.store'
import { viewerStorageKey } from '../../core/tree/viewer.storage'
import { KeptLink, provideLinkAtStart } from '../../core/visitor/kept_link'
import { NOBODY_CHOSEN } from '../../domain/tree/viewer_choice'

describe('who am I, before any page', () => {
  let server: FakeTreeServer
  let cache: MemorySnapshotCache
  let tabs: FakeBrowserTabs

  async function visit(url = '/t/glim', startsWith: (Provider | EnvironmentProviders)[] = []) {
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(appRoutes(false), withComponentInputBinding()),
        { provide: SNAPSHOT_CACHE, useValue: cache },
        { provide: TREE_LOCK_CHANNEL, useValue: tabs.newTab() },
        ...startsWith,
      ],
    })
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(url)
    const all = (name: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${name}"]`)]
    const id = (name: string) => all(name).at(0) ?? null
    const appears = (name: string) => vi.waitFor(() => expect(id(name), name).not.toBeNull())
    const press = async (element: HTMLElement | null | undefined) => {
      element!.click()
      await harness.fixture.whenStable()
    }
    const person = (name: string) => all('who.person').find((row) => spokenText(row).includes(name))
    const address = () => TestBed.inject(Router).url
    const store = TestBed.inject(TreeStore)
    const settled = () => settledTree(harness.fixture)
    const enter = async (text: string) => {
      const field = host.querySelector<HTMLInputElement>('[data-testid="unlock.passphrase"] input')!
      field.value = text
      field.dispatchEvent(new Event('input'))
      id('unlock.submit')!.click()
      await vi.waitFor(() => expect(id('unlock.submit')).toBeNull())
    }
    return { harness, host, all, id, appears, press, person, address, store, settled, enter }
  }

  const remembered = () => localStorage.getItem(viewerStorageKey('glim'))
  type Found = (name: string) => HTMLElement | null
  /** Who looks, as the top line of every page says it. */
  const whoLooks = (id: Found) => spokenText(id('topLine.who'))
  /** "Cerrar este árbol" is on the page about whoever looks. */
  const closeTheTree = async (page: {
    harness: RouterTestingHarness
    appears: (name: string) => Promise<unknown>
    press: (element: HTMLElement | null | undefined) => Promise<unknown>
    id: Found
  }) => {
    await page.harness.navigateByUrl('/t/glim/tu')
    await page.appears('you.close')
    await page.press(page.id('you.close'))
  }
  const policy = (living: 'hidden' | 'name_only') => {
    server.snapshot = fictionalSnapshot(redactLiving(fictionalFamily(), living))
  }
  /** The family with some more of its persons alive, as an invitation needs them. */
  const familyWithLiving = (...ids: string[]): TreeData => {
    const family = fictionalFamily()
    for (const person of family.persons) if (ids.includes(person.id)) person.living = true
    return family
  }
  const type = (host: HTMLElement, text: string) => {
    const field = host.querySelector<HTMLInputElement>('[data-testid="search.field"] input')!
    field.value = text
    field.dispatchEvent(new Event('input'))
    return field
  }

  beforeEach(() => {
    localStorage.clear()
    installFakeDialog()
    server = new FakeTreeServer()
    server.unlocked = true
    server.keeper = true
    cache = new MemorySnapshotCache()
    tabs = new FakeBrowserTabs()
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it.each([
    ['/t/glim', 'cover.tree'],
    ['/t/glim/tiempo/la-linea', 'thread.person'],
    ['/t/glim/persona/dad', 'person.header'],
    ['/t/glim/buscar', 'search.surnames'],
  ])('test_a_first_visit_is_asked_who_it_is_before_any_page: %s', async (url, page) => {
    const { appears, id, all, address, settled, host, store } = await visit(url)
    await appears('who.person')
    await settled()

    expect(spokenText(id('who.title'))).toBe('¿Quién eres?')
    expect(host.querySelectorAll('h1')).toHaveLength(1)
    // Nobody is marked as chosen yet: the root is one more to choose, and nobody is "tú".
    expect(all('who.person').map(spokenText).slice(0, 2)).toEqual([
      'Zelpha Glimworth Soy yo',
      'Krellan Glimworth n. 1950 Soy yo',
    ])
    expect(all('who.person')).toHaveLength(12)
    expect(spokenText(id('who.notNow'))).toBe('Ahora no')
    expect(spokenText(id('who.outside'))).toBe('No estoy en el árbol')
    // Nothing of the page that was asked for, nor a way around the question.
    expect([id(page), id('nav'), id('topLine'), id('back')]).toEqual([null, null, null, null])
    expect(host.querySelector('dialog')).toBeNull()
    expect(address()).toBe(url)
    expect(document.title).toBe('Familia Glimworth')
    expect([store.viewer(), remembered()]).toEqual(['root', null])
  })

  it('test_the_question_takes_the_focus_and_is_asked_in_english_too', async () => {
    const { appears, id, harness } = await visit()
    await appears('who.person')

    expect(document.activeElement).toBe(id('who.title'))
    TestBed.inject(LanguageService).choose('en')
    await harness.fixture.whenStable()
    await vi.waitFor(() => expect(spokenText(id('who.title'))).toBe('Who are you?'))
    expect(spokenText(id('who.notNow'))).toBe('Not now')
    expect(spokenText(id('who.outside'))).toBe('I am not in the tree')
  })

  it.each([
    ['/t/glim', '/t/glim', 'cover.tree'],
    [
      '/t/glim/thread?grandparent=3&ranking=documented',
      '/t/glim/tiempo/la-linea?grandparent=3&ranking=documented',
      'thread.line',
    ],
    ['/t/glim/persona/grandpa', '/t/glim/persona/grandpa', 'person.header'],
  ])('test_the_answer_lands_on_the_address_that_was_asked_for: %s', async (url, lands, page) => {
    const { appears, id, press, person, address, store } = await visit(url)
    await appears('who.person')
    await press(person('Krellan'))
    await appears(page)

    expect(address()).toBe(lands)
    expect(id('who.title')).toBeNull()
    expect([store.viewer(), remembered()]).toEqual(['dad', 'dad'])
    await vi.waitFor(() => expect(whoLooks(id)).toContain('Tú eres Krellan Glimworth'))
    expect(id('nav')).not.toBeNull()
  })

  it('test_somebody_found_by_their_name_is_chosen_and_the_name_stays_nowhere', async () => {
    const { appears, id, all, press, host, address, store } = await visit('/t/glim/buscar')
    await appears('who.person')
    type(host, 'zorvan')
    await vi.waitFor(() => expect(all('who.person').map(spokenText)).toHaveLength(1))
    await vi.waitFor(() => expect(TestBed.inject(EntryText).isHeld()).toBe(true))
    await press(all('who.person')[0])
    await appears('search.surnames')

    expect(store.viewer()).toBe('myth')
    expect(address()).toBe('/t/glim/buscar')
    // The search of the page starts empty: what was typed belonged to the question.
    expect(TestBed.inject(EntryText).isHeld()).toBe(false)
    expect(id('search.count')).toBeNull()
  })

  it('test_a_remembered_viewer_is_not_asked', async () => {
    rememberViewer('dad')
    const { appears, id, settled, store } = await visit()
    await appears('cover.tree')
    await settled()

    expect([id('who.title'), id('invited.title')]).toEqual([null, null])
    expect(store.viewer()).toBe('dad')
    await vi.waitFor(() => expect(whoLooks(id)).toContain('Tú eres Krellan Glimworth'))
    expect(remembered()).toBe('dad')
  })

  it('test_not_now_keeps_the_root_and_is_not_asked_again', async () => {
    const first = await visit('/t/glim/tiempo/la-linea')
    await first.appears('who.notNow')
    await first.press(first.id('who.notNow'))
    await first.appears('thread.person')

    expect([first.store.viewer(), remembered()]).toEqual(['root', NOBODY_CHOSEN])
    // Nobody else looks: the top line has no strip, and says from whom the tree is drawn.
    expect([first.id('who.title'), first.id('topLine.strip')]).toEqual([null, null])
    await vi.waitFor(() =>
      expect(whoLooks(first.id)).toContain('Solo miras. El árbol se dibuja desde Zelpha Glimworth')
    )
    expect(first.address()).toBe('/t/glim/tiempo/la-linea')

    const later = await visit()
    await later.appears('cover.tree')
    await later.settled()
    expect(later.id('who.title')).toBeNull()
    expect(later.store.viewer()).toBe('root')
    // The way back to the question is on every page: the top line of whoever only looks.
    await vi.waitFor(() =>
      expect(whoLooks(later.id)).toContain('Solo miras. El árbol se dibuja desde Zelpha Glimworth')
    )
    expect(spokenText(later.id('topLine.act'))).toBe('Decir quién soy')
    await later.press(later.id('topLine.act'))
    await later.appears('who.person')
    expect(later.address()).toBe('/t/glim/quien-soy')
    expect(spokenText(later.id('who.title'))).toBe('¿Quién soy?')
    expect([later.id('who.notNow'), later.id('back')].map((found) => found !== null)).toEqual([
      false,
      true,
    ])
    expect(later.id('who.outside')).not.toBeNull()
  })

  it('test_closing_the_tree_forgets_the_answer_and_the_next_opening_asks_again', async () => {
    rememberViewer('dad')
    const { harness, appears, id, press, enter } = await visit()
    await appears('cover.tree')
    await closeTheTree({ harness, appears, press, id })
    await appears('unlock.name')

    expect(remembered()).toBeNull()
    await enter(PASSPHRASE)
    await appears('who.person')
    expect(id('cover.tree')).toBeNull()
  })

  it('test_not_now_says_whose_tree_will_be_seen', async () => {
    const { appears, id, harness } = await visit()
    await appears('who.notNowMeans')

    expect(spokenText(id('who.notNowMeans'))).toBe(
      'Si eliges «Ahora no», verás el árbol como Zelpha Glimworth.'
    )
    // Whoever reaches the button without seeing the screen is told the same.
    const described = id('who.notNow')!.getAttribute('aria-describedby')!
    expect(document.getElementById(described)).toBe(id('who.notNowMeans'))
    TestBed.inject(LanguageService).choose('en')
    await harness.fixture.whenStable()
    await vi.waitFor(() =>
      expect(spokenText(id('who.notNowMeans'))).toBe(
        'If you choose “Not now”, you will see the tree as Zelpha Glimworth.'
      )
    )
  })

  it('test_not_now_never_names_a_root_whose_name_the_tree_hides', async () => {
    policy('hidden')
    const { appears, id, host, harness } = await visit()
    await appears('who.notNowMeans')

    expect(spokenText(id('who.notNowMeans'))).toBe(
      'Si eliges «Ahora no», verás el árbol como un familiar vivo.'
    )
    expect(spokenText(id('who.nearest'))).toBe('La familia más cercana de un familiar vivo')
    expect(spokenText(host)).not.toMatch(/Zelpha/)
    TestBed.inject(LanguageService).choose('en')
    await harness.fixture.whenStable()
    await vi.waitFor(() =>
      expect(spokenText(id('who.notNowMeans'))).toBe(
        'If you choose “Not now”, you will see the tree as a living relative.'
      )
    )
    expect(spokenText(id('who.nearest'))).toBe('The closest family of a living relative')
  })

  it('test_not_now_never_calls_a_root_who_died_without_a_name_a_living_relative', async () => {
    const family = fictionalFamily()
    Object.assign(
      family.persons.find(({ id }) => id === 'root')!,
      {
        ...{ displayName: '', givenName: '', surname: '', living: false },
      }
    )
    server.snapshot = fictionalSnapshot(family)
    const { appears, id, host, harness } = await visit()
    await appears('who.notNowMeans')

    expect(spokenText(id('who.notNowMeans'))).toBe(
      'Si eliges «Ahora no», verás el árbol como un familiar sin nombre.'
    )
    expect(spokenText(id('who.nearest'))).toBe('La familia más cercana de un familiar sin nombre')
    expect(spokenText(host)).not.toMatch(/familiar vivo/i)
    TestBed.inject(LanguageService).choose('en')
    await harness.fixture.whenStable()
    await vi.waitFor(() =>
      expect(spokenText(id('who.notNowMeans'))).toBe(
        'If you choose “Not now”, you will see the tree as a relative without a name.'
      )
    )
    expect(spokenText(host)).not.toMatch(/living relative/i)
  })

  it('test_the_first_visit_list_does_not_speak_as_the_root', async () => {
    const { appears, id, all, host, press, person, harness, settled } = await visit()
    await appears('who.person')
    await settled()
    const asTheRoot = /\b(tú|tu|tus|you|your)\b/i
    const rows = () => all('who.person').map(spokenText)

    // The family is named after whom the tree belongs to, and a row is a person and their years.
    expect(spokenText(id('who.nearest'))).toBe('La familia más cercana de Zelpha Glimworth')
    expect(id('who.nearest')!.tagName).toBe('H2')
    expect(host.querySelector('ul')!.getAttribute('aria-label')).toBe(
      'La familia más cercana de Zelpha Glimworth'
    )
    expect(rows()).toHaveLength(12)
    expect(rows().slice(0, 3)).toEqual([
      'Zelpha Glimworth Soy yo',
      'Krellan Glimworth n. 1950 Soy yo',
      'Quorina Ñandrél n. 1955 Soy yo',
    ])
    expect(rows().filter((row) => asTheRoot.test(row))).toEqual([])
    expect(all('who.person').filter((row) => row.getAttribute('aria-current'))).toEqual([])

    // Nor the persons found by their name.
    type(host, 'glimworth')
    await vi.waitFor(() => expect(rows()).not.toHaveLength(12))
    await settled()
    expect(rows()).toContain('Íñigo Glimworth 1920–1990 Soy yo')
    expect(rows().filter((row) => asTheRoot.test(row))).toEqual([])
    TestBed.inject(LanguageService).choose('en')
    await harness.fixture.whenStable()
    await vi.waitFor(() => expect(rows()).toContain('Íñigo Glimworth 1920–1990 This is me'))
    expect(rows().filter((row) => asTheRoot.test(row))).toEqual([])
    TestBed.inject(LanguageService).choose('es')
    await harness.fixture.whenStable()

    // After the answer the page of the question speaks from whoever answered.
    await press(person('Krellan'))
    await appears('cover.tree')
    await harness.navigateByUrl('/t/glim/quien-soy')
    await appears('who.person')
    await settled()
    expect(spokenText(id('who.nearest'))).toBe('Tu familia más cercana')
    expect(rows().slice(0, 2)).toEqual([
      'Krellan Glimworth n. 1950 · tú Ves el árbol como esta persona',
      'Zelpha Glimworth tu hija Soy yo',
    ])
  })

  it('test_the_question_can_change_language_and_theme', async () => {
    const { appears, id, press, host } = await visit()
    await appears('who.person')
    const pressed = (name: string) => id(name)!.getAttribute('aria-pressed')

    // After the question and its answers, for whoever reads the screen from the top.
    const last = [...host.querySelectorAll('button')].at(-1)!
    expect(last.closest('app-preferences')).not.toBeNull()
    expect(
      id('who.notNow')!.compareDocumentPosition(id('who.theme.light')!) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()

    await press(id('who.language.en'))
    await vi.waitFor(() => expect(spokenText(id('who.title'))).toBe('Who are you?'))
    expect(document.documentElement.lang).toBe('en')
    expect([pressed('who.language.en'), pressed('who.language.es')]).toEqual(['true', 'false'])
    expect(spokenText(id('who.nearest'))).toBe('The closest family of Zelpha Glimworth')

    await press(id('who.theme.dark'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    // The question is still the question, and nobody was chosen by the way.
    expect([id('who.person') !== null, remembered()]).toEqual([true, null])

    await press(id('who.theme.light'))
    await press(id('who.language.es'))
    await vi.waitFor(() => expect(spokenText(id('who.title'))).toBe('¿Quién eres?'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('test_the_passphrase_can_be_asked_in_the_other_language_and_theme', async () => {
    server.unlocked = false
    const { appears, id, press } = await visit()
    await appears('unlock.name')

    await press(id('unlock.language.en'))
    await vi.waitFor(() => expect(spokenText(id('unlock.submit'))).toBe('Enter the tree'))
    await press(id('unlock.theme.dark'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it.each(['not now', 'somebody'])(
    'test_a_name_typed_in_the_question_is_not_kept_with_the_page_that_comes: %s',
    async (answer) => {
      // A page that has no search of its own to empty what the entry keeps.
      const { appears, id, all, press, host, address } = await visit('/t/glim/tiempo/la-linea')
      await appears('who.person')
      type(host, 'zorvan')
      await vi.waitFor(() => expect(all('who.person').map(spokenText)).toHaveLength(1))
      await vi.waitFor(() => expect(TestBed.inject(EntryText).isHeld()).toBe(true))

      await press(answer === 'not now' ? id('who.notNow') : all('who.person')[0])
      await appears('nav')

      expect(address()).toBe('/t/glim/tiempo/la-linea')
      expect(TestBed.inject(EntryText).isHeld()).toBe(false)
    }
  )

  it('test_not_now_leaves_the_search_of_the_page_empty', async () => {
    const { appears, id, all, press, host, address } = await visit('/t/glim/buscar')
    await appears('who.person')
    type(host, 'zorvan')
    await vi.waitFor(() => expect(all('who.person').map(spokenText)).toHaveLength(1))

    await press(id('who.notNow'))
    await appears('search.surnames')

    expect(address()).toBe('/t/glim/buscar')
    expect(host.querySelector<HTMLInputElement>('[data-testid="search.field"] input')!.value).toBe(
      ''
    )
    expect(id('search.count')).toBeNull()
    expect(id('search.results')).toBeNull()
  })

  it.each([
    ['/t/glim/quien-soy', 'somebody'],
    ['/t/glim/who-am-i', 'somebody'],
    ['/t/glim/quien-soy', 'not now'],
  ])(
    'test_a_first_visit_at_the_page_of_the_question_lands_on_the_cover: %s, %s',
    async (url, answer) => {
      const { appears, id, press, person, address, store, settled } = await visit(url)
      await appears('who.person')
      expect(spokenText(id('who.title'))).toBe('¿Quién eres?')

      await press(answer === 'not now' ? id('who.notNow') : person('Krellan'))
      await appears('cover.tree')
      await settled()

      // Not the same question again, as a page.
      expect(address()).toBe('/t/glim')
      expect([id('who.title'), id('who.person')]).toEqual([null, null])
      expect(store.viewer()).toBe(answer === 'not now' ? 'root' : 'dad')
      expect(remembered()).toBe(answer === 'not now' ? NOBODY_CHOSEN : 'dad')
    }
  )

  it('test_a_remembered_viewer_the_tree_no_longer_has_is_asked_again', async () => {
    rememberViewer('zz-left-the-tree')
    const { appears, id, press, settled, store, host } = await visit('/t/glim/tiempo/la-linea')
    await appears('who.person')
    await settled()

    // Not seen as the root in silence: asked, with nobody marked, and the old answer is gone.
    expect(spokenText(id('who.title'))).toBe('¿Quién eres?')
    expect([id('thread.person'), id('topLine'), id('nav')]).toEqual([null, null, null])
    expect(store.hasChosenViewer()).toBe(false)
    expect(remembered()).toBeNull()
    expect(host.innerHTML).not.toContain('zz-left-the-tree')

    await press(id('who.notNow'))
    await appears('thread.person')
    expect(remembered()).toBe(NOBODY_CHOSEN)
  })

  describe('a browser that keeps nothing', () => {
    beforeEach(() => {
      const blocked = () => {
        throw new DOMException('The operation is insecure', 'SecurityError')
      }
      for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
        vi.spyOn(Storage.prototype, method).mockImplementation(blocked)
      }
    })

    it.each(['not now', 'somebody'])(
      'test_with_storage_blocked_the_answer_lasts_for_the_visit: %s',
      async (answer) => {
        const { appears, id, press, person, store, settled, harness } = await visit()
        await appears('who.person')
        await press(answer === 'not now' ? id('who.notNow') : person('Krellan'))
        await appears('cover.tree')

        // The browser brings the page back, and the app looks at the tree again.
        await store.recheck()
        await appears('cover.tree')
        await settled()
        expect([id('who.title'), store.viewer()]).toEqual([
          null,
          answer === 'not now' ? 'root' : 'dad',
        ])

        // Out of the tree and in again, without loading the app once more.
        await harness.navigateByUrl('/')
        await harness.navigateByUrl('/t/glim/tiempo/la-linea')
        await appears('thread.person')
        await settled()
        expect([id('who.title'), store.viewer()]).toEqual([
          null,
          answer === 'not now' ? 'root' : 'dad',
        ])
      }
    )

    it('test_with_storage_blocked_closing_the_tree_still_forgets_the_answer', async () => {
      const { harness, appears, id, press, person, enter } = await visit()
      await appears('who.person')
      await press(person('Krellan'))
      await appears('cover.tree')
      await closeTheTree({ harness, appears, press, id })
      await appears('unlock.name')

      await enter(PASSPHRASE)
      await appears('who.person')
      expect(id('cover.tree')).toBeNull()
    })
  })

  describe('two tabs', () => {
    const answeredInTheOtherTab = (answer: string) => {
      localStorage.setItem(viewerStorageKey('glim'), answer)
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: viewerStorageKey('glim'),
          newValue: answer,
          storageArea: localStorage,
        })
      )
    }

    it.each([
      ['dad', 'dad'],
      [NOBODY_CHOSEN, 'root'],
    ])(
      'test_an_answer_given_in_another_tab_is_taken_by_the_one_that_still_asks: %j',
      async (answer, viewer) => {
        const { appears, id, store, address, harness } = await visit('/t/glim/tiempo/la-linea')
        await appears('who.person')

        answeredInTheOtherTab(answer)
        await harness.fixture.whenStable()
        await appears('thread.person')

        expect([id('who.title'), store.viewer(), address()]).toEqual([
          null,
          viewer,
          '/t/glim/tiempo/la-linea',
        ])
        // Each is told who looks in the words of their answer.
        await vi.waitFor(() =>
          expect(whoLooks(id)).toContain(
            viewer === 'root' ? 'Solo miras. El árbol se dibuja desde' : 'Tú eres Krellan Glimworth'
          )
        )
      }
    )

    it('test_a_tab_that_has_its_viewer_keeps_it_when_another_tab_chooses', async () => {
      rememberViewer('mum')
      const { appears, id, store, harness, settled } = await visit()
      await appears('cover.tree')

      answeredInTheOtherTab('dad')
      await harness.fixture.whenStable()
      await settled()

      expect(store.viewer()).toBe('mum')
      await vi.waitFor(() => expect(whoLooks(id)).toContain('Tú eres Quorina Ñandrél'))
    })

    it('test_an_answer_for_another_tree_or_for_nobody_of_this_one_is_not_an_answer', async () => {
      const { appears, id, store, harness, settled } = await visit()
      await appears('who.person')

      window.dispatchEvent(
        new StorageEvent('storage', {
          key: viewerStorageKey('moor'),
          newValue: 'dad',
          storageArea: localStorage,
        })
      )
      answeredInTheOtherTab('zz-nobody-zz')
      await harness.fixture.whenStable()
      await settled()

      expect([id('who.title') !== null, store.viewer(), store.hasChosenViewer()]).toEqual([
        true,
        'root',
        false,
      ])
    })
  })

  describe('an invitation', () => {
    beforeEach(() => {
      server.snapshot = fictionalSnapshot(familyWithLiving('dad', 'mum'))
    })

    it('test_a_guest_is_led_to_the_questions_of_their_own_first_visit_and_not_asked_here', async () => {
      server.keeper = false
      const { appears, id, address } = await visit('/t/glim/tiempo/la-linea?you=dad')
      await appears('entry.side')

      expect([id('invited.yes'), id('who.notNow')]).toEqual([null, null])
      expect(address()).toBe('/t/glim/invitacion?step=side')
      expect(remembered()).toBeNull()
    })

    it('test_an_invitation_asks_before_it_changes_the_viewer', async () => {
      const { appears, id, press, address, store, host } = await visit(
        '/t/glim/tiempo/la-linea?you=dad'
      )
      await appears('invited.title')

      expect(spokenText(id('invited.title'))).toBe('¿Eres Krellan Glimworth?')
      expect(document.activeElement).toBe(id('invited.title'))
      expect(spokenText(id('invited.yes'))).toBe('Soy yo')
      expect(spokenText(id('invited.no'))).toBe('Soy otra persona')
      // Two answers and nothing else to press but the theme and the language.
      expect(
        [...host.querySelectorAll('button')].filter((button) => !button.closest('app-preferences'))
      ).toHaveLength(2)
      expect([id('invited.hidden'), id('who.title'), id('nav'), id('thread.person')]).toEqual([
        null,
        null,
        null,
        null,
      ])
      expect([store.viewer(), remembered()]).toEqual(['root', null])
      expect(address()).toBe('/t/glim/tiempo/la-linea?you=dad')

      await press(id('invited.yes'))
      await appears('thread.person')
      expect([store.viewer(), remembered()]).toEqual(['dad', 'dad'])
      await vi.waitFor(() => expect(address()).toBe('/t/glim/tiempo/la-linea'))
      expect(id('invited.title')).toBeNull()
    })

    it('test_an_invitation_asks_a_device_that_already_has_a_viewer_and_changes_nothing_alone', async () => {
      rememberViewer('mum')
      const { appears, id, press, address, store, settled } = await visit('/t/glim?you=dad')
      await appears('invited.title')
      await settled()

      expect(id('cover.tree')).toBeNull()
      expect([store.viewer(), remembered()]).toEqual(['mum', 'mum'])

      await press(id('invited.no'))
      await appears('cover.tree')
      expect([store.viewer(), remembered()]).toEqual(['mum', 'mum'])
      expect(address()).toBe('/t/glim')
      expect([id('invited.title'), id('who.title')]).toEqual([null, null])
    })

    it('test_somebody_else_on_a_first_visit_gets_the_plain_question', async () => {
      const { appears, id, press, address, store } = await visit('/t/glim?you=dad')
      await appears('invited.title')
      await press(id('invited.no'))
      await appears('who.person')

      expect(spokenText(id('who.title'))).toBe('¿Quién eres?')
      expect(document.activeElement).toBe(id('who.title'))
      expect(id('invited.title')).toBeNull()
      expect(address()).toBe('/t/glim')
      expect([store.viewer(), remembered()]).toEqual(['root', null])
    })

    it('test_an_invitation_waits_for_the_passphrase_and_is_asked_after_it', async () => {
      server.unlocked = false
      const { appears, id, press, address, enter, store, host } = await visit(
        '/t/glim/person/grandpa?you=dad'
      )
      await appears('unlock.name')
      expect(address()).toBe('/t/glim/persona/grandpa?you=dad')
      // Nothing about whom the link means before the passphrase.
      expect(spokenText(host)).not.toMatch(/Krellan|Eres/)

      await enter(PASSPHRASE)
      await appears('invited.title')
      expect(spokenText(id('invited.title'))).toBe('¿Eres Krellan Glimworth?')
      await press(id('invited.yes'))
      await appears('person.header')
      expect(store.viewer()).toBe('dad')
      await vi.waitFor(() => expect(address()).toBe('/t/glim/persona/grandpa'))
    })

    it('test_an_invitation_for_the_current_viewer_goes_straight_on', async () => {
      rememberViewer('dad')
      const { appears, id, address, store, settled } = await visit(
        '/t/glim/tiempo/la-linea?grandparent=2&you=dad'
      )
      await appears('thread.person')
      await settled()

      expect([id('invited.title'), id('who.title')]).toEqual([null, null])
      expect(store.viewer()).toBe('dad')
      await vi.waitFor(() => expect(address()).toBe('/t/glim/tiempo/la-linea?grandparent=2'))
    })

    it('test_a_personal_link_read_at_the_start_outlives_the_invitation_leaving_the_address', async () => {
      rememberViewer('dad')
      const opened = `/t/glim/hilo?you=dad#${FAKE_SECRET}`
      // The app reads the link before its first navigation, and the layout then takes the
      // invitation out of the query: a navigation that keeps no fragment.
      const { appears, address, settled } = await visit(opened, [
        provideLinkAtStart(),
        // The address the page was opened at, for what reads it before anything navigates.
        {
          provide: MOCK_PLATFORM_LOCATION_CONFIG,
          useValue: { startUrl: `http://localhost${opened}` },
        },
      ])
      await appears('thread.person')
      await settled()

      await vi.waitFor(() => expect(address()).toBe('/t/glim/tiempo/la-linea'))
      expect(TestBed.inject(Location).path(true)).toBe('/t/glim/tiempo/la-linea')
      expect(TestBed.inject(KeptLink).of('glim')).toBe(FAKE_SECRET)
    })

    it('test_a_personal_link_that_nobody_read_leaves_the_address_with_the_invitation', async () => {
      rememberViewer('dad')
      const { appears, address, settled } = await visit(`/t/glim/hilo?you=dad#${FAKE_SECRET}`)
      await appears('thread.person')
      await settled()

      await vi.waitFor(() => expect(address()).toBe('/t/glim/tiempo/la-linea'))
      expect(TestBed.inject(KeptLink).of('glim')).toBeNull()
    })

    it('test_an_invitation_for_somebody_the_tree_does_not_serve_asks_the_plain_question', async () => {
      const first = await visit('/t/glim?you=zz-nobody-zz')
      await first.appears('who.person')
      await first.settled()

      expect(spokenText(first.id('who.title'))).toBe('¿Quién eres?')
      expect(first.id('invited.title')).toBeNull()
      expect(
        first.host.querySelector('[data-testid$="failed"], [data-testid$="unknown"]')
      ).toBeNull()
      await vi.waitFor(() => expect(first.address()).toBe('/t/glim'))
      expect(first.host.innerHTML).not.toContain('zz-nobody-zz')
      expect([first.store.viewer(), remembered()]).toEqual(['root', null])

      // A device that has a viewer has nothing to be asked.
      rememberViewer('mum')
      const known = await visit('/t/glim?you=zz-nobody-zz')
      await known.appears('cover.tree')
      await known.settled()
      expect([known.id('who.title'), known.id('invited.title')]).toEqual([null, null])
      await vi.waitFor(() => expect(known.address()).toBe('/t/glim'))
      expect(known.store.viewer()).toBe('mum')
    })

    it('test_an_invitation_never_names_a_hidden_living_person', async () => {
      policy('hidden')
      rememberViewer('dad')
      const { appears, id, press, host, store, settled } = await visit('/t/glim?you=root')
      await appears('invited.title')
      await settled()

      expect(spokenText(id('invited.title'))).toBe('¿Eres un familiar vivo?')
      expect(spokenText(id('invited.hidden'))).toBe(
        'Este árbol no muestra los nombres de las personas vivas. Quien te mandó el enlace te eligió en él.'
      )
      expect(spokenText(host)).not.toMatch(/Zelpha/)
      TestBed.inject(LanguageService).choose('en')
      await vi.waitFor(() =>
        expect(spokenText(id('invited.title'))).toBe('Are you a living relative?')
      )
      expect(spokenText(host)).not.toMatch(/Zelpha/)

      await press(id('invited.yes'))
      await appears('cover.tree')
      expect(store.viewer()).toBe('root')
    })

    it('test_an_invitation_names_a_living_person_when_the_tree_serves_the_name', async () => {
      policy('name_only')
      rememberViewer('dad')
      const { appears, id } = await visit('/t/glim?you=root')
      await appears('invited.title')

      expect(spokenText(id('invited.title'))).toBe('¿Eres Zelpha Glimworth?')
      expect(id('invited.hidden')).toBeNull()
    })

    it('test_a_first_visit_is_asked_about_the_root_too', async () => {
      const { appears, id, press, store, address } = await visit('/t/glim?you=root')
      await appears('invited.title')

      expect(spokenText(id('invited.title'))).toBe('¿Eres Zelpha Glimworth?')
      expect(remembered()).toBeNull()
      await press(id('invited.yes'))
      await appears('cover.tree')
      expect([store.viewer(), remembered()]).toEqual(['root', 'root'])
      await vi.waitFor(() => expect(address()).toBe('/t/glim'))
    })
    it('test_an_invitation_for_somebody_who_died_asks_the_plain_question', async () => {
      const first = await visit('/t/glim?you=grandpa')
      await first.appears('who.person')
      await first.settled()

      expect(spokenText(first.id('who.title'))).toBe('¿Quién eres?')
      expect([first.id('invited.title'), first.id('invited.hidden')]).toEqual([null, null])
      await vi.waitFor(() => expect(first.address()).toBe('/t/glim'))
      expect([first.store.viewer(), remembered()]).toEqual(['root', null])

      // A device that has a viewer has nothing to be asked.
      rememberViewer('mum')
      const known = await visit('/t/glim/tiempo/la-linea?you=grandpa')
      await known.appears('thread.person')
      await known.settled()
      expect([known.id('who.title'), known.id('invited.title')]).toEqual([null, null])
      await vi.waitFor(() => expect(known.address()).toBe('/t/glim/tiempo/la-linea'))
      expect(known.store.viewer()).toBe('mum')
    })

    it('test_somebody_who_died_without_a_name_is_never_asked_about_as_a_living_relative', async () => {
      const family = familyWithLiving('dad')
      Object.assign(
        family.persons.find(({ id }) => id === 'grandma')!,
        {
          ...{ displayName: '', givenName: '', surname: '' },
        }
      )
      server.snapshot = fictionalSnapshot(family)
      const { appears, id, settled, host } = await visit('/t/glim?you=grandma')
      await appears('who.person')
      await settled()

      expect(id('invited.title')).toBeNull()
      expect(spokenText(host)).not.toMatch(/familiar vivo/i)
    })

    it.each([
      ['/t/glim/tiempo/la-linea?you=dad&you=mum', '/t/glim/tiempo/la-linea'],
      [
        '/t/glim/tiempo/la-linea?grandparent=2&you=dad&you=dad',
        '/t/glim/tiempo/la-linea?grandparent=2',
      ],
      ['/t/glim/tiempo/la-linea?you=', '/t/glim/tiempo/la-linea'],
    ])(
      'test_a_key_written_twice_or_empty_is_no_invitation_and_leaves_the_address: %s',
      async (url, clean) => {
        const first = await visit(url)
        await first.appears('who.person')
        await first.settled()
        expect(first.id('invited.title')).toBeNull()
        await vi.waitFor(() => expect(first.address()).toBe(clean))
        expect(remembered()).toBeNull()

        rememberViewer('mum')
        const known = await visit(url)
        await known.appears('thread.person')
        await known.settled()
        expect([known.id('who.title'), known.id('invited.title')]).toEqual([null, null])
        await vi.waitFor(() => expect(known.address()).toBe(clean))
        expect(known.store.viewer()).toBe('mum')
      }
    )

    it('test_an_invitation_waits_in_the_address_while_a_saved_copy_waits_for_the_server', async () => {
      // The copy of this device is from before the invited was in the tree.
      const older = fictionalFamily()
      older.persons = older.persons.filter(({ id }) => id !== 'halfSister')
      older.parentLinks = older.parentLinks.filter(({ childId }) => childId !== 'halfSister')
      cache.entries.set('glim', {
        slug: 'glim',
        etag: '"0"',
        version: fictionalSnapshot(older).v,
        savedAt: '2026-01-01T00:00:00Z',
        snapshot: fictionalSnapshot(older),
      })
      server.snapshot = fictionalSnapshot(familyWithLiving('halfSister'))
      let answer!: () => void
      const serverAnswers = new Promise<void>((resolve) => (answer = resolve))
      vi.mocked(fetch).mockImplementation(async (input, init) => {
        if (String(input).endsWith('/snapshot')) await serverAnswers
        return server.fetch(input, init)
      })
      rememberViewer('mum')

      const { appears, id, settled, address, store, press } = await visit(
        '/t/glim/tiempo/la-linea?you=halfSister'
      )
      await appears('thread.person')
      await settled()
      // The saved tree has nobody to ask about: its pages are shown, and the key is kept.
      expect([store.fromCache(), id('invited.title')]).toEqual([true, null])
      expect(address()).toBe('/t/glim/tiempo/la-linea?you=halfSister')

      answer()
      await appears('invited.title')
      expect(spokenText(id('invited.title'))).toBe('¿Eres Ombria Glimworth?')
      expect([store.fromCache(), store.viewer()]).toEqual([false, 'mum'])
      expect(address()).toBe('/t/glim/tiempo/la-linea?you=halfSister')

      await press(id('invited.yes'))
      await appears('thread.person')
      expect(store.viewer()).toBe('halfSister')
      await vi.waitFor(() => expect(address()).toBe('/t/glim/tiempo/la-linea'))
    })

    it('test_an_invitation_at_the_page_of_the_question_lands_on_the_cover', async () => {
      const { appears, id, press, address, store, settled } = await visit(
        '/t/glim/quien-soy?you=dad'
      )
      await appears('invited.title')
      await press(id('invited.yes'))
      await appears('cover.tree')
      await settled()

      await vi.waitFor(() => expect(address()).toBe('/t/glim'))
      expect([id('who.title'), store.viewer()]).toEqual([null, 'dad'])
    })

    it('test_while_the_invited_person_loads_there_is_one_thing_on_screen_and_no_switches', async () => {
      // A worker that keeps the names it is asked for until the test lets them go.
      const held: (() => void)[] = []
      class SlowNames extends FakeTreeWorker {
        override postMessage(message: TreeWorkerRequest): void {
          const send = () => super.postMessage(message)
          if (message.type === 'query' && message.query.kind === 'persons') held.push(send)
          else send()
        }
      }
      vi.stubGlobal('Worker', SlowNames)
      server.snapshot = fictionalSnapshot(familyWithLiving('dad'))
      const { appears, id, host } = await visit('/t/glim?you=dad')
      await appears('invited.loading')

      // The question is not there yet: the language and the theme come with it, not before.
      expect(host.querySelector('app-preferences')).toBeNull()
      expect([id('invited.title'), id('invited.yes'), id('who.title')]).toEqual([null, null, null])
      expect(host.querySelectorAll('button')).toHaveLength(0)

      expect(held.length).toBeGreaterThan(0)
      for (const send of held.splice(0)) send()
      await appears('invited.title')
      expect(host.querySelector('app-preferences')).not.toBeNull()
      expect(id('invited.loading')).toBeNull()
    })

    it('test_the_invited_question_can_change_language_and_theme', async () => {
      const { appears, id, press } = await visit('/t/glim?you=dad')
      await appears('invited.title')

      await press(id('who.language.en'))
      await vi.waitFor(() =>
        expect(spokenText(id('invited.title'))).toBe('Are you Krellan Glimworth?')
      )
      await press(id('who.theme.dark'))
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
      expect(remembered()).toBeNull()
    })
  })
})
