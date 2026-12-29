import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { redactLiving } from '@monkiroots/shared'
import { installFakeDialog } from '../../../testing/fake-dialog'
import { FakeBrowserTabs } from '../../../testing/fake-tree-lock-channel'
import { FakeTreeServer, PASSPHRASE } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { settledTree } from '../../../testing/settled-tree'
import { spokenText } from '../../../testing/spoken-text'
import { rememberViewer } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { LanguageService } from '../../core/i18n/language.service'
import { EntryText } from '../../core/navigation/entry_text'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TREE_LOCK_CHANNEL } from '../../core/tree/tree_lock_channel'
import { TreeStore } from '../../core/tree/tree.store'
import { viewerStorageKey } from '../../core/tree/viewer.storage'
import { NOBODY_CHOSEN } from '../../domain/tree/viewer_choice'

describe('who am I, before any page', () => {
  let server: FakeTreeServer
  let cache: MemorySnapshotCache
  let tabs: FakeBrowserTabs

  async function visit(url = '/t/glim') {
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(appRoutes(false), withComponentInputBinding()),
        { provide: SNAPSHOT_CACHE, useValue: cache },
        { provide: TREE_LOCK_CHANNEL, useValue: tabs.newTab() },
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
  const policy = (living: 'hidden' | 'name_only') => {
    server.snapshot = fictionalSnapshot(redactLiving(fictionalFamily(), living))
  }

  beforeEach(() => {
    localStorage.clear()
    installFakeDialog()
    server = new FakeTreeServer()
    server.unlocked = true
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
    ['/t/glim/hilo', 'thread.person'],
    ['/t/glim/persona/dad', 'person.header'],
    ['/t/glim/buscar', 'search.surnames'],
  ])('test_a_first_visit_is_asked_who_it_is_before_any_page: %s', async (url, page) => {
    const { appears, id, all, address, settled, host, store } = await visit(url)
    await appears('who.person')
    await settled()

    expect(spokenText(id('who.title'))).toBe('¿Quién eres?')
    expect(host.querySelectorAll('h1')).toHaveLength(1)
    // Nobody is marked as chosen yet: the root is one more to choose.
    expect(all('who.person').map(spokenText).slice(0, 2)).toEqual([
      'Zelpha Glimworth tú Soy yo',
      'Krellan Glimworth n. 1950 · tu padre Soy yo',
    ])
    expect(all('who.person')).toHaveLength(12)
    expect(spokenText(id('who.notNow'))).toBe('Ahora no')
    expect(spokenText(id('who.outside'))).toBe(
      '¿No estás en el árbol? Elige por ahora a tu madre, a tu padre o a uno de tus abuelos y verás su lado de la familia.'
    )
    // Nothing of the page that was asked for, nor a way around the question.
    expect([id(page), id('nav'), id('viewer.notice'), id('back')]).toEqual([null, null, null, null])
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
    expect(spokenText(id('who.outside'))).toBe(
      'Not in the tree? Choose your mother, your father or a grandparent for now and you will see their side of the family.'
    )
  })

  it.each([
    ['/t/glim', '/t/glim', 'cover.tree'],
    [
      '/t/glim/thread?grandparent=3&ranking=documented',
      '/t/glim/hilo?grandparent=3&ranking=documented',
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
    expect(spokenText(id('viewer.notice'))).toContain('Ves el árbol como Krellan Glimworth')
    expect(id('nav')).not.toBeNull()
  })

  it('test_somebody_found_by_their_name_is_chosen_and_the_name_stays_nowhere', async () => {
    const { appears, id, all, press, host, address, store } = await visit('/t/glim/buscar')
    await appears('who.person')
    const field = host.querySelector<HTMLInputElement>('[data-testid="search.field"] input')!
    field.value = 'zorvan'
    field.dispatchEvent(new Event('input'))
    await vi.waitFor(() => expect(all('who.person').map(spokenText)).toHaveLength(1))
    await vi.waitFor(() => expect(TestBed.inject(EntryText).isHeld()).toBe(true))
    await press(all('who.person')[0])
    await appears('search.surnames')

    expect(store.viewer()).toBe('myth')
    expect(address()).toBe('/t/glim/buscar')
    // The search of the page starts empty: what was typed belonged to the question.
    expect(TestBed.inject(EntryText).isHeld()).toBe(false)
    expect(id('search.count')?.textContent?.trim()).toBe('')
  })

  it('test_a_remembered_viewer_is_not_asked', async () => {
    rememberViewer('dad')
    const { appears, id, settled, store } = await visit()
    await appears('cover.tree')
    await settled()

    expect([id('who.title'), id('invited.title')]).toEqual([null, null])
    expect(store.viewer()).toBe('dad')
    expect(spokenText(id('viewer.notice'))).toContain('Krellan Glimworth')
    expect(remembered()).toBe('dad')
  })

  it('test_not_now_keeps_the_root_and_is_not_asked_again', async () => {
    const first = await visit('/t/glim/hilo')
    await first.appears('who.notNow')
    await first.press(first.id('who.notNow'))
    await first.appears('thread.person')

    expect([first.store.viewer(), remembered()]).toEqual(['root', NOBODY_CHOSEN])
    expect([first.id('who.title'), first.id('viewer.notice')]).toEqual([null, null])
    expect(first.address()).toBe('/t/glim/hilo')

    const later = await visit()
    await later.appears('cover.tree')
    await later.settled()
    expect(later.id('who.title')).toBeNull()
    expect(later.store.viewer()).toBe('root')
    // The way back to the question is where it was.
    later.id('nav.more')!.click()
    await later.appears('viewer.choice')
    expect(spokenText(later.id('viewer.choice'))).toBe('Ves el árbol como Zelpha Glimworth Cambiar')
    await later.press(later.id('viewer.choice')!.querySelector('a'))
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
    const { appears, id, press, enter } = await visit()
    await appears('cover.tree')
    id('nav.more')!.click()
    await appears('more.close')
    await press(id('more.close'))
    await appears('unlock.name')

    expect(remembered()).toBeNull()
    await enter(PASSPHRASE)
    await appears('who.person')
    expect(id('cover.tree')).toBeNull()
  })

  describe('an invitation', () => {
    it('test_an_invitation_asks_before_it_changes_the_viewer', async () => {
      const { appears, id, press, address, store, host } = await visit('/t/glim/hilo?you=dad')
      await appears('invited.title')

      expect(spokenText(id('invited.title'))).toBe('¿Eres Krellan Glimworth?')
      expect(document.activeElement).toBe(id('invited.title'))
      expect(spokenText(id('invited.yes'))).toBe('Soy yo')
      expect(spokenText(id('invited.no'))).toBe('Soy otra persona')
      expect(host.querySelectorAll('button')).toHaveLength(2)
      expect([id('invited.hidden'), id('who.title'), id('nav'), id('thread.person')]).toEqual([
        null,
        null,
        null,
        null,
      ])
      expect([store.viewer(), remembered()]).toEqual(['root', null])
      expect(address()).toBe('/t/glim/hilo?you=dad')

      await press(id('invited.yes'))
      await appears('thread.person')
      expect([store.viewer(), remembered()]).toEqual(['dad', 'dad'])
      await vi.waitFor(() => expect(address()).toBe('/t/glim/hilo'))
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
        '/t/glim/hilo?grandparent=2&you=dad'
      )
      await appears('thread.person')
      await settled()

      expect([id('invited.title'), id('who.title')]).toEqual([null, null])
      expect(store.viewer()).toBe('dad')
      await vi.waitFor(() => expect(address()).toBe('/t/glim/hilo?grandparent=2'))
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
  })
})
