import { ErrorHandler } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding, type Route } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import type { TreeData } from '@monkiroots/shared'
import { installFakeCanvas, removeFakeCanvas } from '../testing/fake-canvas'
import { installFakeDialog } from '../testing/fake-dialog'
import { FakeTreeServer } from '../testing/fake-tree-server'
import { FakeTreeWorker } from '../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../testing/fictional-family'
import { i18nTesting } from '../testing/i18n-testing'
import { MemorySnapshotCache } from '../testing/memory-snapshot-cache'
import { settledTree } from '../testing/settled-tree'
import { spokenText } from '../testing/spoken-text'
import { appRoutes } from './app.routes'
import { LanguageService } from './core/i18n/language.service'
import { SNAPSHOT_CACHE } from './core/tree/snapshot_cache'
import { TreeStore } from './core/tree/tree.store'
import { viewerStorageKey } from './core/tree/viewer.storage'
import type { TreeWorkerResponse } from './core/tree/tree_worker_protocol'
import { WorldMapClient } from './core/world/world_map.client'
import type { WorldMap } from './domain/origins/world_map'
import type { DescendantViewer } from './domain/tree/descendant_viewer'
import { DEVICE_VIEWER_ID } from './domain/tree/device_only_person'
import { rememberedDescendant } from './domain/tree/remembered_viewer'

const WORLD: WorldMap = {
  ...{ width: 8, height: 4, outline: 'M0 0h8v4h-8Z', graticule: 'M0 0', land: 'M0 0' },
  countries: [],
}

/** Every page of a tree, in each of its looks, and something that is on it once it is drawn. */
const PAGES: [name: string, address: string, part: string][] = [
  ['cover', '', 'cover.fact'],
  ['thread', '/hilo', 'thread.person'],
  ['thread of another grandparent', '/hilo?grandparent=2&ranking=documented', 'thread.person'],
  ['facts', '/datos', 'facts.card'],
  ['person: the chosen ancestor', '/persona/grandpa', 'person.header'],
  ['person: the root', '/persona/root', 'person.header'],
  ['person: a far ancestor', '/persona/myth', 'person.header'],
  ['person: no relative of the viewer', '/persona/mum', 'person.header'],
  ['fan', '/abanico', 'fan.known'],
  ['fan as a table', '/abanico?look=table', 'fan.table'],
  ['fan of somebody', '/abanico/dad', 'fan.known'],
  ['line ends', '/donde-se-corta', 'lineEnds.summary'],
  ['timeline', '/linea-del-tiempo', 'timeline.count'],
  ['timeline of a year', '/linea-del-tiempo?year=1930', 'timeline.count'],
  ['map', '/mapa', 'map.count'],
  ['surnames', '/apellidos', 'surnames.orderSummary'],
  ['star chart', '/carta-celeste', 'sky.stars'],
  ['star chart as a table', '/carta-celeste?look=table&open=1', 'sky.row'],
  ['journey', '/viaje', 'journey.sentence'],
  ['journey, a step in', '/viaje?step=1', 'journey.sentence'],
  ['family tree', '/arbol', 'familyTree.chart'],
  ['family tree as a table', '/arbol?look=table', 'familyTree.table'],
  ['family tree of somebody', '/arbol?focus=dad&look=table', 'familyTree.table'],
  ['search', '/buscar', 'search.surnames'],
  ['who', '/quien-soy', 'who.person'],
]

/** A question that failed, and a person, a centre or a focus that the tree does not have. */
const FAILURES = ['$="ailed"', '="person.unknown"', '="fan.unknown"', '="familyTree.unknown"']
  .map((test) => `[data-testid${test}]`)
  .join(', ')

/** Drawn around somebody of the tree, whose father's and mother's sides the tree does know. */
const AROUND_SOMEBODY_ELSE = ['fan of somebody', 'family tree of somebody']
/** A side of the family, which nobody named for a viewer two or three generations below. */
const A_SIDE = /\b(patern\w*|matern\w*|father['’]s|mother['’]s)\b/i

const VIEWERS: [name: string, viewer: DescendantViewer][] = [
  ['a child', { personId: 'dad', steps: 1 }],
  ['a grandchild', { personId: 'grandpa', steps: 2 }],
  ['a great-grandchild', { personId: 'grandpa', steps: 3 }],
]

/**
 * Somebody the tree does not have walks all of it. No page may throw, ask the worker
 * something it refuses, miss a translation, or let an id of the device reach the page or
 * its address: those ids are no person, and the next reader of a link would not have them.
 */
