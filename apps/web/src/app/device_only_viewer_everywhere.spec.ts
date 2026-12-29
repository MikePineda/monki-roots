import { ErrorHandler } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding, type Route } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import type { TreeData } from '@monkiroots/shared'
import { installFakeCanvas, removeFakeCanvas } from '../testing/fake-canvas'
import { installFakeDialog } from '../testing/fake-dialog'
import { asDesktop } from '../testing/desktop-window'
import { FakeTreeServer, fakeInvitation, fakeNote, fakeVisitor } from '../testing/fake-tree-server'
import { FakeTreeWorker } from '../testing/fake-tree-worker'
import { below } from '../testing/descendants-of'
import { fictionalFamily, fictionalSnapshot } from '../testing/fictional-family'
import { i18nTesting } from '../testing/i18n-testing'
import { MemorySnapshotCache } from '../testing/memory-snapshot-cache'
import { leftOfTheDevice } from '../testing/of-the-device'
import { settledTree } from '../testing/settled-tree'
import { spokenText } from '../testing/spoken-text'
import { appRoutes } from './app.routes'
import { FAN_PATH } from './domain/address/tree_path'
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
  ['thread', '/tiempo/la-linea', 'thread.person'],
  [
    'thread of another grandparent',
    '/tiempo/la-linea?grandparent=2&ranking=documented',
    'thread.person',
  ],
  ['facts', '/datos', 'facts.card'],
  ['person: the chosen ancestor', '/persona/grandpa', 'person.header'],
  ['person: the root', '/persona/root', 'person.header'],
  ['person: a far ancestor', '/persona/myth', 'person.header'],
  ['person: no relative of the viewer', '/persona/mum', 'person.header'],
  ['fan', '/mi-gente/abanico', 'fan.known'],
  ['fan as a table', '/mi-gente/abanico?look=table', 'fan.table'],
  ['fan of somebody', '/mi-gente/abanico/dad', 'fan.known'],
  ['line ends', '/tiempo/donde-se-corta', 'lineEnds.generations'],
  ['timeline', '/tiempo/quien-vivia', 'timeline.count'],
  ['timeline of a year', '/tiempo/quien-vivia?year=1930', 'timeline.count'],
  ['map', '/lugares/mapa', 'map.count'],
  ['surnames', '/apellidos', 'surnames.orderSummary'],
  ['how far back the surnames go', '/apellidos/hasta-donde-llegan', 'surnames.thread'],
  ['the most common surnames', '/apellidos/mas-comunes', 'surnames.ranked'],
  ['surnames by generation', '/apellidos/por-generacion', 'surnames.generations'],
  ['star chart', '/mi-gente/cielo', 'sky.stars'],
  ['star chart as a table', '/mi-gente/cielo?look=table&open=1', 'sky.row'],
  ['journey', '/lugares/viaje', 'journey.sentence'],
  ['journey, a step in', '/lugares/viaje?step=1', 'journey.sentence'],
  ['family tree', '/mi-gente/arbol', 'familyTree.chart'],
  ['family tree as a table', '/mi-gente/arbol?look=table', 'familyTree.table'],
  ['family tree of somebody', '/mi-gente/arbol?focus=dad&look=table', 'familyTree.table'],
  ['search', '/buscar', 'search.surnames'],
  ['who', '/quien-soy', 'who.person'],
  ['the ancestors as a list', '/mi-gente/lista', 'fan.table'],
  ['the countries', '/lugares/paises', 'map.table'],
  ['you and this tree', '/tu', 'you.who'],
  ['the links of this device', '/tu/invitaciones', 'invitations.link'],
  ['who came in', '/tu/buzon', 'inbox.card'],
  ['the notes', '/tu/buzon?list=notes', 'inbox.card'],
]

/**
 * All that a page may say of "you" and of a relative in between, by the shape of the
 * sentence: `N` is a name of the family and `#` a number. A page that says anything else
 * of them fails here, and whoever adds a sentence reads it before adding it to the list.
 */
