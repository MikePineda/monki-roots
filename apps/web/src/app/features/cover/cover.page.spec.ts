import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import type { TreeData } from '@monkiroots/shared'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { allOffered } from '../../../testing/more-options'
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

  async function render(tree: TreeData = fictionalFamily()) {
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
  const number = (tile: HTMLElement | null) => tile?.querySelector('dd')?.textContent?.trim()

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
    const { fixture, store, host, find, text } = await render()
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

    expect(host.querySelector('h1')?.textContent).toBe('Tu árbol en números')
    expect(text('tree')).toBe(server.snapshot.treeName)
    expect(text('viewer')).toBe(`Visto como ${viewer.name}`)
    expect(number(find('ancestors'))).toBe(String(stats.distinctAncestors))
    expect(number(find('generations'))).toBe(String(stats.deepestGeneration))
    expect(number(find('oldest'))).toBe('1100')
    expect([...host.querySelectorAll('[data-testid="cover.river"] li')]).toHaveLength(3)

    store.chooseViewer('dad')
    await vi.waitFor(() =>
      expect(number(find('ancestors'))).not.toBe(String(stats.distinctAncestors))
    )
    await fixture.whenStable()
    expect(text('viewer')).not.toBe(`Visto como ${viewer.name}`)
  })

  it('test_a_fact_leads_to_the_person_it_names', async () => {
    const { fixture, find, text } = await render()
    const seen = new Set<string>()
    for (let turn = 0; turn < 6; turn++) {
      const link = find('factPerson')
      if (link !== null) {
        expect(text('fact')).toContain(link.textContent!.trim())
        seen.add(link.getAttribute('href')!)
      }
      find('anotherFact')?.click()
      await fixture.whenStable()
    }

    expect(seen).toContain('/t/glim/persona/myth')
  })

  it('test_the_figure_of_the_surnames_leads_to_their_page', async () => {
    const { find } = await render()

    expect(find('seeSurnames')?.getAttribute('href')).toBe('/t/glim/apellidos')
    expect(find('seeSky')?.getAttribute('href')).toBe('/t/glim/mi-gente/cielo')
    expect(find('seeJourney')?.getAttribute('href')).toBe('/t/glim/lugares/viaje')
  })

  it('test_the_fact_of_the_day_leads_to_all_of_them', async () => {
    const { find } = await render()

    expect(find('allFacts')?.textContent?.trim()).toBe('Ver todos los datos')
    expect(find('allFacts')?.getAttribute('href')).toBe('/t/glim/datos')
  })

  it('test_the_numbers_and_the_fact_of_the_day_can_be_shared', async () => {
    const { host, find, text } = await render()
    const press = (id: string) => find(id)!.querySelector('button')!.click()
    // The numbers are the page's own card, in "Más opciones"; the fact has its own beside it.
    await vi.waitFor(() => expect(allOffered(host, 'share.open')).toHaveLength(2))
    const sharing = TestBed.inject(CardSharing)

    press('shareNumbers')
    expect(sharing.card()).toMatchObject({ headline: 'Mi árbol en números' })
    expect(sharing.card()!.figure).toBe(number(find('ancestors')))
    press('shareFact')
    expect(sharing.card()!.headline).not.toBe('Mi árbol en números')
    const link = find('factPerson')?.textContent?.trim()
    if (link) expect(sharing.card()!.lines[0]).toContain(link)
    expect(text('fact')).toContain('Compartir')
  })

  it('test_the_cover_changes_with_the_language', async () => {
    const { fixture, host, text } = await render()
    const spanish = text('fact')
    TestBed.inject(LanguageService).choose('en')
    await fixture.whenStable()

    expect(host.querySelector('h1')?.textContent).toBe('Your tree in numbers')
    expect(text('fact')).not.toBe(spanish)
  })

  it('test_a_tile_without_data_is_left_out', async () => {
    const tree = fictionalFamily()
    for (const person of tree.persons) {
      person.surname = ''
      person.birth = null
      person.death = null
    }
    const { find, host } = await render(tree)

    expect(find('ancestors')).not.toBeNull()
    for (const id of ['surnames', 'countries', 'oldest']) expect(find(id), id).toBeNull()
    expect(
      [...host.querySelectorAll('dd')].map(({ textContent }) => textContent?.trim())
    ).not.toContain('0')
  })

  it('test_a_viewer_the_server_hides_has_no_blank_name', async () => {
    const tree = fictionalFamily()
    const root = tree.persons.find(({ id }) => id === 'root')!
    root.displayName = ''
    root.givenName = ''
    root.surname = ''
    const { text } = await render(tree)

    expect(text('viewer')).toBe('Visto como un familiar vivo')
  })

  it('test_another_fact_shows_all_of_them_before_it_starts_over', async () => {
    const { fixture, host, find } = await render()
    const sentence = () => host.querySelector('[data-testid="cover.fact"] p')!.textContent!.trim()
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
