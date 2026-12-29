import { Location } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { redactLiving, type TreeData } from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { spokenText } from '../../../testing/spoken-text'
import { notAFirstVisit } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { LanguageService } from '../../core/i18n/language.service'
import { CardSharing } from '../../core/sharing/card_sharing'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'

describe('FactsPage', () => {
  let server: FakeTreeServer

  async function render(tree: TreeData = fictionalFamily()) {
    server.snapshot = fictionalSnapshot(tree)
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(
          appRoutes(false).map((route) =>
            route.path === 't/:slug' ? { ...route, loadComponent: undefined } : route
          ),
          withComponentInputBinding()
        ),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
      ],
    })
    const store = TestBed.inject(TreeStore)
    await store.open('glim')
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    await harness.navigateByUrl('/t/glim/datos')
    const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)
    const cards = () => [...host.querySelectorAll<HTMLElement>('[data-testid="facts.card"]')]
    const kinds = () => cards().map((card) => card.dataset['kind'])
    const card = (kind: string) => cards().find((one) => one.dataset['kind'] === kind)
    const settle = () => harness.fixture.whenStable()
    await vi.waitFor(() => {
      if (!find('facts.card') && !find('facts.empty') && !find('facts.failed')) throw new Error()
    })
    await settle()
    return { harness, store, host, find, cards, kinds, card, settle }
  }

  beforeEach(() => {
    localStorage.clear()
    // Not a first visit: what a tree asks before its pages has a spec of its own.
    notAFirstVisit()
    server = new FakeTreeServer()
    server.unlocked = true
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_a_fact_the_tree_cannot_tell_is_absent', async () => {
    const { kinds, host } = await render()

    expect(kinds()).toContain('oldest_ancestor')
    // Nobody in this family has a title or an occupation.
    expect(kinds()).not.toContain('titled_ancestors')
    expect(kinds()).not.toContain('most_common_occupation')
    expect(host.textContent).not.toMatch(/undefined|null|NaN|\{\{/)
  })

  it('test_a_tree_without_facts_says_so', async () => {
    const { find, cards } = await render(smallTree({ root: { born: 1990 } }))

    expect(cards()).toEqual([])
    expect(find('facts.empty')?.textContent).toContain('todavía no tiene datos que contar')
  })

  it('test_the_feed_names_no_living_person', async () => {
    const tree = syntheticTree({
      ...{ seed: 21, personCount: 1500, depth: 12, spineLength: 30, livingGenerations: 4 },
    })
    const living = tree.persons.filter(({ living, id }) => living && id !== tree.rootPersonId)
    // One name for them all, which would win every count.
    for (const person of living) {
      Object.assign(person, {
        ...{ givenName: 'Vivaldo', surname: 'Ocultez', displayName: 'Vivaldo Ocultez' },
      })
    }
    expect(living.length).toBeGreaterThan(10)
    const { host, cards } = await render(tree)

    expect(cards().length).toBeGreaterThan(8)
    expect(spokenText(host)).not.toMatch(/Vivaldo|Ocultez/)
    const pages = new Set(living.map(({ id }) => `/t/glim/persona/${id}`))
    const links = [...host.querySelectorAll('a')].map((link) => link.getAttribute('href')!)
    expect(links.filter((link) => pages.has(link))).toEqual([])
  })

  it('test_a_fact_is_shared_from_its_card_without_the_living', async () => {
    const tree = fictionalFamily()
    for (const person of tree.persons) if (person.id === 'mumsDad') person.living = true
    const { store, cards, card, settle } = await render(tree)
    // A card is in the voice of whoever sends it, and so is the page once they said who.
    store.chooseViewer('root')
    await vi.waitFor(() => expect(store.whoLooks()).toBe('you'))
    await settle()
    const button = (of: HTMLElement) => of.querySelector<HTMLElement>('[data-testid="share.open"]')
    await vi.waitFor(() => expect(button(card('oldest_ancestor')!)).not.toBeNull())

    const sharing = TestBed.inject(CardSharing)
    for (const one of cards()) {
      button(one)?.click()
      await settle()
      const shown = JSON.stringify(sharing.card())
      if (button(one))
        expect(shown).toContain(
          one
            .querySelector('[role="heading"]')!
            .textContent!.trim()
            .replace('tu familia', 'mi familia')
            .replace('conocemos', 'conozco')
        )
      expect(shown).not.toMatch(/Yortu|Zelpha/)
    }
    button(card('oldest_ancestor')!)!.click()
    expect(sharing.card()!.lines[0]).toContain('Zorvan Tarnablix')
  })

  it('test_a_record_without_sources_says_so_in_the_feed', async () => {
    const tree = fictionalFamily()
    for (const person of tree.persons) person.sourceCount = null
    const { card } = await render(tree)

    expect(spokenText(card('longest_lived_ancestor'))).toContain('Según un registro sin fuentes, ')
  })

  it('test_the_feed_works_when_the_server_hides_the_living', async () => {
    const tree = fictionalFamily()
    for (const person of tree.persons) if (person.id === 'dad') person.living = true
    const { cards, host } = await render(redactLiving(tree, 'hidden'))

    expect(cards().length).toBeGreaterThan(0)
    expect(host.textContent).not.toContain('Krellan')
  })

  it('test_the_feed_follows_the_viewer', async () => {
    const { cards, store } = await render()
    const said = () => cards().map((card) => spokenText(card))
    const before = said()

    store.chooseViewer('mumsDad')

    await vi.waitFor(() => expect(said()).not.toEqual(before))
  })

  it.each([
    [
      'es',
      'Todo sale de lo que está anotado en este árbol.',
      'antepasados de este árbol',
      'visto desde ti',
      'tus antepasados',
    ],
    [
      'en',
      'All of it comes from what is written in this tree.',
      'ancestors in this tree',
      'seen from you',
      'your ancestors',
    ],
  ] as const)(
    'test_whoever_has_not_said_who_they_are_reads_facts_of_the_tree_and_none_of_theirs: %s',
    async (language, intro, theirs, fromYou, yours) => {
      const { host, store, settle } = await render()
      TestBed.inject(LanguageService).choose(language)
      await settle()
      await vi.waitFor(() => expect(host.textContent).toContain(intro))
      expect(host.textContent).toContain(theirs)
      expect(host.textContent).not.toContain(yours)

      store.chooseViewer('root')
      await vi.waitFor(() => expect(host.textContent).toContain(fromYou))
      expect(host.textContent).toContain(yours)
      expect(host.textContent).not.toContain(theirs)
    }
  )

  it('test_each_card_is_a_heading_a_sentence_and_one_link', async () => {
    const { cards, host } = await render()

    expect(host.querySelector('h1')?.textContent).toBe('Datos curiosos')
    for (const card of cards()) {
      expect(card.querySelector('[role="heading"]')?.getAttribute('aria-level')).toBe('2')
      expect(card.querySelectorAll('a')).toHaveLength(1)
    }
  })

  it.each([
    ['most_repeated_given_name', /llaman (.+)$/, 'buscar', 'search.field'],
    ['most_common_surname', /apellido (.+)$/, 'apellidos', 'surnames.field'],
  ] as const)(
    'test_a_name_is_searched_without_writing_it_in_the_address: %s',
    async (id, words, page, field) => {
      const tree = syntheticTree({ seed: 21, personCount: 1500, depth: 12, spineLength: 30 })
      const { card, find } = await render(tree)
      const link = card(id)!.querySelector('a')!
      expect(link.getAttribute('href')).toBe(`/t/glim/${page}`)
      const name = words.exec(link.textContent!.trim())![1]
      link.click()

      await vi.waitFor(() => expect(find(field)).not.toBeNull())
      await vi.waitFor(() => expect(find(field)!.querySelector('input')!.value).toBe(name))
      expect(TestBed.inject(Router).url).toBe(`/t/glim/${page}`)
      expect(TestBed.inject(Location).path()).toBe(`/t/glim/${page}`)
      // The list of the surnames is far down its page.
      if (id === 'most_common_surname') {
        await vi.waitFor(() =>
          expect(document.activeElement?.getAttribute('data-testid')).toBe('surnames.found')
        )
        expect(find('surnames.found')!.textContent).toContain(`«${name}»`)
      }
    }
  )

  it('test_the_feed_changes_with_the_language', async () => {
    const { host, settle } = await render()
    TestBed.inject(LanguageService).choose('en')
    await settle()

    await vi.waitFor(() => expect(host.querySelector('h1')?.textContent).toBe('Curious facts'))
    expect(host.textContent).toContain('By the dates written down')
    expect(host.textContent).not.toContain('Según')
  })
})
