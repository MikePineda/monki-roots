import { TestBed } from '@angular/core/testing'
import { provideRouter, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import type { TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { installFakeCanvas, removeFakeCanvas } from '../testing/fake-canvas'
import { installFakeDialog } from '../testing/fake-dialog'
import { FakeTreeServer } from '../testing/fake-tree-server'
import { FakeTreeWorker } from '../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../testing/fictional-family'
import { i18nTesting } from '../testing/i18n-testing'
import { allOffered, offered } from '../testing/more-options'
import { MemorySnapshotCache } from '../testing/memory-snapshot-cache'
import { answeredQuestions, settledTree } from '../testing/settled-tree'
import { notAFirstVisit } from '../testing/who-is-asked'
import { appRoutes } from './app.routes'
import { CardSharing } from './core/sharing/card_sharing'
import { SNAPSHOT_CACHE } from './core/tree/snapshot_cache'
import type { TreeQueryKind } from './core/tree/tree_queries'
import { TreeStore } from './core/tree/tree.store'
import { WorkerTreeEngine } from './core/tree/worker_tree_engine'
import { WorldMapClient } from './core/world/world_map.client'
import type { WorldMap } from './domain/origins/world_map'

const WORLD: WorldMap = {
  ...{ width: 8, height: 4, outline: 'M0 0h8v4h-8Z', graticule: 'M0 0', land: 'M0 0' },
  countries: [],
}

/** Every page that can be sent, its action and what its card says. */
const ACTIONS: [address: string, action: string, said: RegExp][] = [
  ['', 'cover.shareNumbers', /^\d+ antepasados conocidos/],
  ['', 'cover.shareFact', /./],
  ['/tiempo/la-linea', 'thread.share', /generaciones/],
  ['/datos', 'share.open', /./],
  ['/mi-gente/abanico', 'fan.share', /^Conozco a \d+ de mis \d+ antepasados en 5 generaciones/],
  ['/lugares/mapa', 'map.share', /mis antepasados/],
  ['/tiempo/quien-vivia?year=1930', 'timeline.share', /^En 1930 vivían \d+ de mis antepasados\.$/],
  ['/tiempo/donde-se-corta', 'lineEnds.share', /^Conozco a \d+ de mis \d+ /],
  ['/apellidos', 'surnames.share', /en el orden de siempre/],
  ['/mi-gente/cielo', 'sky.share', /estrella/],
  ['/persona/grandpa', 'person.share', /^Íñigo Glimworth$/],
]

/** The kinds of question that the worker was asked about a year. */
const questionsAbout = (year: number) =>
  FakeTreeWorker.started
    .at(-1)!
    .requests.flatMap((request) => (request.type === 'query' ? [request.query] : []))
    .filter((query) => 'year' in query && query.year === year)
    .map(({ kind }) => kind)

describe('sharing from every section', () => {
  let world: () => Promise<WorldMap>

  beforeEach(() => {
    localStorage.clear()
    // Not a first visit: what a tree asks before its pages has a spec of its own.
    notAFirstVisit()
    installFakeDialog()
    installFakeCanvas()
    vi.stubGlobal('Worker', FakeTreeWorker)
    world = async () => WORLD
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
    removeFakeCanvas()
  })

  async function visit(address: string, tree: TreeData = fictionalFamily()) {
    const server = new FakeTreeServer()
    server.unlocked = true
    server.snapshot = fictionalSnapshot(tree)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(appRoutes(false), withComponentInputBinding()),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
        { provide: WorldMapClient, useValue: { load: () => world() } },
      ],
    })
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(`/t/glim${address}`)
    // The card of a page is the "Compartir" of its "Más opciones", which is opened to look.
    const find = (id: string) => offered(host, id)
    const appears = (id: string) => vi.waitFor(() => expect(find(id), id).not.toBeNull())
    const settled = () => settledTree(harness.fixture)
    const press = async (id: string) => {
      await appears(id)
      const action = find(id)!
      ;(action.matches('button') ? action : action.querySelector<HTMLElement>('button')!).click()
      await settled()
    }
    const sharing = TestBed.inject(CardSharing)
    const pressForCard = async (id: string) => {
      await press(id)
      await vi.waitFor(() => expect(sharing.card(), id).not.toBeNull())
    }
    return {
      ...{ host, find, appears, press, pressForCard, settled, server, harness },
      ...{ sharing, store: TestBed.inject(TreeStore) },
    }
  }

  it.each(ACTIONS)('test_every_section_has_a_card_to_send: %s, %s', async (address, id, said) => {
    const { pressForCard, sharing } = await visit(address)
    await pressForCard(id)

    expect(sharing.cards()).toHaveLength(1)
    expect(sharing.card()!.lines[0]).toMatch(said)
    expect(sharing.card()!.origin).toBe('Del árbol de mi familia')
  })

  it('test_an_open_surname_has_a_card_of_its_own', async () => {
    const { find, press, pressForCard, sharing } = await visit('/apellidos/mas-comunes')
    await press('surnames.ranked')
    await pressForCard('surnames.shareOne')

    const name = find('surnames.panel')!.textContent!.match(/Quiénes llevan (\S+)/)![1]
    expect(sharing.card()!.headline).toBe(`El apellido ${name}`)
  })

  it('test_a_section_with_nothing_to_say_has_no_action', async () => {
    const living = fictionalFamily()
    // Everybody is alive: the pages have what to show and the cards nobody to tell of.
    for (const person of living.persons) person.living = true
    for (const [address, ready] of [
      ['', 'cover.ancestors'],
      ['/tiempo/la-linea', 'thread.person'],
      ['/mi-gente/abanico', 'fan.known'],
      ['/tiempo/donde-se-corta', 'lineEnds.generations'],
      ['/lugares/mapa', 'map.count'],
      ['/tiempo/quien-vivia', 'timeline.count'],
      ['/apellidos', 'surnames.orderSummary'],
      ['/mi-gente/cielo', 'sky.stars'],
      ['/persona/grandpa', 'person.header'],
    ]) {
      const { host, find, appears, settled } = await visit(address, living)
      await appears(ready)
      await settled()
      expect(allOffered(host, 'share.open'), address).toEqual([])
      // Nothing to send, so nothing to open, but where the drawing has options of its own.
      const hasOptions = [
        ...['/mi-gente/abanico', '/mi-gente/cielo', '/lugares/mapa'],
        ...['/tiempo/la-linea', '/tiempo/donde-se-corta', '/tiempo/quien-vivia'],
      ].includes(address)
      expect(find('moreOptions.open') !== null, address).toBe(hasOptions)
      expect(find('cover.shareSet')).toBeNull()
      TestBed.resetTestingModule()
      document.body.replaceChildren()
    }
  })

  it('test_a_card_of_places_does_not_say_whether_anybody_is_alive', async () => {
    const living = fictionalFamily()
    // Of all the ancestors only the founder died.
    for (const person of living.persons) person.living = person.id !== 'founder'
    for (const [address, action] of [
      ['/mi-gente/abanico', 'fan.share'],
      ['/tiempo/donde-se-corta', 'lineEnds.share'],
      ['/mi-gente/cielo', 'sky.share'],
    ]) {
      const cards: unknown[] = []
      for (const tree of [fictionalFamily(), living]) {
        const { pressForCard, sharing } = await visit(address, tree)
        await pressForCard(action)
        cards.push(sharing.card())
        TestBed.resetTestingModule()
        document.body.replaceChildren()
      }
      expect(cards[1], address).toEqual(cards[0])
      expect(JSON.stringify(cards[0])).not.toMatch(/ya no están/)
    }
  })

  describe('a card on offer answers what the page shows now', () => {
    /** Only the mother died, and nobody knows her parents. Those of the father live. */
    const parents = (isMotherLiving: boolean) =>
      smallTree({
        root: { father: 'dad', mother: 'mum', surname: 'Glimworth Tarnablix', living: true },
        dad: { father: 'pa', mother: 'ma', surname: 'Glimworth Skrindle', living: true },
        pa: { surname: 'Glimworth', living: true },
        ma: { surname: 'Skrindle', living: true },
        mum: {
          ...{ surname: 'Tarnablix', born: 1950, living: isMotherLiving },
          ...(!isMotherLiving && { died: 2001 }),
        },
      })

    it('test_a_newer_tree_where_somebody_is_alive_takes_their_card_away', async () => {
      const { find, pressForCard, settled, server, store, sharing } = await visit(
        '/apellidos?count=2',
        parents(false)
      )
      await pressForCard('surnames.share')
      expect(JSON.stringify(sharing.card())).toContain('Tarnablix')

      server.snapshot = fictionalSnapshot(parents(true))
      server.snapshotVersion = 2
      await store.refresh()
      await settled()

      expect(find('surnames.orderSummary')).not.toBeNull()
      expect(find('share.open')).toBeNull()
    })

    it('test_another_viewer_never_sends_the_surnames_of_the_one_before', async () => {
      const { host, find, appears, settled, store } = await visit(
        '/apellidos?count=2',
        parents(false)
      )
      await appears('surnames.share')
      expect(store.chooseViewer('dad')).toBe(true)
      await settled()
      expect(host.textContent).toContain('Skrindle')

      expect(find('share.open')).toBeNull()
    })

    /** The next answers of one kind wait until they are let go. */
    function hold(kind: TreeQueryKind): () => void {
      let release: () => void = () => undefined
      const released = new Promise<void>((resolve) => (release = resolve))
      const ask = WorkerTreeEngine.prototype.ask as (query: object) => Promise<never>
      vi.spyOn(WorkerTreeEngine.prototype, 'ask').mockImplementation(async function (
        this: WorkerTreeEngine,
        query: { kind: TreeQueryKind }
      ) {
        if (query.kind === kind) await released
        return ask.call(this, query)
      })
      return release
    }

    it('test_the_card_of_a_year_waits_for_the_count_on_the_page', async () => {
      const { find, appears, settled, harness } = await visit(
        '/tiempo/quien-vivia?year=1990',
        parents(false)
      )
      await appears('timeline.share')
      const release = hold('aliveInYear')
      const count = find('timeline.count')!.textContent
      void harness.navigateByUrl('/t/glim/tiempo/quien-vivia?year=1980')
      await vi.waitFor(() =>
        expect(document.querySelector<HTMLInputElement>('input[type="range"]')!.value).toBe('1980')
      )
      // The page as a whole is not settled: its count is held back.
      await vi.waitFor(() => expect(questionsAbout(1980)).toContain('cardTimeline'))
      await answeredQuestions()
      harness.fixture.detectChanges()

      // The card of 1980 is here, and the page still counts who was alive in 1990.
      expect(find('timeline.count')!.textContent).toBe(count)
      expect(find('share.open')).toBeNull()
      release()
      await settled()
      await appears('timeline.share')
    })

    it('test_the_card_of_the_surnames_waits_for_the_list_on_the_page', async () => {
      const { find, appears, settled, harness } = await visit('/apellidos?count=2')
      await appears('surnames.share')
      const release = hold('surnameOrder')
      const summary = find('surnames.orderSummary')!.textContent
      void harness.navigateByUrl('/t/glim/apellidos?count=4')
      await vi.waitFor(() => {
        harness.fixture.detectChanges()
        expect(find('surnames.level.4')!.getAttribute('aria-pressed')).toBe('true')
      })

      // Four are chosen, and the list of two is still on screen.
      expect(find('surnames.orderSummary')!.textContent).toBe(summary)
      expect(find('share.open')).toBeNull()
      release()
      await settled()
      await appears('surnames.share')
    })

    it('test_another_year_never_sends_the_card_of_the_one_before', async () => {
      const { find, appears, settled, harness, host } = await visit(
        '/tiempo/quien-vivia?year=1990',
        parents(false)
      )
      await appears('timeline.share')
      const slider = host.querySelector<HTMLInputElement>('input[type="range"]')!
      slider.value = '1980'
      slider.dispatchEvent(new Event('input'))
      harness.fixture.detectChanges()
      // The page follows the finger, and the card waits until it rests.
      expect(find('share.open')).toBeNull()
      await appears('timeline.share')

      await harness.navigateByUrl('/t/glim/tiempo/quien-vivia?year=2015')
      await settled()
      expect(find('timeline.count')!.textContent).toContain('2015')
      expect(find('share.open')).toBeNull()
    })
  })

  it.each([
    ['a relative who is no ancestor', '/persona/brother', 'person.header'],
    ['the viewer', '/persona/root', 'person.header'],
    ['the fan of somebody else', '/mi-gente/abanico/dad', 'fan.known'],
  ])('test_what_is_not_mine_to_tell_has_no_action: %s', async (_, address, ready) => {
    const { find, appears, settled } = await visit(address)
    await appears(ready)
    await settled()

    expect(find('share.open')).toBeNull()
  })

  it('test_a_surname_known_only_from_the_living_has_no_action', async () => {
    const { find, press } = await visit(
      '/apellidos/mas-comunes',
      smallTree({
        root: { father: 'dad', mother: 'mum', surname: 'Glimworth', living: true },
        dad: { surname: 'Glimworth', living: true },
        mum: { surname: 'Tarnablix', born: 1950, died: 2001 },
      })
    )
    const open = async (surname: string) => {
      const rows = [...document.querySelectorAll<HTMLElement>('[data-testid="surnames.ranked"]')]
      rows.find((row) => row.textContent!.includes(surname))!.click()
      await vi.waitFor(() =>
        expect(find('surnames.panel')?.textContent).toContain(`llevan ${surname}`)
      )
    }
    await vi.waitFor(() => expect(find('surnames.ranked')).not.toBeNull())
    await open('Tarnablix')
    await press('surnames.shareOne')
    await open('Glimworth')

    await vi.waitFor(() => expect(find('surnames.shareOne')).toBeNull())
  })

  it('test_my_tree_goes_in_five_cards_from_the_cover', async () => {
    const { find, appears, press, sharing } = await visit('')
    await appears('cover.shareSet')
    expect(find('cover.shareSet')!.textContent!.trim()).toBe('Mi árbol en 5 tarjetas')

    await press('cover.shareSet')
    await vi.waitFor(() => expect(sharing.cards()).toHaveLength(5))
    expect(sharing.cards().map(({ drawing }) => drawing?.kind ?? 'words')).toEqual([
      ...['words', 'words', 'fan', 'map', 'ledger'],
    ])
  })

  it('test_a_set_never_opens_over_another_tree', async () => {
    let arrive: (map: WorldMap) => void = () => undefined
    world = () => new Promise((resolve) => (arrive = resolve))
    const { appears, press, settled, store, sharing } = await visit('')
    await appears('cover.shareSet')
    await press('cover.shareSet')
    expect(sharing.cards()).toEqual([])

    // The same page stays on screen while another tree opens in it.
    vi.spyOn(store, 'slug').mockReturnValue('other')
    arrive(WORLD)
    await settled()
    expect(sharing.cards()).toEqual([])
  })

  it('test_without_the_shapes_the_map_is_told_in_words', async () => {
    world = () => Promise.reject(new Error('offline'))
    const { pressForCard, sharing } = await visit('/lugares/mapa')
    await pressForCard('map.share')

    expect(sharing.card()!.drawing).toBeUndefined()
    expect(sharing.card()!.figure).toMatch(/país/)
  })
})
