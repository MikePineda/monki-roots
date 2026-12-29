import { NOBODY_CHOSEN } from '../../domain/tree/viewer_choice'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { redactLiving } from '@monkiroots/shared'
import { below } from '../../../testing/descendants-of'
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
    /** What a person of the tree can be to whoever asks, as the list offers it. */
    const answers = () =>
      [...host.querySelectorAll<HTMLElement>('[data-testid^="outsider.is."]')].map(spokenText)
    return {
      ...{ harness, host, all, id, appears, press, person, address, store, settled, enter },
      ...{ outsideOf, answers },
    }
  }

  const remembered = () => localStorage.getItem(viewerStorageKey('glim'))
  /** Who looks, as the top line of every page says it. */
  const whoLooks = (id: (name: string) => HTMLElement | null) => spokenText(id('topLine.who'))
  const policy = (living: 'hidden' | 'name_only') => {
    server.snapshot = fictionalSnapshot(redactLiving(fictionalFamily(), living))
  }
  /** "He is my grandfather: my mother's father", and nobody else of the tree. */
  const asGrandchildOfGrandpa = rememberedDescendant(below('grandpa', 2))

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

    it('test_a_grandchild_says_through_whom_and_sees_the_tree_from_themselves', async () => {
      const { appears, id, press, host, store, address, outsideOf, answers } =
        await visit('/t/glim/tiempo/la-linea')
      await outsideOf('Íñigo')

      expect(spokenText(id('outsider.relation'))).toBe('¿Qué es Íñigo Glimworth para ti?')
      expect(document.activeElement).toBe(id('outsider.relation'))
      // One press says the whole way up: no relative in between is left to guess.
      expect(answers()).toEqual([
        'Es mi papá',
        'Es mi abuelo: el papá de mi mamá',
        'Es mi abuelo: el papá de mi papá',
        'Es mi bisabuelo: el papá de la mamá de mi mamá',
        'Es mi bisabuelo: el papá del papá de mi mamá',
        'Es mi bisabuelo: el papá de la mamá de mi papá',
        'Es mi bisabuelo: el papá del papá de mi papá',
      ])
      // Nothing to type, and nothing changed yet.
      expect(host.querySelectorAll('input, textarea, select')).toHaveLength(0)
      expect([store.viewer(), remembered()]).toEqual(['root', null])

      await press(id('outsider.is.mf'))
      await appears('outsider.partner')
      // The tree has his wife too: whether she is the grandmother is asked, never assumed.
      expect([store.viewer(), remembered()]).toEqual(['root', null])
      await press(id('outsider.partner.none'))
      await appears('thread.person')

      expect([store.viewer(), store.descendantViewer()]).toEqual([
        DEVICE_VIEWER_ID,
        { personId: 'grandpa', line: ['mother', 'father'], partnerId: null },
      ])
      expect(remembered()).toBe(asGrandchildOfGrandpa)
      expect(address()).toBe('/t/glim/tiempo/la-linea')
      await vi.waitFor(() =>
        expect(whoLooks(id)).toContain('Tú eres Nieto o nieta de Íñigo Glimworth')
      )
      expect([id('who.title'), id('outsider.relation'), id('outsider.partner')]).toEqual([
        ...[null, null, null],
      ])
    })

    it('test_the_other_ancestor_the_tree_has_beside_the_person_is_asked_about', async () => {
      const { appears, id, all, press, host, store, outsideOf } = await visit()
      await outsideOf('Íñigo')
      await press(id('outsider.is.ff'))
      await appears('outsider.partner')

      expect(spokenText(id('outsider.partner'))).toBe('¿Y de quién más desciendes?')
      expect(document.activeElement).toBe(id('outsider.partner'))
      expect(host.querySelectorAll('h1')).toHaveLength(1)
      expect(spokenText(host)).toContain(
        'Dinos si también desciendes de alguien que el árbol tiene junto a Íñigo Glimworth.'
      )
      expect(
        [...host.querySelectorAll('[data-testid^="outsider.partner."]')].map(spokenText)
      ).toEqual(['También de Brisella Skrindle', 'Solo de Íñigo Glimworth'])
      expect(all('outsider.partner.0')).toHaveLength(1)

      // Back to what he is, and the answer can be another.
      await press(id('outsider.line'))
      await appears('outsider.relation')
      expect(document.activeElement).toBe(id('outsider.relation'))
      await press(id('outsider.is.ff'))
      await appears('outsider.partner')
      await press(id('outsider.partner.0'))
      await appears('cover.tree')

      expect(store.descendantViewer()).toEqual({
        ...{ personId: 'grandpa', line: ['father', 'father'], partnerId: 'grandma' },
      })
      expect(remembered()).toBe(
        rememberedDescendant({ ...below('grandpa', 2, 'grandma'), line: ['father', 'father'] })
      )
      await vi.waitFor(() =>
        expect(whoLooks(id)).toContain(
          'Tú eres Nieto o nieta de Íñigo Glimworth y de Brisella Skrindle'
        )
      )
    })

    it('test_somebody_with_nobody_beside_them_in_the_tree_is_one_press', async () => {
      const { appears, id, press, store, outsideOf } = await visit()
      await outsideOf('Quimbo')
      await press(id('outsider.is.fff'))
      await appears('cover.tree')

      expect(id('outsider.partner')).toBeNull()
      expect(store.descendantViewer()).toEqual({
        ...{ personId: 'founder', line: ['father', 'father', 'father'], partnerId: null },
      })
    })

    it.each([
      [
        'Brisella',
        'Es mi mamá',
        'Es mi abuela: la mamá de mi papá',
        'Es mi bisabuela: la mamá del papá de mi papá',
      ],
      [
        'Krellan',
        'Es mi papá',
        'Es mi abuelo: el papá de mi papá',
        'Es mi bisabuelo: el papá del papá de mi papá',
      ],
    ])(
      'test_what_the_person_can_be_follows_their_gender: %s',
      async (name, parent, grandparent, greatGrandparent) => {
        const { outsideOf, answers } = await visit()
        await outsideOf(name)

        expect(answers()).toHaveLength(7)
        expect([answers()[0], answers()[2], answers()[6]]).toEqual([
          ...[parent, grandparent, greatGrandparent],
        ])
      }
    )

    it('test_a_person_without_a_gender_is_said_to_be_a_mother_or_a_father_by_whoever_asks', async () => {
      const family = fictionalFamily()
      family.persons.find(({ id }) => id === 'dad')!.gender = 'unknown'
      server.snapshot = fictionalSnapshot(family)
      const { id, outsideOf, press, appears, harness, answers, store, person } = await visit()
      await outsideOf('Krellan')

      // Every line twice: once ending in a mother, once in a father.
      expect(answers()).toHaveLength(14)
      expect(answers().slice(0, 4)).toEqual([
        'Es mi mamá',
        'Es mi papá',
        'Es mi abuela: la mamá de mi mamá',
        'Es mi abuelo: el papá de mi mamá',
      ])
      TestBed.inject(LanguageService).choose('en')
      await harness.fixture.whenStable()
      await vi.waitFor(() =>
        expect(spokenText(id('outsider.relation'))).toBe('What is Krellan Glimworth to you?')
      )
      expect(answers().slice(0, 3)).toEqual([
        'She is my mother',
        'He is my father',
        "She is my grandmother: my mother's mother",
      ])

      await press(id('outsider.other'))
      await appears('outsider.title')
      expect(spokenText(id('outsider.title'))).toBe('Who of your family is in the tree?')
      expect(document.activeElement).toBe(id('outsider.title'))

      await press(person('Krellan'))
      await appears('outsider.relation')
      await press(id('outsider.is.m'))
      await appears('outsider.partner')
      await press(id('outsider.partner.none'))
      await appears('cover.tree')
      expect(store.descendantViewer()).toEqual({
        ...{ personId: 'dad', line: ['mother'], partnerId: null },
      })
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
      await press(id('outsider.is.m'))
      await appears('cover.tree')
      expect(store.descendantViewer()).toEqual({
        ...{ personId: 'root', line: ['mother'], partnerId: null },
      })
      await vi.waitFor(() =>
        expect(whoLooks(id)).toContain('Tú eres Hijo o hija de un familiar vivo')
      )
      expect(spokenText(host)).not.toMatch(/Zelpha/)
    })

    it('test_a_hidden_living_partner_is_offered_without_a_name', async () => {
      const family = fictionalFamily()
      family.persons.find(({ id }) => id === 'mum')!.living = true
      server.snapshot = fictionalSnapshot(redactLiving(family, 'hidden'))
      const { id, press, appears, host, outsideOf, store } = await visit()
      await outsideOf('Krellan')
      await press(id('outsider.is.f'))
      await appears('outsider.partner')

      expect(spokenText(id('outsider.partner.0'))).toBe('También de un familiar vivo')
      expect(spokenText(host)).not.toMatch(/Quorina/)
      await press(id('outsider.partner.0'))
      await appears('cover.tree')
      expect(store.descendantViewer()).toEqual({
        ...{ personId: 'dad', line: ['father'], partnerId: 'mum' },
      })
      await vi.waitFor(() =>
        expect(whoLooks(id)).toContain(
          'Tú eres Hijo o hija de Krellan Glimworth y de un familiar vivo'
        )
      )
      expect(spokenText(host)).not.toMatch(/Quorina/)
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

    it('test_what_a_device_kept_before_the_way_up_was_asked_is_asked_again_and_never_guessed', async () => {
      // "A grandchild of grandpa", as it was stored when nobody said through whom.
      localStorage.setItem(viewerStorageKey('glim'), ' descendant:2:grandpa')
      const { appears, id, store, settled } = await visit()
      await appears('who.person')
      await settled()

      expect(spokenText(id('who.title'))).toBe('¿Quién eres?')
      expect([id('cover.tree'), id('topLine')]).toEqual([null, null])
      expect([store.viewer(), store.descendantViewer()]).toEqual(['root', null])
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
      expect([id('cover.tree'), id('topLine')]).toEqual([null, null])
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
      await press(id('outsider.is.f'))
      await appears('outsider.partner')
      expect(spokenText(id('outsider.partner.0'))).toBe('También de Quorina Ñandrél')
      await press(id('outsider.partner.0'))
      await appears('cover.tree')

      expect(address()).toBe('/t/glim')
      expect(store.descendantViewer()).toEqual(below('dad', 1, 'mum'))
      expect(remembered()).toBe(rememberedDescendant(below('dad', 1, 'mum')))
    })

    it('test_a_tree_that_serves_an_id_of_a_device_says_so_and_offers_no_way_out_of_it', async () => {
      const family = fictionalFamily()
      const stray = { ...family.persons.find(({ id }) => id === 'brother')!, id: DEVICE_VIEWER_ID }
      family.persons.push(stray)
      server.snapshot = fictionalSnapshot(family)
      const { appears, id, settled } = await visit()
      await appears('who.person')
      await settled()

      expect(id('who.outside')).toBeNull()
      expect(spokenText(id('who.outsideUnavailable'))).toBe(
        'Este árbol no se puede dibujar desde alguien que no está en él.'
      )
    })
  })

  describe('what the tree does not have of such a viewer', () => {
    /** The first page and the fan say which side is here and which one is not. */
    const otherSide = (names: string, relative: 'mamá' | 'papá') =>
      `Este árbol conoce la familia de ${names}. Tu otro lado, el de tu ${relative}, no está aquí.`

    it('test_the_cover_says_whose_family_the_tree_has_and_that_the_rest_is_not_here', async () => {
      rememberViewer(asGrandchildOfGrandpa)
      const { appears, id, all, settled } = await visit()
      await appears('cover.ancestors')
      await settled()

      await vi.waitFor(() =>
        expect(whoLooks(id)).toContain('Tú eres Nieto o nieta de Íñigo Glimworth')
      )
      // Once, as a calm note in the place of the lead, and not as something that went wrong.
      expect(all('viewer.oneSide')).toHaveLength(1)
      expect(spokenText(id('viewer.oneSide'))).toBe(otherSide('Íñigo Glimworth', 'papá'))
      expect(id('viewer.oneSide')!.tagName).toBe('RT-NOTE')
      expect(id('pageHead.lead')).toBeNull()
      expect(id('viewer.oneSide')!.closest('[role="alert"], [role="status"]')).toBeNull()
      expect(id('cover.failed')).toBeNull()
    })

    it.each([
      [below('dad', 1), otherSide('Krellan Glimworth', 'mamá')],
      // Both grandparents of one side: the other side is still not here.
      [below('grandpa', 2, 'grandma'), otherSide('Íñigo Glimworth y de Brisella Skrindle', 'papá')],
      [below('grandpa', 3, 'grandma'), otherSide('Íñigo Glimworth y de Brisella Skrindle', 'mamá')],
    ])('test_the_note_names_what_the_tree_has: %j', async (viewer, note) => {
      rememberViewer(rememberedDescendant(viewer))
      const { appears, id, settled } = await visit()
      await appears('cover.ancestors')
      await settled()

      expect(spokenText(id('viewer.oneSide'))).toBe(note)
    })

    it('test_a_child_of_two_persons_of_the_tree_is_told_nothing_about_a_side_that_is_missing', async () => {
      rememberViewer(rememberedDescendant(below('dad', 1, 'mum')))
      const { appears, id, settled } = await visit()
      await appears('cover.ancestors')
      await settled()

      await vi.waitFor(() =>
        expect(whoLooks(id)).toContain(
          'Tú eres Hijo o hija de Krellan Glimworth y de Quorina Ñandrél'
        )
      )
      expect(id('viewer.oneSide')).toBeNull()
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
      const { appears, id, all, host, settled } = await visit('/t/glim/mi-gente/abanico')
      await appears('fan.known')
      await settled()

      expect(all('viewer.oneSide')).toHaveLength(1)
      expect(spokenText(id('viewer.oneSide'))).toBe(otherSide('Íñigo Glimworth', 'papá'))
      expect(id('viewer.oneSide')!.tagName).toBe('RT-NOTE')
      expect(id('pageHead.lead')).toBeNull()
      expect(spokenText(id('fan.missingSide'))).toBe(
        'La mitad punteada es el lado de tu papá. Nadie la ha escrito aquí.'
      )
      expect([id('fan.empty'), id('fan.failed'), id('fan.unknown')]).toEqual([null, null, null])
      expect(spokenText(host)).not.toMatch(/pista|cuéntasela|añad|agrega|falta/i)
    })

    it('test_the_fan_of_somebody_else_says_nothing_about_the_sides_of_the_viewer', async () => {
      rememberViewer(asGrandchildOfGrandpa)
      const { appears, id, settled } = await visit('/t/glim/mi-gente/abanico/dad')
      await appears('fan.known')
      await settled()

      expect(id('fan.centre')).not.toBeNull()
      expect(id('viewer.oneSide')).toBeNull()
    })

    it('test_the_name_of_a_hidden_living_ancestor_stays_hidden_there', async () => {
      policy('hidden')
      rememberViewer(rememberedDescendant({ personId: 'root', line: ['mother'], partnerId: null }))
      const { appears, id, settled } = await visit()
      await appears('cover.ancestors')
      await settled()

      expect(spokenText(id('viewer.oneSide'))).toBe(otherSide('un familiar vivo', 'papá'))
    })
  })

  describe('an invitation for a descendant', () => {
    it('test_a_guest_is_led_to_the_questions_of_their_own_first_visit_and_not_asked_here', async () => {
      server.keeper = false
      const { appears, id, address } = await visit('/t/glim?ancestor=grandpa&through=mf')
      await appears('entry.side')

      expect([id('invited.yes'), id('who.notNow')]).toEqual([null, null])
      expect(address()).toBe('/t/glim/invitacion?step=side')
      expect(remembered()).toBeNull()
    })

    it('test_a_link_that_says_all_of_it_shows_what_it_says_and_asks_before_it_changes_the_viewer', async () => {
      const url = '/t/glim/tiempo/la-linea?ancestor=grandpa&through=mf&partner=grandma'
      const { appears, id, press, address, store, host, settled } = await visit(url)
      await appears('invited.title')
      await settled()

      expect(spokenText(id('invited.title'))).toBe('¿Eres nieto o nieta de Íñigo Glimworth?')
      expect(document.activeElement).toBe(id('invited.title'))
      // "It's me" answers the way up too, so the reader sees it.
      expect(spokenText(id('invited.line'))).toBe(
        'Según el enlace, es el papá de tu mamá. Y que también desciendes de Brisella Skrindle.'
      )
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
      expect(address()).toBe(url)

      await press(id('invited.yes'))
      await appears('thread.person')
      expect(store.descendantViewer()).toEqual(below('grandpa', 2, 'grandma'))
      expect(remembered()).toBe(rememberedDescendant(below('grandpa', 2, 'grandma')))
      await vi.waitFor(() => expect(address()).toBe('/t/glim/tiempo/la-linea'))
      expect([id('invited.title'), id('outsider.relation')]).toEqual([null, null])
    })

    it('test_a_link_that_does_not_say_through_whom_asks_its_reader_and_guesses_nothing', async () => {
      const url = '/t/glim/tiempo/la-linea?ancestor=grandpa&generations=2'
      const { appears, id, press, address, store, host, answers, harness } = await visit(url)
      await appears('invited.title')

      expect(spokenText(id('invited.title'))).toBe('¿Eres nieto o nieta de Íñigo Glimworth?')
      expect(id('invited.line')).toBeNull()
      await press(id('invited.yes'))
      await appears('outsider.relation')

      // Not yet: "a grandchild" does not say whether through the mother or the father.
      expect([store.viewer(), remembered(), address()]).toEqual(['root', null, url])
      expect(spokenText(id('outsider.relation'))).toBe('¿Qué es Íñigo Glimworth para ti?')
      expect(document.activeElement).toBe(id('outsider.relation'))
      // Only what a grandchild can say.
      expect(answers()).toEqual([
        'Es mi abuelo: el papá de mi mamá',
        'Es mi abuelo: el papá de mi papá',
      ])
      expect(host.querySelectorAll('h1')).toHaveLength(1)
      expect(host.querySelector('app-preferences')).toBeNull()
      expect(spokenText(id('outsider.other'))).toBe('Volver a la pregunta')

      await press(id('outsider.other'))
      await appears('invited.title')
      expect(document.activeElement).toBe(id('invited.title'))
      expect(host.querySelector('app-preferences')).not.toBeNull()
      await press(id('invited.yes'))
      await appears('outsider.relation')
      await press(id('outsider.is.ff'))
      await appears('outsider.partner')
      await press(id('outsider.partner.0'))
      await appears('thread.person')
      await harness.fixture.whenStable()

      expect(store.descendantViewer()).toEqual({
        ...{ personId: 'grandpa', line: ['father', 'father'], partnerId: 'grandma' },
      })
      await vi.waitFor(() => expect(address()).toBe('/t/glim/tiempo/la-linea'))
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
      [
        '/t/glim?ancestor=dad&through=fmf',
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

    it('test_what_a_link_says_of_the_way_up_is_said_in_english_too', async () => {
      const { appears, id, harness } = await visit('/t/glim?ancestor=dad&through=fmf')
      await appears('invited.line')

      expect(spokenText(id('invited.line'))).toBe(
        'Según el enlace, es el papá de la mamá de tu papá.'
      )
      TestBed.inject(LanguageService).choose('en')
      await harness.fixture.whenStable()
      await vi.waitFor(() =>
        expect(spokenText(id('invited.line'))).toBe(
          "According to the link, he is your father's mother's father."
        )
      )
    })

    it.each([
      'generations=0',
      'generations=4',
      'generations=2.5',
      'generations=two',
      'generations=',
      'through=',
      'through=x',
      'through=mfmf',
      'through=mf&generations=3',
      'partner=mum',
      'through=f&partner=dad',
    ])(
      'test_an_invitation_that_says_something_that_is_not_allowed_asks_the_plain_question: %j',
      async (rest) => {
        const { appears, id, settled, store } = await visit(`/t/glim?ancestor=dad&${rest}`)
        await appears('who.person')
        await settled()

        expect(spokenText(id('who.title'))).toBe('¿Quién eres?')
        expect(id('invited.title')).toBeNull()
        expect([store.viewer(), remembered()]).toEqual(['root', null])
      }
    )

    it.each(['ancestor=zz-nobody-zz&generations=2', 'ancestor=dad&through=f&partner=zz-nobody-zz'])(
      'test_an_invitation_about_somebody_the_tree_does_not_serve_asks_the_plain_question: %s',
      async (query) => {
        const first = await visit(`/t/glim?${query}`)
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
        const known = await visit(`/t/glim?${query}`)
        await known.appears('cover.tree')
        await known.settled()
        expect([known.id('who.title'), known.id('invited.title')]).toEqual([null, null])
        await vi.waitFor(() => expect(known.address()).toBe('/t/glim'))
        expect(known.store.viewer()).toBe('mum')
      }
    )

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
      await appears('outsider.relation')
      expect(spokenText(id('outsider.relation'))).toBe('What is that person to you?')
      expect(spokenText(host)).not.toMatch(/Zelpha/)
      await press(id('outsider.is.m'))
      await appears('cover.tree')
      expect(store.descendantViewer()).toEqual({
        ...{ personId: 'root', line: ['mother'], partnerId: null },
      })
      expect(spokenText(host)).not.toMatch(/Zelpha/)
    })

    it('test_a_descendant_of_a_living_person_is_asked_by_name_when_the_tree_serves_it', async () => {
      policy('name_only')
      const { appears, id } = await visit('/t/glim?ancestor=root&generations=2')
      await appears('invited.title')

      expect(spokenText(id('invited.title'))).toBe('¿Eres nieto o nieta de Zelpha Glimworth?')
      expect(id('invited.hidden')).toBeNull()
    })

    it('test_a_descendant_of_somebody_who_died_without_a_name_is_never_called_living', async () => {
      const family = fictionalFamily()
      Object.assign(
        family.persons.find(({ id }) => id === 'grandma')!,
        {
          ...{ displayName: '', givenName: '', surname: '' },
        }
      )
      server.snapshot = fictionalSnapshot(family)
      const { appears, id, host } = await visit('/t/glim?ancestor=grandma&through=fm')
      await appears('invited.title')

      expect(spokenText(id('invited.title'))).toBe('¿Eres nieto o nieta de un familiar sin nombre?')
      expect(id('invited.hidden')).toBeNull()
      expect(spokenText(host)).not.toMatch(/familiar vivo/i)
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

    it.each(['ancestor=grandpa&generations=2', 'ancestor=grandpa&through=mf'])(
      'test_an_invitation_for_what_the_device_already_is_goes_straight_on: %s',
      async (query) => {
        localStorage.setItem(viewerStorageKey('glim'), asGrandchildOfGrandpa)
        const { appears, id, address, store, settled } = await visit(
          `/t/glim/tiempo/la-linea?grandparent=2&${query}`
        )
        await appears('thread.person')
        await settled()

        expect([id('invited.title'), id('who.title')]).toEqual([null, null])
        expect(store.viewer()).toBe(DEVICE_VIEWER_ID)
        await vi.waitFor(() => expect(address()).toBe('/t/glim/tiempo/la-linea?grandparent=2'))
      }
    )

    it.each([
      ['a device that was asked', NOBODY_CHOSEN],
      ['a grandchild of somebody', asGrandchildOfGrandpa],
    ])(
      'test_what_a_page_keeps_in_its_address_is_no_invitation_and_stays_there: %s',
      async (_, remembered) => {
        localStorage.setItem(viewerStorageKey('glim'), remembered)
        // The second of the longest lines, as the thread writes it.
        const { appears, address, id, settled } = await visit(
          '/t/glim/tiempo/la-linea?grandparent=1&line=2'
        )
        await appears('thread.person')
        await settled()

        expect(address()).toBe('/t/glim/tiempo/la-linea?grandparent=1&line=2')
        expect(id('invited.title')).toBeNull()
      }
    )

    it('test_an_invitation_for_another_side_of_the_same_ancestor_is_asked_about', async () => {
      localStorage.setItem(viewerStorageKey('glim'), asGrandchildOfGrandpa)
      const { appears, id, store } = await visit('/t/glim?ancestor=grandpa&through=ff')
      await appears('invited.title')

      expect(spokenText(id('invited.line'))).toBe('Según el enlace, es el papá de tu papá.')
      expect(store.descendantViewer()).toEqual(below('grandpa', 2))
    })

    it('test_an_invitation_for_a_descendant_waits_for_the_passphrase', async () => {
      server.unlocked = false
      const { appears, id, press, address, enter, store, host } = await visit(
        '/t/glim/person/grandpa?ancestor=dad&through=mf'
      )
      await appears('unlock.name')
      expect(address()).toBe('/t/glim/persona/grandpa?ancestor=dad&through=mf')
      expect(spokenText(host)).not.toMatch(/Krellan|Eres/)

      await enter(PASSPHRASE)
      await appears('invited.title')
      expect(spokenText(id('invited.title'))).toBe('¿Eres nieto o nieta de Krellan Glimworth?')
      await press(id('invited.yes'))
      await appears('person.header')
      expect(store.descendantViewer()).toEqual(below('dad', 2))
      await vi.waitFor(() => expect(address()).toBe('/t/glim/persona/grandpa'))
    })
  })
})
