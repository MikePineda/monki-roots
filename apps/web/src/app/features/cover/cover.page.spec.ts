import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import type { TreeData } from '@monkiroots/shared'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { below, descendantOf } from '../../../testing/descendants-of'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { allOffered, openMoreOptions } from '../../../testing/more-options'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { CLOCK } from '../../core/clock'
import { LanguageService } from '../../core/i18n/language.service'
import { CardSharing } from '../../core/sharing/card_sharing'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'
import CoverPage from './cover.page'

describe('CoverPage', () => {
  let server: FakeTreeServer
  let cache: MemorySnapshotCache
  let now: Date

  async function render(
    tree: TreeData = fictionalFamily(),
    look: (store: TreeStore) => unknown = () => undefined
  ) {
    server.snapshot = fictionalSnapshot(tree)
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter([]),
        { provide: SNAPSHOT_CACHE, useValue: cache },
        { provide: CLOCK, useValue: () => now },
      ],
    })
    const store = TestBed.inject(TreeStore)
    await store.open('glim')
    look(store)
    const fixture = TestBed.createComponent(CoverPage)
    const host = fixture.nativeElement as HTMLElement
    const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="cover.${id}"]`)
    const text = (id: string) =>
      find(id)
        ?.textContent?.replace(/[^\S\u00a0]+/g, ' ')
        .trim()
    const shown = () => vi.waitFor(() => expect(find('tree') ?? find('failed')).not.toBeNull())
    await fixture.whenStable()
    await shown()
    await fixture.whenStable()
    return { fixture, store, host, find, text, shown }
  }
  /** What a door counts, or the value of a row, as it is written. */
  const value = (one: HTMLElement | null) =>
    one?.querySelector('[data-part="value"]')?.textContent?.trim()
  /** The number alone. */
  const number = (one: HTMLElement | null) => value(one)?.split(' ')[0]

  const lead = (host: HTMLElement) =>
    host.querySelector('[data-testid="pageHead.lead"]')?.textContent?.trim()

  beforeEach(() => {
    localStorage.clear()
    server = new FakeTreeServer()
    server.unlocked = true
    cache = new MemorySnapshotCache()
    now = new Date(2026, 11, 23, 9)
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_the_cover_shows_the_tree_numbers_for_the_viewer', async () => {
    const { fixture, store, host, find } = await render()
    const { stats, viewer } = await new Promise<{
      stats: { distinctAncestors: number; deepestGeneration: number }
      viewer: { name: string }
    }>((resolve) => {
      const asked = TestBed.runInInjectionContext(() => store.summary())
      TestBed.tick()
      void vi.waitFor(() => {
        if (!asked.hasValue()) throw new Error('not yet')
        resolve(asked.value())
      })
    })

    expect(host.querySelector('h1')?.textContent).toBe(server.snapshot.treeName)
    expect(lead(host)).toBe(
      `Aquí están los ${stats.distinctAncestors} antepasados conocidos de ${viewer.name}.`
    )
    expect(value(find('ancestors'))).toBe(`${stats.distinctAncestors} personas`)
    expect(value(find('generations'))).toBe(`${stats.deepestGeneration} generaciones`)
    expect(value(find('oldest'))).toBe('1100')
    expect(find('album')!.querySelectorAll('a')).toHaveLength(6)

    store.chooseViewer('dad')
    await vi.waitFor(() =>
      expect(number(find('ancestors'))).not.toBe(String(stats.distinctAncestors))
    )
    await fixture.whenStable()
    expect(host.querySelector('h1')?.textContent).toBe('Hola, Krellan.')
  })

  describe('the greeting', () => {
    const said = (host: HTMLElement) => [
      host.querySelector('h1')?.textContent?.trim(),
      lead(host) ?? null,
      host.querySelector('[data-testid="viewer.oneSide"]')?.textContent?.trim() ?? null,
    ]
    const hidden = () => {
      const tree = fictionalFamily()
      const root = tree.persons.find(({ id }) => id === 'root')!
      Object.assign(root, { displayName: '', givenName: '', surname: '' })
      return tree
    }

    it('test_somebody_of_the_tree_is_greeted_by_their_first_name', async () => {
      const { host } = await render(fictionalFamily(), (store) => store.chooseViewer('root'))

      expect(said(host)).toEqual([
        'Hola, Zelpha.',
        expect.stringMatching(/^Este es el árbol de tu familia: \d+ antepasados conocidos\.$/),
        null,
      ])
    })

    it('test_somebody_whose_name_the_tree_hides_is_greeted_without_one', async () => {
      const { host } = await render(hidden(), (store) => store.chooseViewer('root'))

      expect(said(host)[0]).toBe('Hola.')
    })

    it('test_looking_as_somebody_else_is_no_greeting_but_the_family_of_that_person', async () => {
      const { host } = await render(fictionalFamily(), (store) => store.lookAs('dad'))

      expect(said(host)).toEqual([
        'La familia de Krellan',
        expect.stringMatching(/^En su árbol hay \d+ antepasados conocidos\.$/),
        null,
      ])
    })

    it('test_whoever_has_not_said_who_they_are_reads_the_name_of_the_tree', async () => {
      const { host } = await render(hidden())

      expect(said(host)).toEqual([
        server.snapshot.treeName,
        expect.stringMatching(/antepasados conocidos de un familiar vivo\.$/),
        null,
      ])
    })

    it('test_somebody_whose_tree_holds_one_side_reads_which_in_the_place_of_the_lead', async () => {
      const viewer = descendantOf({ personId: 'mumsDad', role: 'father', partnerId: null }, 2)
      const { host } = await render(fictionalFamily(), (store) => store.chooseDescendantOf(viewer))

      expect(said(host)).toEqual([
        'Hola.',
        null,
        'Este árbol conoce la familia de Yortu Ñandrél. Tu otro lado, el de tu papá, no está aquí.',
      ])
    })

    it('test_a_child_of_two_persons_of_the_tree_has_both_sides_and_reads_no_note', async () => {
      const { host } = await render(fictionalFamily(), (store) =>
        store.chooseDescendantOf(below('dad', 1, 'mum'))
      )

      expect(said(host)).toEqual([
        'Hola.',
        expect.stringMatching(/^Este es el árbol de tu familia: \d+ antepasados/),
        null,
      ])
    })
  })

  it('test_three_facts_say_their_value_and_lead_to_the_page_behind_them', async () => {
    const tree = fictionalFamily()
    // A name that two of them had: the others have one each.
    for (const id of ['grandpa', 'founder']) {
      tree.persons.find((person) => person.id === id)!.givenName = 'Yortu'
    }
    const { find, host } = await render(tree)
    await vi.waitFor(() => expect(find('oldest')).not.toBeNull())
    const rows = [...host.querySelectorAll<HTMLElement>('[rt-stat-row]')]

    expect(rows.map((row) => row.querySelector('span')?.textContent?.trim())).toEqual([
      'El año más antiguo',
      'La vida más larga',
      'El nombre que más se repite',
    ])
    expect(value(rows[1])).toMatch(/^\d+ años$/)
    expect(value(rows[2])).toBe('Yortu, 3 veces')
    expect(find('oldest')?.getAttribute('href')).toBe('/t/glim/persona/myth')
    expect(find('longestLife')?.getAttribute('href')).toMatch(/^\/t\/glim\/persona\/\w+$/)
    // The name is typed into the search, and is not in its address.
    expect(find('repeatedName')?.getAttribute('href')).toBe('/t/glim/buscar')
  })

  it('test_the_doors_lead_to_the_other_four_destinations', async () => {
    const { host, find } = await render()
    const doors = [...host.querySelectorAll<HTMLElement>('[rt-door]')]

    expect(doors.map((door) => door.querySelector('[data-part="name"]')?.textContent)).toEqual([
      ...['Mi gente', 'Lugares', 'Tiempo', 'Apellidos'],
    ])
    expect(doors.map((door) => door.getAttribute('href'))).toEqual([
      '/t/glim/mi-gente/abanico',
      '/t/glim/lugares/mapa',
      '/t/glim/tiempo/la-linea',
      '/t/glim/apellidos',
    ])
    expect(value(find('countries'))).toBe('1 país')
  })

  it('test_the_fact_of_the_day_leads_to_all_of_them', async () => {
    const { find } = await render()

    await vi.waitFor(() =>
      expect(find('allFacts')?.textContent?.trim()).toMatch(/^Ver los \d+ datos curiosos$/)
    )
    expect(find('allFacts')?.getAttribute('href')).toBe('/t/glim/datos')
  })

  it('test_the_numbers_and_the_fact_of_the_day_can_be_shared', async () => {
    const { fixture, host, find } = await render()
    const press = async (id: string) => {
      openMoreOptions(host)
      await fixture.whenStable()
      find(id)!.querySelector('button')!.click()
      await fixture.whenStable()
      // What it opens covers the page alone, and gives the focus back to the button.
      expect(find(id), id).toBeNull()
    }
    // Both are in "Más opciones": the card of the fact has one link and nothing else to press.
    await vi.waitFor(() => expect(allOffered(host, 'share.open')).toHaveLength(2))
    const sharing = TestBed.inject(CardSharing)

    await press('shareNumbers')
    expect(sharing.card()).toMatchObject({ headline: 'Mi árbol en números' })
    expect(sharing.card()!.figure).toBe(number(find('ancestors')))
    await press('shareFact')
    expect(sharing.card()!.headline).not.toBe('Mi árbol en números')
    const sentence = find('fact')!.querySelector('[data-sentence]')!.textContent!
    const names = fictionalFamily().persons.map(({ givenName }) => givenName)
    const named = names.filter((name) => sentence.includes(name))
    for (const name of named) expect(sharing.card()!.lines[0]).toContain(name)
  })

  it('test_the_cover_changes_with_the_language', async () => {
    const { fixture, host, text } = await render(fictionalFamily(), (store) =>
      store.chooseViewer('root')
    )
    const spanish = text('fact')
    TestBed.inject(LanguageService).choose('en')
    await fixture.whenStable()

    expect(host.querySelector('h1')?.textContent).toBe('Hello, Zelpha.')
    expect(text('fact')).not.toBe(spanish)
  })

  it('test_a_door_without_data_says_no_number_and_never_zero', async () => {
    const tree = fictionalFamily()
    for (const person of tree.persons) {
      person.surname = ''
      person.birth = null
      person.death = null
    }
    const { find, host } = await render(tree)

    expect(value(find('ancestors'))).toMatch(/^\d+ personas$/)
    for (const id of ['surnames', 'countries']) expect(value(find(id)), id).toBeUndefined()
    expect(find('oldest')).toBeNull()
    expect(host.textContent).not.toMatch(/(?<!\d)0 /)
  })

  it('test_a_viewer_the_server_hides_is_never_named_on_the_page', async () => {
    const tree = fictionalFamily()
    const redacted = tree.persons.filter(({ living }) => living)
    const names = redacted.map(({ givenName }) => givenName)
    for (const person of redacted) {
      Object.assign(person, { displayName: '', givenName: '', surname: '' })
    }
    const { host } = await render(tree, (store) => store.chooseViewer('root'))

    expect(names).toContain('Zelpha')
    for (const name of names) expect(host.textContent).not.toContain(name)
    expect(host.querySelector('h1')?.textContent).toBe('Hola.')
  })

  it.each([
    ['es', /de este árbol|En este árbol|este árbol llega/, /tus? |Llegas/],
    ['en', /this tree/i, /you/i],
  ] as const)(
    'test_whoever_has_not_said_who_they_are_reads_every_fact_of_the_day_of_the_tree: %s',
    async (language, ofTheTree, toTheReader) => {
      const { fixture, find, host } = await render()
      TestBed.inject(LanguageService).choose(language)
      await vi.waitFor(() => expect(find('fact')).not.toBeNull())
      await vi.waitFor(() => expect(host.textContent).toMatch(ofTheTree))
      for (let turn = 0; turn < 5; turn++) {
        const sentence = find('fact')!.querySelector('[data-sentence]')!.textContent!
        expect(sentence).toMatch(ofTheTree)
        expect(sentence).not.toMatch(toTheReader)
        find('anotherFact')?.click()
        await fixture.whenStable()
      }
    }
  )

  it('test_another_fact_shows_all_of_them_before_it_starts_over', async () => {
    const { fixture, host, find } = await render()
    const sentence = () =>
      host.querySelector('[data-testid="cover.fact"] [data-sentence]')!.textContent!.trim()
    const first = sentence()
    const seen = [first]
    for (;;) {
      find('anotherFact')!.click()
      await fixture.whenStable()
      if (sentence() === first) break
      expect(seen).not.toContain(sentence())
      seen.push(sentence())
    }

    expect(seen.length).toBeGreaterThan(1)
  })

  it('test_the_cover_is_the_same_on_a_later_visit_of_the_day_only', async () => {
    const fact = async () => (await render()).text('fact')
    const today = await fact()
    now = new Date(2026, 11, 23, 22)
    expect(await fact()).toBe(today)
    now = new Date(2026, 11, 24, 9)
    expect(await fact()).not.toBe(today)
  })

  it('test_the_cover_works_offline_after_the_first_load', async () => {
    const online = await render()
    const ancestors = number(online.find('ancestors'))
    expect(online.find('stale')).toBeNull()

    server.online = false
    const { find, text } = await render()

    expect(number(find('ancestors'))).toBe(ancestors)
    expect(text('stale')).toBe('Sin conexión. Ves la última copia guardada.')
  })

  it('test_a_worker_that_cannot_answer_offers_to_start_over', async () => {
    const { fixture, store, find, shown } = await render()
    const failing = vi.spyOn(FakeTreeWorker.prototype, 'postMessage').mockImplementation(function (
      this: FakeTreeWorker
    ) {
      setTimeout(() => this.dispatchEvent(new Event('error')))
    })
    store.chooseViewer('dad')
    await vi.waitFor(() => expect(find('failed')).not.toBeNull())
    failing.mockRestore()

    find('failed')!.querySelector('button')!.click()
    await vi.waitFor(() => expect(find('failed')).toBeNull())
    await shown()
    await fixture.whenStable()

    expect(find('ancestors')).not.toBeNull()
  })
})