describe('every page, seen by somebody who is not in the tree', () => {
  let errors: unknown[]

  beforeEach(() => {
    localStorage.clear()
    installFakeDialog()
    installFakeCanvas()
    vi.stubGlobal('Worker', FakeTreeWorker)
    FakeTreeWorker.started.length = 0
    errors = []
    vi.spyOn(console, 'error').mockImplementation((...said) => void errors.push(said))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
    removeFakeCanvas()
  })

  async function visit(
    address: string,
    viewer: DescendantViewer,
    tree: TreeData = fictionalFamily()
  ) {
    localStorage.setItem(viewerStorageKey('glim'), rememberedDescendant(viewer))
    const server = new FakeTreeServer()
    server.unlocked = true
    server.snapshot = fictionalSnapshot(tree)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(appRoutes(false), withComponentInputBinding()),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
        { provide: WorldMapClient, useValue: { load: async () => WORLD } },
        {
          provide: ErrorHandler,
          useValue: { handleError: (error: unknown) => errors.push(error) },
        },
      ],
    })
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(`/t/glim${address}`)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const appears = (id: string) => vi.waitFor(() => expect(all(id), id).not.toEqual([]))
    const settled = () => settledTree(harness.fixture)
    return { harness, host, all, appears, settled, store: TestBed.inject(TreeStore) }
  }

  /** What the worker refused to answer, by its code. */
  const refused: string[] = []
  const listenToTheWorker = () => {
    refused.length = 0
    const started = FakeTreeWorker.started.at(-1)!
    started.addEventListener('message', (event) => {
      const answer = (event as MessageEvent<TreeWorkerResponse>).data
      if (!answer.ok) refused.push(answer.code)
    })
  }

  const nothingOfTheDeviceShows = (host: HTMLElement, where: string) => {
    const address = TestBed.inject(Router).url
    expect(errors, `${where}: errors`).toEqual([])
    expect(refused, `${where}: questions refused`).toEqual([])
    expect(
      [...host.querySelectorAll(FAILURES)].map((element) => element.getAttribute('data-testid')),
      `${where}: failures on screen`
    ).toEqual([])
    // The ids, as they are and as an address writes them.
    for (const text of [document.body.innerHTML, address, document.title]) {
      expect(text, `${where}: an id of the device`).not.toMatch(
        /device\S{1,9}(you|between)|descendant\S{1,9}[123]/i
      )
    }
    // Nobody of this family hides a name: a living relative here would be one of the device.
    expect(spokenText(host), `${where}: somebody of the device as a living relative`).not.toMatch(
      /Familiar vivo|Living relative|un familiar vivo|a living relative/
    )
    // Whoever has no name gets words in its place: no row is a blank.
    for (const row of host.querySelectorAll('a[rt-list-row], button[rt-list-row]')) {
      expect(spokenText(row as HTMLElement).trim(), `${where}: a blank row`).not.toBe('')
    }
  }

  it('test_the_walk_covers_every_page_of_a_tree', () => {
    const tree = appRoutes(false).find(({ path }) => path === 't/:slug')!
    const pages = tree.children!.filter((route: Route) => route.loadComponent !== undefined)
    const first = (address: string) => address.split(/[/?]/)[1] ?? ''
    const walked = new Set(PAGES.map(([, address]) => first(address)))

    for (const { path, data } of pages) {
      // The fan has a matcher and no path: its key says which page it is.
      const page = path === undefined ? 'abanico' : path.split('/')[0]
      expect([...walked], `${String(data?.['view'])} is not walked`).toContain(page)
    }
  })

  describe.each(VIEWERS)('%s', (_, viewer) => {
    it.each(PAGES)(
      'test_a_device_only_viewer_sees_every_page_without_an_error_or_an_id_of_the_device: %s',
      async (name, address, part) => {
        const { host, appears, settled, store, harness } = await visit(address, viewer)
        await vi.waitFor(() => expect(FakeTreeWorker.started).toHaveLength(1))
        listenToTheWorker()
        await appears(part)
        await settled()

        const noSideIsNamed = (where: string) => {
          if (viewer.steps === 1 || AROUND_SOMEBODY_ELSE.includes(name)) return
          expect(spokenText(host).match(A_SIDE)?.[0], `${where}: a side nobody named`).toBe(
            undefined
          )
        }

        expect(store.viewer()).toBe(DEVICE_VIEWER_ID)
        nothingOfTheDeviceShows(host, `${name} (es)`)
        noSideIsNamed(`${name} (es)`)

        TestBed.inject(LanguageService).choose('en')
        await harness.fixture.whenStable()
        await settled()
        nothingOfTheDeviceShows(host, `${name} (en)`)
        noSideIsNamed(`${name} (en)`)
      }
    )
  })
})