const MAY_BE_SAID = {
  // Their place in a drawing, in a thread and on a way; what the viewer said each relative
  // in between is to them; and that "you" are alive. Nothing about dates, places or gaps.
  es: new Set<string>([
    // The way to an ancestor on their page, and their children under it on a phone.
    'Llegas así: ⟦you⟧ › N › N',
    'Llegas así: ⟦you⟧ › N › N › N › N › N',
    'Llegas así: ⟦you⟧ › ⟦between⟧ › N',
    'Llegas así: ⟦you⟧ › ⟦between⟧ › N › N › N › N',
    'Llegas así: ⟦you⟧ › ⟦between⟧ › ⟦between⟧ › N',
    'Llegas así: ⟦you⟧ › ⟦between⟧ › ⟦between⟧ › N › N › N › N',
    '⟦between⟧ su hija ⟦between⟧, su hija',
    '⟦you⟧ su hijo o hija ⟦you⟧, su hijo o hija',
    'Abanico de siete generaciones de antepasados. En el centro: ⟦you⟧. La lista tiene a las mismas personas.',
    'Ver el árbol desde ⟦you⟧',
    'Árbol genealógico. En el centro: ⟦you⟧. La vista de tabla tiene los mismos datos.',
    // A row of the thread: the number in the circle, and in words, before the name.
    '# Generación # ⟦between⟧ tu abuela',
    '# Generación # ⟦between⟧ tu madre',
    '# Generación # ⟦between⟧ tu padre',
    '⟦between⟧ Por aquí llegas a esta persona',
    '⟦between⟧ tu abuela',
    '⟦between⟧ tu madre',
    '⟦between⟧ tu padre',
    '⟦between⟧ · tu abuela',
    '⟦between⟧ · tu madre',
    '⟦between⟧ · tu padre',
    '⟦between⟧. tu abuela',
    '⟦between⟧. tu madre',
    '⟦between⟧. tu padre',
    // Somebody with a name under their face in the family tree: what it says aloud, "Tú" in
    // the circle and under it, and the words under an empty ring.
    '⟦between⟧. tu abuela No está en el árbol',
    '⟦between⟧. tu madre No está en el árbol',
    '⟦between⟧. tu padre No está en el árbol',
    '⟦you⟧. ⟦you⟧. Vive ⟦you⟧ ⟦you⟧',
    '⟦you⟧. ⟦you⟧. Vive ⟦you⟧ ⟦you⟧ Vive',
    '⟦you⟧',
    '⟦you⟧ ⟦you⟧ Aquí empieza el hilo',
    '⟦you⟧ Por aquí llegas a esta persona',
    '⟦you⟧ vive',
    '⟦you⟧ ⟦you⟧ vive · Aquí empieza la línea',
    // A row of a list: "Tú" in the circle, as the name and as what they are to themselves.
    '⟦you⟧ ⟦you⟧ ⟦you⟧',
    // The first row of the nearest stars, as a table: who looks, and that they are alive.
    '⟦you⟧ ⟦you⟧ ⟦you⟧ · vive',
    // The way to the page about them, with the count of whoever keeps the tree.
    '⟦you⟧ # # nuevo',
  ]),
  en: new Set<string>([
    'You get there like this: ⟦you⟧ › N › N',
    'You get there like this: ⟦you⟧ › N › N › N › N › N',
    'You get there like this: ⟦you⟧ › ⟦between⟧ › N',
    'You get there like this: ⟦you⟧ › ⟦between⟧ › N › N › N › N',
    'You get there like this: ⟦you⟧ › ⟦between⟧ › ⟦between⟧ › N',
    'You get there like this: ⟦you⟧ › ⟦between⟧ › ⟦between⟧ › N › N › N › N',
    '⟦between⟧ their daughter ⟦between⟧, their daughter',
    '⟦you⟧ their child ⟦you⟧, their child',
    'Family tree. In the middle: ⟦you⟧. The table view has the same data.',
    'Fan of seven generations of ancestors. In the middle: ⟦you⟧. The list has the same people.',
    'See the tree from ⟦you⟧',
    '# Generation # ⟦between⟧ your father',
    '# Generation # ⟦between⟧ your grandmother',
    '# Generation # ⟦between⟧ your mother',
    '⟦between⟧ This is how you reach this person',
    '⟦between⟧ your father',
    '⟦between⟧ your grandmother',
    '⟦between⟧ your mother',
    '⟦between⟧ · your father',
    '⟦between⟧ · your grandmother',
    '⟦between⟧ · your mother',
    '⟦between⟧. your father',
    '⟦between⟧. your grandmother',
    '⟦between⟧. your mother',
    '⟦you⟧',
    '⟦you⟧ ⟦you⟧ The thread begins here',
    '⟦you⟧ This is how you reach this person',
    '⟦you⟧ living',
    '⟦you⟧ ⟦you⟧ living · The line begins here',
    '⟦you⟧ ⟦you⟧ ⟦you⟧',
    '⟦you⟧. ⟦you⟧. Living ⟦you⟧ ⟦you⟧',
    '⟦you⟧ # # new',
  ]),
}

