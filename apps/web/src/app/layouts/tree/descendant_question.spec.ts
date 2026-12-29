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
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TREE_LOCK_CHANNEL } from '../../core/tree/tree_lock_channel'
import { TreeStore } from '../../core/tree/tree.store'
import { viewerStorageKey } from '../../core/tree/viewer.storage'
import { DEVICE_VIEWER_ID } from '../../domain/tree/device_only_person'
import { rememberedDescendant } from '../../domain/tree/remembered_viewer'

describe('somebody the tree does not have, before any page', () => {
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
    /** "I am not in the tree", then somebody of it. */
    const outsideOf = async (name: string) => {
      await appears('who.person')
      await press(id('who.outside'))
      await appears('outsider.title')
      await press(person(name))
      await appears('outsider.relation')
    }
    return {
      ...{ harness, host, all, id, appears, press, person, address, store, settled, enter },
      outsideOf,
    }
  }

  const remembered = () => localStorage.getItem(viewerStorageKey('glim'))
  const policy = (living: 'hidden' | 'name_only') => {
    server.snapshot = fictionalSnapshot(redactLiving(fictionalFamily(), living))
  }
  const asGrandchildOfGrandpa = rememberedDescendant({ personId: 'grandpa', steps: 2 })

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

  describe('"I am not in the tree"', () => {
    it('test_somebody_who_is_not_in_the_tree_is_asked_for_a_person_of_it_and_nothing_else', async () => {
      const { appears, id, all, press, host, store, address, settled } = await visit()
      await appears('who.person')
      await press(id('who.outside'))
      await appears('outsider.title')
      await settled()

      expect(spokenText(id('outsider.title'))).toBe('¿Quién de tu familia está en el árbol?')
      expect(document.activeElement).toBe(id('outsider.title'))
      expect(host.querySelectorAll('h1')).toHaveLength(1)
      // The same closest family and the same search, with another thing to say of each.
      // Nobody answered yet: it is the family of the root, and no row says what it is "to you".
      expect(spokenText(id('who.nearest'))).toBe('La familia más cercana de Zelpha Glimworth')
      expect(all('who.person')).toHaveLength(12)
      expect(spokenText(all('who.person')[1])).toBe('Krellan Glimworth n. 1950 Es esta persona')
      expect(host.querySelectorAll('input')).toHaveLength(1)
      expect(spokenText(id('who.notNow'))).toBe('Ahora no')
      expect([id('who.title'), id('nav'), id('cover.tree')]).toEqual([null, null, null])
      expect([store.viewer(), remembered(), address()]).toEqual(['root', null, '/t/glim'])

      await press(id('outsider.back'))
      await appears('who.title')
      expect(document.activeElement).toBe(id('who.title'))
      expect(id('outsider.title')).toBeNull()
    })

    it('test_a_grandchild_of_somebody_in_the_tree_sees_it_from_themselves', async () => {
      const { appears, id, press, host, store, address, outsideOf } = await visit('/t/glim/hilo')
      await outsideOf('Íñigo')

      expect(spokenText(id('outsider.relation'))).toBe('¿Qué es Íñigo Glimworth para ti?')
      expect(document.activeElement).toBe(id('outsider.relation'))
      expect([1, 2, 3].map((steps) => spokenText(id(`outsider.is.${steps}`)))).toEqual([
        ...['Es mi padre', 'Es mi abuelo', 'Es mi bisabuelo'],
      ])
      // Nothing to type, and nothing changed yet.
      expect(host.querySelectorAll('input, textarea, select')).toHaveLength(0)
      expect([store.viewer(), remembered()]).toEqual(['root', null])

      await press(id('outsider.is.2'))
      await appears('thread.person')

      expect([store.viewer(), store.descendantViewer()]).toEqual([
        DEVICE_VIEWER_ID,
        { personId: 'grandpa', steps: 2 },
      ])
      expect(remembered()).toBe(asGrandchildOfGrandpa)
      expect(address()).toBe('/t/glim/hilo')
      expect(spokenText(id('viewer.notice'))).toContain(
        'Ves el árbol como descendiente de Íñigo Glimworth'
      )
      expect([id('who.title'), id('outsider.relation')]).toEqual([null, null])
    })

    it.each([
      ['Zelpha', ['Es mi madre', 'Es mi abuela', 'Es mi bisabuela']],
      ['Krellan', ['Es mi padre', 'Es mi abuelo', 'Es mi bisabuelo']],
    ])('test_what_the_person_is_follows_their_gender: %s', async (name, words) => {
      const { id, outsideOf } = await visit()
      await outsideOf(name)

      expect([1, 2, 3].map((steps) => spokenText(id(`outsider.is.${steps}`)))).toEqual(words)
    })

    it('test_a_person_without_a_gender_gets_both_words_and_english_has_its_own', async () => {
      const family = fictionalFamily()
      family.persons.find(({ id }) => id === 'dad')!.gender = 'unknown'
      server.snapshot = fictionalSnapshot(family)
      const { id, outsideOf, press, appears, harness } = await visit()
      await outsideOf('Krellan')

      expect(spokenText(id('outsider.is.2'))).toBe('Es mi abuela o mi abuelo')
      TestBed.inject(LanguageService).choose('en')
      await harness.fixture.whenStable()
      await vi.waitFor(() =>
        expect(spokenText(id('outsider.relation'))).toBe('What is Krellan Glimworth to you?')
      )
      expect(spokenText(id('outsider.is.1'))).toBe('My mother or my father')

      await press(id('outsider.other'))
      await appears('outsider.title')
      expect(spokenText(id('outsider.title'))).toBe('Who of your family is in the tree?')
      expect(document.activeElement).toBe(id('outsider.title'))
    })

    it('test_a_hidden_living_person_is_chosen_without_a_name', async () => {
      policy('hidden')
      const { id, all, press, appears, host, store } = await visit()
      await appears('who.person')
      await press(id('who.outside'))
      await appears('outsider.title')
      await press(all('who.person')[0])
      await appears('outsider.relation')

      expect(spokenText(id('outsider.relation'))).toBe('¿Qué es esa persona para ti?')
      expect(spokenText(host)).not.toMatch(/Zelpha/)
      await press(id('outsider.is.1'))
      await appears('cover.tree')
      expect(store.descendantViewer()).toEqual({ personId: 'root', steps: 1 })
      expect(spokenText(id('viewer.notice'))).toContain(
        'Ves el árbol como descendiente de un familiar vivo'
      )
      expect(spokenText(host)).not.toMatch(/Zelpha/)
    })

    it('test_a_device_only_viewer_is_not_asked_again_and_not_now_is_still_an_answer', async () => {
      localStorage.setItem(viewerStorageKey('glim'), asGrandchildOfGrandpa)
      const again = await visit()
      await again.appears('cover.tree')
      await again.settled()
      expect([again.id('who.title'), again.id('outsider.title')]).toEqual([null, null])
      expect(again.store.viewer()).toBe(DEVICE_VIEWER_ID)

      localStorage.clear()
      const first = await visit()
      await first.appears('who.person')
      await first.press(first.id('who.outside'))
      await first.appears('outsider.title')
      await first.press(first.id('who.notNow'))
      await first.appears('cover.tree')
      expect([first.store.viewer(), remembered()]).toEqual(['root', ''])
    })

    it('test_a_new_version_without_the_chosen_person_asks_again', async () => {
      localStorage.setItem(viewerStorageKey('glim'), asGrandchildOfGrandpa)
      const { appears, id, store, settled } = await visit()
      await appears('cover.tree')

      const family = fictionalFamily()
      family.persons = family.persons.filter((person) => person.id !== 'grandpa')
      server.snapshot = fictionalSnapshot(family)
      await store.refresh()
      await appears('who.person')
      await settled()

      expect(spokenText(id('who.title'))).toBe('¿Quién eres?')
      expect([id('cover.tree'), id('viewer.notice')]).toEqual([null, null])
      expect(store.viewer()).toBe('root')
    })

    it('test_who_am_i_takes_somebody_who_is_not_in_the_tree_too', async () => {
      rememberViewer('mum')
      const { appears, id, press, person, store, address } = await visit('/t/glim/quien-soy')
      await appears('who.person')
      expect(spokenText(id('who.title'))).toBe('¿Quién soy?')
      await press(id('who.outside'))
      await appears('outsider.title')
      await press(person('Krellan'))
      await appears('outsider.relation')
      await press(id('outsider.is.1'))
      await appears('cover.tree')

      expect(address()).toBe('/t/glim')
      expect(store.descendantViewer()).toEqual({ personId: 'dad', steps: 1 })
      expect(remembered()).toBe(rememberedDescendant({ personId: 'dad', steps: 1 }))
    })
  })

  describe('what the tree does not know of such a viewer', () => {
    const ONE_SIDE =
      'Este árbol solo conoce a la familia de Íñigo Glimworth. El otro lado de tu familia no está aquí.'

    it('test_the_cover_says_that_only_one_side_is_known', async () => {
      rememberViewer(asGrandchildOfGrandpa)
      const { appears, id, all, settled } = await visit()
      await appears('cover.ancestors')
      await settled()

      expect(spokenText(id('viewer.notice'))).toContain(
        'Ves el árbol como descendiente de Íñigo Glimworth'
      )
      // Once, as a line of text and not as something that went wrong.
      expect(all('viewer.oneSide')).toHaveLength(1)
      expect(spokenText(id('viewer.oneSide'))).toBe(ONE_SIDE)
      expect(id('viewer.oneSide')!.tagName).toBe('P')
      expect(id('viewer.oneSide')!.closest('[role="alert"], [role="status"]')).toBeNull()
      expect(id('cover.failed')).toBeNull()
    })

    it('test_the_cover_of_somebody_of_the_tree_says_nothing_about_sides', async () => {
      rememberViewer('dad')
      const { appears, id, settled } = await visit()
      await appears('cover.ancestors')
      await settled()

      expect(id('viewer.oneSide')).toBeNull()
    })

    it('test_the_fan_says_it_once_and_asks_nobody_to_fill_the_empty_half', async () => {
      rememberViewer(asGrandchildOfGrandpa)
      const { appears, id, all, host, settled } = await visit('/t/glim/abanico')
      await appears('fan.known')
      await settled()

      expect(all('viewer.oneSide')).toHaveLength(1)
      expect(spokenText(id('viewer.oneSide'))).toBe(ONE_SIDE)
      expect([id('fan.empty'), id('fan.failed'), id('fan.unknown')]).toEqual([null, null, null])
      expect(spokenText(host)).not.toMatch(/pista|cuéntasela|añad|agrega|falta/i)
    })

    it('test_the_fan_of_somebody_else_says_nothing_about_the_sides_of_the_viewer', async () => {
      rememberViewer(asGrandchildOfGrandpa)
      const { appears, id, settled } = await visit('/t/glim/abanico/dad')
      await appears('fan.known')
      await settled()

      expect(id('fan.centre')).not.toBeNull()
      expect(id('viewer.oneSide')).toBeNull()
    })

    it('test_the_name_of_a_hidden_living_ancestor_stays_hidden_there', async () => {
      policy('hidden')
      rememberViewer(rememberedDescendant({ personId: 'root', steps: 1 }))
      const { appears, id, settled } = await visit()
      await appears('cover.ancestors')
      await settled()

      expect(spokenText(id('viewer.oneSide'))).toBe(
        'Este árbol solo conoce a la familia de un familiar vivo. El otro lado de tu familia no está aquí.'
      )
    })
  })

  describe('an invitation for a descendant', () => {
    it('test_an_invitation_for_a_grandchild_asks_before_it_changes_the_viewer', async () => {
      const { appears, id, press, address, store, host, settled } = await visit(
        '/t/glim/hilo?ancestor=grandpa&generations=2'
      )
      await appears('invited.title')
      await settled()

      expect(spokenText(id('invited.title'))).toBe('¿Eres nieto o nieta de Íñigo Glimworth?')
      expect(document.activeElement).toBe(id('invited.title'))
      expect(spokenText(id('invited.yes'))).toBe('Soy yo')
      expect(spokenText(id('invited.no'))).toBe('Soy otra persona')
      // Two answers, and the language and the theme below them as in every question.
      const buttons = [...host.querySelectorAll('button')]
      expect(buttons.filter((button) => !button.closest('app-preferences'))).toHaveLength(2)
      expect(buttons.at(-1)!.closest('app-preferences')).not.toBeNull()
      expect([id('invited.hidden'), id('who.title'), id('nav'), id('thread.person')]).toEqual([
        ...[null, null, null, null],
      ])
      expect([store.viewer(), remembered()]).toEqual(['root', null])
      expect(address()).toBe('/t/glim/hilo?ancestor=grandpa&generations=2')

      await press(id('invited.yes'))
      await appears('thread.person')
      expect([store.viewer(), remembered()]).toEqual([DEVICE_VIEWER_ID, asGrandchildOfGrandpa])
      await vi.waitFor(() => expect(address()).toBe('/t/glim/hilo'))
      expect(id('invited.title')).toBeNull()
    })

    it.each([
      [
        '/t/glim?ancestor=dad',
        '¿Eres hijo o hija de Krellan Glimworth?',
        'Are you a child of Krellan Glimworth?',
      ],
      [
        '/t/glim?ancestor=dad&generations=3',
        '¿Eres bisnieto o bisnieta de Krellan Glimworth?',
        'Are you a great-grandchild of Krellan Glimworth?',
      ],
    ])('test_every_distance_has_its_question_in_both_languages: %s', async (url, es, en) => {
      const { appears, id, harness } = await visit(url)
      await appears('invited.title')

      expect(spokenText(id('invited.title'))).toBe(es)
      TestBed.inject(LanguageService).choose('en')
      await harness.fixture.whenStable()
      await vi.waitFor(() => expect(spokenText(id('invited.title'))).toBe(en))
    })

    it.each(['0', '4', '2.5', 'two', ''])(
      'test_an_invitation_with_a_distance_that_is_not_allowed_asks_the_plain_question: %j',
      async (generations) => {
        const { appears, id, settled, store } = await visit(
          `/t/glim?ancestor=dad&generations=${generations}`
        )
        await appears('who.person')
        await settled()

        expect(spokenText(id('who.title'))).toBe('¿Quién eres?')
        expect(id('invited.title')).toBeNull()
        expect([store.viewer(), remembered()]).toEqual(['root', null])
      }
    )

    it('test_an_invitation_for_a_descendant_of_somebody_the_tree_does_not_serve_asks_the_plain_question', async () => {
      const first = await visit('/t/glim?ancestor=zz-nobody-zz&generations=2')
      await first.appears('who.person')
      await first.settled()

      expect(spokenText(first.id('who.title'))).toBe('¿Quién eres?')
      expect(first.id('invited.title')).toBeNull()
      expect(
        first.host.querySelector('[data-testid$="failed"], [data-testid$="unknown"]')
      ).toBeNull()
      await vi.waitFor(() => expect(first.address()).toBe('/t/glim'))
      expect(first.host.innerHTML).not.toContain('zz-nobody-zz')

      rememberViewer('mum')
      const known = await visit('/t/glim?ancestor=zz-nobody-zz')
      await known.appears('cover.tree')
      await known.settled()
      expect([known.id('who.title'), known.id('invited.title')]).toEqual([null, null])
      await vi.waitFor(() => expect(known.address()).toBe('/t/glim'))
      expect(known.store.viewer()).toBe('mum')
    })

    it('test_a_descendant_of_a_hidden_living_person_is_asked_without_a_name', async () => {
      policy('hidden')
      rememberViewer('dad')
      const { appears, id, press, host, store, settled } = await visit('/t/glim?ancestor=root')
      await appears('invited.title')
      await settled()

      expect(spokenText(id('invited.title'))).toBe('¿Eres hijo o hija de un familiar vivo?')
      expect(spokenText(id('invited.hidden'))).toBe(
        'Este árbol no muestra los nombres de las personas vivas. Quien te mandó el enlace eligió a esa persona en él.'
      )
      expect(spokenText(host)).not.toMatch(/Zelpha/)
      TestBed.inject(LanguageService).choose('en')
      await vi.waitFor(() =>
        expect(spokenText(id('invited.title'))).toBe('Are you a child of a living relative?')
      )
      expect(spokenText(host)).not.toMatch(/Zelpha/)

      await press(id('invited.yes'))
      await appears('cover.tree')
      expect(store.descendantViewer()).toEqual({ personId: 'root', steps: 1 })
      expect(spokenText(host)).not.toMatch(/Zelpha/)
    })

    it('test_a_descendant_of_a_living_person_is_asked_by_name_when_the_tree_serves_it', async () => {
      policy('name_only')
      const { appears, id } = await visit('/t/glim?ancestor=root&generations=2')
      await appears('invited.title')

      expect(spokenText(id('invited.title'))).toBe('¿Eres nieto o nieta de Zelpha Glimworth?')
      expect(id('invited.hidden')).toBeNull()
    })

    it('test_somebody_else_keeps_the_viewer_of_the_device_and_the_link_is_not_asked_again', async () => {
      rememberViewer('mum')
      const { appears, id, press, address, store } = await visit('/t/glim?ancestor=dad')
      await appears('invited.title')
      expect(id('cover.tree')).toBeNull()

      await press(id('invited.no'))
      await appears('cover.tree')
      expect([store.viewer(), remembered()]).toEqual(['mum', 'mum'])
      expect(address()).toBe('/t/glim')
    })

    it('test_an_invitation_for_what_the_device_already_is_goes_straight_on', async () => {
      localStorage.setItem(viewerStorageKey('glim'), asGrandchildOfGrandpa)
      const { appears, id, address, store, settled } = await visit(
        '/t/glim/hilo?grandparent=2&ancestor=grandpa&generations=2'
      )
      await appears('thread.person')
      await settled()

      expect([id('invited.title'), id('who.title')]).toEqual([null, null])
      expect(store.viewer()).toBe(DEVICE_VIEWER_ID)
      await vi.waitFor(() => expect(address()).toBe('/t/glim/hilo?grandparent=2'))
    })

    it('test_an_invitation_for_a_descendant_waits_for_the_passphrase', async () => {
      server.unlocked = false
      const { appears, id, press, address, enter, store, host } = await visit(
        '/t/glim/person/grandpa?ancestor=dad&generations=2'
      )
      await appears('unlock.name')
      expect(address()).toBe('/t/glim/persona/grandpa?ancestor=dad&generations=2')
      expect(spokenText(host)).not.toMatch(/Krellan|Eres/)

      await enter(PASSPHRASE)
      await appears('invited.title')
      expect(spokenText(id('invited.title'))).toBe('¿Eres nieto o nieta de Krellan Glimworth?')
      await press(id('invited.yes'))
      await appears('person.header')
      expect(store.descendantViewer()).toEqual({ personId: 'dad', steps: 2 })
      await vi.waitFor(() => expect(address()).toBe('/t/glim/persona/grandpa'))
    })
  })
})
