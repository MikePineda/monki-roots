import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import type { TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { spokenText } from '../../../testing/spoken-text'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'

describe('search and who am I', () => {
  let server: FakeTreeServer

  async function visit(address: string, tree: TreeData = fictionalFamily()) {
    server.snapshot = fictionalSnapshot(tree)
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(
          [
            { path: 't/glim', pathMatch: 'full', children: [] },
            { path: 't/glim/buscar', loadComponent: () => import('./search.page') },
            { path: 't/glim/quien-soy', loadComponent: () => import('./who.page') },
          ],
          withComponentInputBinding()
        ),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
      ],
    })
    const store = TestBed.inject(TreeStore)
    await store.open('glim')
    await store.useLegendCutoff('glim', 1400)
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(id).at(0) ?? null
    const text = spokenText
    const appears = (id: string) => vi.waitFor(() => expect(find(id), id).not.toBeNull())
    const field = () => host.querySelector('input')!
    const type = (value: string) => {
      field().value = value
      field().dispatchEvent(new Event('input'))
    }
    const people = () => all('people.person').map(text)
    const url = () => TestBed.inject(Router).url
    await harness.navigateByUrl(`/t/glim/${address}`)
    await harness.fixture.whenStable()
    return { harness, store, host, all, find, text, appears, field, type, people, url }
  }

  beforeEach(() => {
    localStorage.clear()
    server = new FakeTreeServer()
    server.unlocked = true
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('test_search_ignores_accents_and_case', async () => {
    const { type, people, find, text, all } = await visit('buscar')
    type('iNIGO')
    await vi.waitFor(() => expect(people()).toHaveLength(1))

    expect(people()[0]).toBe('Íñigo Glimworth 1920–1990 · tu abuelo')
    expect(all('people.person')[0].getAttribute('href')).toBe('/t/glim/persona/grandpa')
    expect(text(find('search.count'))).toBe('1 persona')
    type('NANDREL')
    await vi.waitFor(() => expect(people()).toHaveLength(2))
    expect(text(find('search.count'))).toBe('2 personas, de la más cercana a la más lejana')
  })

  it('test_the_query_lives_in_the_address', async () => {
    const { harness, type, field, people, url } = await visit('buscar?q=tavrik')
    expect(field().value).toBe('tavrik')
    await vi.waitFor(() => expect(people()).toHaveLength(1))

    type('zorvan')
    await vi.waitFor(() => expect(url()).toBe('/t/glim/buscar?q=zorvan'))
    await vi.waitFor(() =>
      expect(people()[0]).toBe('Zorvan Tarnablix n. 1100 · tu chozno · leyenda')
    )
    type('')
    await vi.waitFor(() => expect(url()).toBe('/t/glim/buscar'))
    await harness.navigateByUrl('/t/glim/buscar?q=mum&q=dad')
    await harness.fixture.whenStable()
    expect(field().value).toBe('')
  })

  it('test_results_stay_until_the_next_ones_are_here', async () => {
    const { harness, type, people, find } = await visit('buscar?q=glim')
    await vi.waitFor(() => expect(people()).toHaveLength(5))
    const seen: number[] = []
    const watcher = new MutationObserver(() => seen.push(people().length))
    watcher.observe(harness.fixture.nativeElement as HTMLElement, {
      childList: true,
      subtree: true,
    })

    type('krellan')
    await vi.waitFor(() => expect(people()).toHaveLength(1))
    watcher.disconnect()
    expect(seen).not.toContain(0)
    expect(find('search.loading')).toBeNull()
  })

  it('test_an_empty_field_offers_who_looks_the_last_seen_and_the_surnames', async () => {
    const { harness, store, find, all, text, people, field } = await visit('buscar')
    await vi.waitFor(() => expect(all('search.surname').map(text)[0]).toBe('Glimworth 5'))
    expect(text(find('viewer.choice'))).toBe('Ves el árbol como Zelpha Glimworth Cambiar')
    expect(find('viewer.choice')!.querySelector('a')?.getAttribute('href')).toBe(
      '/t/glim/quien-soy'
    )
    expect(find('search.recent')).toBeNull()

    store.personSeen('dad')
    store.personSeen('myth')
    store.personSeen('dad')
    await vi.waitFor(() => expect(people()).toHaveLength(2))
    expect(people()[0]).toContain('Krellan')

    all('search.surname')[0].click()
    await harness.fixture.whenStable()
    expect(field().value).toBe('Glimworth')
  })

  it('test_no_results_offer_the_closest_surnames', async () => {
    const { find, appears, text, all, type, people } = await visit('buscar?q=Glinworth')
    await appears('search.none')

    expect(text(find('search.none'))).toContain('Nadie se llama «Glinworth»')
    await appears('search.surname')
    expect(all('search.surname').map(text)).toEqual(['Glimworth 5'])
    type('Glimworth')
    await vi.waitFor(() => expect(people().length).toBeGreaterThan(0))
    expect(find('search.none')).toBeNull()
  })

  it('test_a_long_answer_says_there_are_more', async () => {
    const persons = Object.fromEntries(
      Array.from({ length: 40 }, (_, at) => [`p${at}`, { surname: 'Vexlantis' }])
    )
    const { people, find, text } = await visit('buscar?q=vex', smallTree(persons))
    await vi.waitFor(() => expect(people()).toHaveLength(30))

    expect(text(find('search.count'))).toContain('Las 30 personas más cercanas a ti')
  })

  it('test_the_chooser_begins_with_the_viewer_and_applies_at_once', async () => {
    const { store, all, text, appears, url } = await visit('quien-soy')
    await appears('who.person')
    const rows = all('who.person')

    expect(text(rows[0])).toBe('Zelpha Glimworth tú Ves el árbol como esta persona')
    expect(rows.map((row) => row.getAttribute('aria-pressed'))).toEqual([
      'true',
      ...rows.slice(1).map(() => 'false'),
    ])
    expect(text(rows[1])).toContain('Soy yo')
    rows[1].click()

    expect(store.viewer()).toBe('dad')
    await vi.waitFor(() => expect(url()).toBe('/t/glim'))
  })

  it('test_anybody_can_be_found_and_chosen', async () => {
    const { store, type, all, text } = await visit('quien-soy')
    type('ombria')
    await vi.waitFor(() => expect(all('who.person').map(text)).toHaveLength(1))
    all('who.person')[0].click()

    expect(store.viewer()).toBe('halfSister')
  })
})