/** A question that failed, and a person, a centre or a focus that the tree does not have. */
const FAILURES = ['$="ailed"', '="person.unknown"', '="fan.unknown"', '="familyTree.unknown"']
  .map((test) => `[data-testid${test}]`)
  .join(', ')

/**
 * A child, a grandchild and a great-grandchild, each of one person of the tree and of that
 * person with the partner the tree has beside them.
 */
const VIEWERS: [name: string, viewer: DescendantViewer][] = [
  ['a child of one', below('dad', 1)],
  ['a child of two', below('dad', 1, 'mum')],
  ['a grandchild of one', below('grandpa', 2)],
  ['a grandchild of two', below('grandpa', 2, 'grandma')],
  ['a great-grandchild of one', below('grandpa', 3)],
  ['a great-grandchild of two', below('grandpa', 3, 'grandma')],
]

/**
 * What stands on a page in the place of the two names that the catalogs have for whoever
 * exists on a device only. No sentence is looked for by its words, which change: wherever
 * one of these marks ends up, the sentence around it is one about them.
 */
const YOU = '⟦you⟧'
const BETWEEN = '⟦between⟧'
interface Texts {
  [key: string]: string | Texts
}
const marked = (catalog: { viewer: { you: string; between: string } }) => {
  const { you, between } = catalog.viewer
  // Wherever a catalog has the same word for the same person, under any key.
  const mark = (texts: Texts) => {
    for (const [key, text] of Object.entries(texts)) {
      if (typeof text !== 'string') mark(text)
      else if (text.toLowerCase() === you.toLowerCase()) texts[key] = YOU
      else if (text.toLowerCase() === between.toLowerCase()) texts[key] = BETWEEN
    }
  }
  mark(catalog as unknown as Texts)
}

/** A sentence is what one of these holds: a row, a heading, a line of text, something to press. */
const SENTENCE = 'li, tr, p, h1, h2, h3, h4, dt, dd, a, button, figcaption, caption, label, summary'
const SPOKEN_ATTRIBUTES = ['aria-label', 'aria-description', 'title', 'alt']

/** The names of the family, which say nothing about the viewer: a sentence is told by its shape. */
const NAMES = fictionalFamily()
  .persons.flatMap(({ givenName, surname }) => [`${givenName} ${surname}`, givenName, surname])
  .filter((name) => name.trim() !== '')
  .sort((a, b) => b.length - a.length)

function shape(sentence: string): string {
  let said = sentence.replace(/\s+/g, ' ').trim()
  for (const name of NAMES) {
    const whole = new RegExp(
      `(?<!\\p{L})${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`,
      'gu'
    )
    said = said.replace(whole, 'N')
  }
  return said.replace(/\d+/g, '#')
}

