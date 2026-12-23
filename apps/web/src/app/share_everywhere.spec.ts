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
import { MemorySnapshotCache } from '../testing/memory-snapshot-cache'
import { appRoutes } from './app.routes'
import { CardSharing } from './core/sharing/card_sharing'
import { SNAPSHOT_CACHE } from './core/tree/snapshot_cache'
import { TreeStore } from './core/tree/tree.store'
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
  ['/hilo', 'thread.share', /generaciones/],
  ['/datos', 'share.open', /./],
  ['/abanico', 'fan.share', /^Conozco a \d+ de mis \d+ antepasados en 5 generaciones/],
  ['/mapa', 'map.share', /mis antepasados/],
  ['/linea-del-tiempo?year=1930', 'timeline.share', /^En 1930 vivían \d+ de mis antepasados\.$/],
  ['/donde-se-corta', 'lineEnds.share', /^Conozco a \d+ de mis \d+ /],
  ['/apellidos', 'surnames.share', /en el orden de siempre/],
  ['/persona/grandpa', 'person.share', /^Íñigo Glimworth$/],
]

describe('sharing from every section', () => {
  let world: () => Promise<WorldMap>

  beforeEach(() => {
    localStorage.clear()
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
    const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)
    const appears = (id: string) => vi.waitFor(() => expect(find(id), id).not.toBeNull())
    const settled = async () => {
      await harness.fixture.whenStable()
      await new Promise((resolve) => setTimeout(resolve, 20))
      await harness.fixture.whenStable()
    }
    const press = async (id: string) => {
      await appears(id)
      const action = find(id)!
      ;(action.matches('button') ? action : action.querySelector<HTMLElement>('button')!).click()
      await settled()
    }
    return {
      ...{ host, find, appears, press, settled, server, harness },
      ...{ sharing: TestBed.inject(CardSharing), store: TestBed.inject(TreeStore) },
    }
  }

  it.each(ACTIONS)('test_every_section_has_a_card_to_send: %s, %s', async (address, id, said) => {
    const { press, sharing } = await visit(address)
    await press(id)

    expect(sharing.cards()).toHaveLength(1)
    expect(sharing.card()!.lines[0]).toMatch(said)
    expect(sharing.card()!.origin).toBe('Del árbol de mi familia')
  })

  it('test_an_open_surname_has_a_card_of_its_own', async () => {
    const { find, press, sharing } = await visit('/apellidos')
    await press('surnames.ranked')
    await press('surnames.shareOne')

    const name = find('surnames.panel')!.textContent!.match(/Quiénes llevan (\S+)/)![1]
    expect(sharing.card()!.headline).toBe(`El apellido ${name}`)
  })

  it('test_a_section_with_nothing_to_say_has_no_action', async () => {
    const living = fictionalFamily()
    // Everybody is alive: the pages have what to show and the cards nobody to tell of.
    for (const person of living.persons) person.living = true
    for (const [address, ready] of [
      ['/mapa', 'map.count'],
      ['/linea-del-tiempo', 'timeline.count'],
      ['/apellidos', 'surnames.orderSummary'],
      ['/persona/grandpa', 'person.header'],
    ]) {
      const { host, appears, settled } = await visit(address, living)
      await appears(ready)
      await settled()
      const actions = [...host.querySelectorAll('[data-testid="share.open"]')]
      expect(actions, address).toEqual([])
      expect(host.querySelector('[data-testid="cover.shareSet"]')).toBeNull()
      TestBed.resetTestingModule()
      document.body.replaceChildren()
    }
  })

  it('test_everybody_alive_is_counted_and_nothing_else_is_told', async () => {
    const living = fictionalFamily()
    for (const person of living.persons) person.living = true
    for (const [address, action] of [
      ['', 'cover.shareNumbers'],
      ['/hilo', 'thread.share'],
    ]) {
      const { press, sharing } = await visit(address, living)
      await press(action)
      expect(sharing.card()!.lines, address).toHaveLength(1)
      expect(sharing.card()!.lines[0]).toMatch(/\d generaciones\.$/)
      expect(sharing.card()!.lines[0]).not.toMatch(/\d{4}|Glimworth/)
      TestBed.resetTestingModule()
      document.body.replaceChildren()
    }
  })

  it('test_a_viewer_without_ancestors_has_nothing_to_send', async () => {
    for (const address of ['', '/hilo', '/abanico', '/donde-se-corta']) {
      const { host, settled } = await visit(address, smallTree({ root: { living: true } }))
      await settled()
      expect(host.textContent!.trim(), address).not.toBe('')
      expect(host.querySelector('[data-testid="share.open"]'), address).toBeNull()
      expect(host.querySelector('[data-testid="cover.shareSet"]')).toBeNull()
      TestBed.resetTestingModule()
      document.body.replaceChildren()
    }
  })

  it('test_a_card_of_places_does_not_say_whether_anybody_is_alive', async () => {
    const living = fictionalFamily()
    for (const person of living.persons) person.living = true
    for (const [address, action] of [
      ['/abanico', 'fan.share'],
      ['/donde-se-corta', 'lineEnds.share'],
    ]) {
      const cards: unknown[] = []
      for (const tree of [fictionalFamily(), living]) {
        const { press, sharing } = await visit(address, tree)
        await press(action)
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
      const { find, press, settled, server, store, sharing } = await visit(
        '/apellidos?count=2',
        parents(false)
      )
      await press('surnames.share')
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

    it('test_another_year_never_sends_the_card_of_the_one_before', async () => {
      const { find, appears, settled, harness, host } = await visit(
        '/linea-del-tiempo?year=1990',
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

      await harness.navigateByUrl('/t/glim/linea-del-tiempo?year=2015')
      await settled()
      expect(find('timeline.count')!.textContent).toContain('2015')
      expect(find('share.open')).toBeNull()
    })
  })

  it.each([
    ['a relative who is no ancestor', '/persona/brother', 'person.header'],
    ['the viewer', '/persona/root', 'person.header'],
    ['the fan of somebody else', '/abanico/dad', 'fan.known'],
  ])('test_what_is_not_mine_to_tell_has_no_action: %s', async (_, address, ready) => {
    const { host, appears, settled } = await visit(address)
    await appears(ready)
    await settled()

    expect(host.querySelector('[data-testid="share.open"]')).toBeNull()
  })

  it('test_a_surname_known_only_from_the_living_has_no_action', async () => {
    const { find, press } = await visit(
      '/apellidos',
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
    const { press, sharing } = await visit('/mapa')
    await press('map.share')

    expect(sharing.card()!.drawing).toBeUndefined()
    expect(sharing.card()!.figure).toMatch(/país/)
  })
})