/** Every sentence of the page that names "you" or a relative in between, by its shape. */
function sentencesAbout(host: HTMLElement): string[] {
  const found = new Set<string>()
  const isAbout = (text: string | null) => !!text && (text.includes(YOU) || text.includes(BETWEEN))
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (!isAbout(node.textContent)) continue
    found.add(shape(spokenText(node.parentElement!.closest(SENTENCE) ?? node.parentElement)))
  }
  for (const element of host.querySelectorAll('*')) {
    for (const name of SPOKEN_ATTRIBUTES) {
      const value = element.getAttribute(name)
      if (isAbout(value)) found.add(shape(value!))
    }
  }
  return [...found].sort()
}

/**
 * Somebody the tree does not have walks all of it. No page may throw, ask the worker
 * something it refuses, miss a translation, or let an id of the device reach the page or
 * its address: those ids are no person, and the next reader of a link would not have them.
 */
describe('every page, seen by somebody who is not in the tree', () => {
  let errors: unknown[]
  let leaveTheDesktop: (() => void) | undefined
  const SAID = { es: new Set<string>(), en: new Set<string>() }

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
    leaveTheDesktop?.()
    leaveTheDesktop = undefined
  })

  async function visit(
    address: string,
    viewer: DescendantViewer,
    tree: TreeData = fictionalFamily()
  ) {
    localStorage.setItem(viewerStorageKey('glim'), rememberedDescendant(viewer))
    const server = new FakeTreeServer()
    server.unlocked = true
    server.invitations = [fakeInvitation()]
    // Only whoever keeps the tree has an inbox and the page "Who am I?".
    server.keeper = /^\/(?:tu\/buzon|quien-soy)/.test(address)
    server.visitors = [fakeVisitor()]
    server.notes = [fakeNote({ visitor: fakeVisitor() })]
    server.snapshot = fictionalSnapshot(tree)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
    TestBed.configureTestingModule({
      imports: [i18nTesting(marked)],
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

  const nothingOfTheDeviceShows = (host: HTMLElement, where: string, viewer: DescendantViewer) => {
    const address = TestBed.inject(Router).url
    expect(errors, `${where}: errors`).toEqual([])
    expect(refused, `${where}: questions refused`).toEqual([])
    expect(
      [...host.querySelectorAll(FAILURES)].map((element) => element.getAttribute('data-testid')),
      `${where}: failures on screen`
    ).toEqual([])
    // The ids and what the device remembers, in every way they could be written.
    for (const text of [document.body.innerHTML, address, document.title]) {
      expect(leftOfTheDevice(text, viewer), `${where}: of the device`).toEqual([])
    }
    // Nobody of this family hides a name: a living relative here would be one of the device.
    expect(spokenText(host), `${where}: somebody of the device as a living relative`).not.toMatch(
      /Familiar vivo|Living relative|un familiar vivo|a living relative/
    )
    // Whoever has no name gets words in its place: no row is a blank.
    for (const row of host.querySelectorAll(
      'a[rt-list-row], button[rt-list-row], [rt-person-row]'
    )) {
      expect(spokenText(row as HTMLElement).trim(), `${where}: a blank row`).not.toBe('')
    }
  }

  it('test_the_walk_covers_every_page_of_a_tree', () => {
    const tree = appRoutes(false).find(({ path }) => path === 't/:slug')!
    const pages = tree.children!.filter((route: Route) => route.loadComponent !== undefined)
    const walked = PAGES.map(([, address]) => address.split('?')[0].slice(1))

    for (const { path, data } of pages) {
      // The fan has a matcher and no path: its address, alone or around somebody.
      const shape = path === undefined ? `${FAN_PATH}(/[^/]+)?` : path.replace(/:[^/]+/g, '[^/]+')
      const isWalked = walked.some((address) => new RegExp(`^${shape}$`).test(address))
      expect(isWalked, `${String(data?.['view'])} (${path ?? FAN_PATH}) is not walked`).toBe(true)
    }
  })

  // The page of a person draws the family on a phone and lists it on a desktop.
  const atBothSizes = [
    ...PAGES.map((page) => [...page, 'phone'] as const),
    ...PAGES.filter(([name]) => name.startsWith('person')).map(
      (page) => [...page, 'desktop'] as const
    ),
  ]

  describe.each(VIEWERS)('%s', (_, viewer) => {
    it.each(atBothSizes)(
      'test_a_device_only_viewer_sees_every_page_without_an_error_or_an_id_of_the_device: %s, %s, %s, %s',
      async (name, address, part, size) => {
        if (size === 'desktop') leaveTheDesktop = asDesktop()
        const { host, appears, settled, store, harness } = await visit(address, viewer)
        await vi.waitFor(() => expect(FakeTreeWorker.started).toHaveLength(1))
        listenToTheWorker()
        await appears(part)
        await settled()

        const onlyWhatMayBeSaid = (language: 'es' | 'en', said: string[]) => {
          expect(
            said.filter((sentence) => !MAY_BE_SAID[language].has(sentence)),
            `${name} (${language}): said of "you" or of a relative in between`
          ).toEqual([])
        }

        expect(store.viewer()).toBe(DEVICE_VIEWER_ID)
        nothingOfTheDeviceShows(host, `${name} (es)`, viewer)
        const inSpanish = sentencesAbout(host)

        TestBed.inject(LanguageService).choose('en')
        await harness.fixture.whenStable()
        await settled()
        nothingOfTheDeviceShows(host, `${name} (en)`, viewer)
        const inEnglish = sentencesAbout(host)
        for (const sentence of inSpanish) SAID.es.add(sentence)
        for (const sentence of inEnglish) SAID.en.add(sentence)
        onlyWhatMayBeSaid('es', inSpanish)
        onlyWhatMayBeSaid('en', inEnglish)
      }
    )
  })

  /**
   * Below somebody whose parents nobody recorded, the viewer still has an ancestor in the
   * tree: no page may fall back to "we do not know your parents yet", which is said of a
   * tree that has nobody above its viewer and asks for somebody to be added.
   */
  describe.each([1, 2, 3] as const)('%i below somebody whose parents nobody recorded', (steps) => {
    const viewer = below('grandma', steps)
    const empty = new Set<string>()

    it.each(PAGES)(
      'test_a_page_is_drawn_or_says_what_is_true_of_the_ancestors_the_tree_has: %s',
      async (name, address, part) => {
        // Nobody is above her: the sky has the nearest stars and no constellation to open.
        const { host, settled } = await visit(address.replace('open=1', 'open=0'), viewer)
        await vi.waitFor(() => expect(FakeTreeWorker.started).toHaveLength(1))
        listenToTheWorker()
        const drawn = `[data-testid="${part}"], [data-testid$=".empty"]`
        await vi.waitFor(() => expect(host.querySelector(drawn), name).not.toBeNull())
        await settled()

        nothingOfTheDeviceShows(host, name, viewer)
        const said = sentencesAbout(host)
        for (const sentence of said) SAID.es.add(sentence)
        expect(
          said.filter((sentence) => !MAY_BE_SAID.es.has(sentence)),
          `${name}: said of "you" or of a relative in between`
        ).toEqual([])
        for (const state of host.querySelectorAll('[data-testid$=".empty"]')) {
          empty.add(state.getAttribute('data-testid')!)
        }
      }
    )

    it('test_only_what_the_tree_lacks_of_its_own_persons_leaves_a_page_empty', () => {
      // Nobody wrote where that ancestor was born, so the map has no country. A child of
      // hers has no grandparent in the tree, as a recorded child would not: no thread.
      // Further below, her line is the thread. Nothing else is empty at any distance.
      const lacking = steps === 1 ? ['map.empty', 'thread.empty'] : ['map.empty']

      expect([...empty].sort()).toEqual(lacking)
    })
  })

  it('test_every_sentence_of_the_list_is_still_said_somewhere', () => {
    // It runs last: a sentence that no page says any more leaves the list with the page.
    for (const language of ['es', 'en'] as const) {
      expect(
        [...MAY_BE_SAID[language]].filter((sentence) => !SAID[language].has(sentence))
      ).toEqual([])
    }
  })
})
