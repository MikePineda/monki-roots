import { Location } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { buildTreeGraph, longestLines, type TreeData } from '@monkiroots/shared'
import { CpuBudget, smallTree, type SmallTreePerson } from '@monkiroots/shared/testing'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import {
  fictionalFamily,
  fictionalSnapshot,
  servedSnapshot,
} from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { offered, openMoreOptions } from '../../../testing/more-options'
import { movableView } from '../../../testing/movable-view'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { correctedFamily, misplacedFamily } from '../../../testing/misplaced-family'
import { CardSharing } from '../../core/sharing/card_sharing'
import { HistoryClient } from '../../core/history/history.client'
import { LanguageService } from '../../core/i18n/language.service'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'
import type { HistoryEvent } from '../../domain/history/history_event'

/** One father above the other, through the father's father. */
function longFamily(generations: number, yearOf = (generation: number) => 2000 - generation * 28) {
  const persons: Record<string, SmallTreePerson> = {}
  for (let at = 0; at <= generations; at++) {
    persons[`g${at}`] = {
      ...(at < generations && { father: `g${at + 1}` }),
      gender: 'male',
      born: yearOf(at),
      givenName: `Zorvan${at}`,
      surname: 'Tarnablix',
    }
  }
  return smallTree(persons)
}

const portrait = (personId: string) => ({
  ...{ personId, version: 'aaaa' },
  ...{ width: 400, height: 500 },
})
const src = (personId: string) => `/api/v1/trees/glim/portraits/${personId}?v=aaaa`

describe('ThreadPage', () => {
  let server: FakeTreeServer
  let cache: MemorySnapshotCache
  let history: HistoryEvent[]

  async function render(tree: TreeData = fictionalFamily(), query = '', asServed = false) {
    server.snapshot = asServed ? servedSnapshot(tree) : fictionalSnapshot(tree)
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(
          [
            { path: 'tiempo/la-linea', loadComponent: () => import('./thread.page') },
            { path: 't/glim/persona/:personId', children: [] },
          ],
          withComponentInputBinding()
        ),
        { provide: SNAPSHOT_CACHE, useValue: cache },
        { provide: HistoryClient, useValue: { events: async () => history } },
      ],
    })
    const store = TestBed.inject(TreeStore)
    await store.open('glim')
    await store.useLegendCutoff('glim', 1400)
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    await harness.navigateByUrl(`/tiempo/la-linea${query}`)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(id).at(0) ?? null
    const text = (element: Element | null) => element?.textContent?.replace(/ +/g, ' ').trim() ?? ''
    const settle = async () => {
      await harness.fixture.whenStable()
      await vi.waitFor(() => {
        const shown = ['line', 'empty', 'failed', 'noLines'].some((id) => find(`thread.${id}`))
        if (!shown) throw new Error('still loading')
      })
      await harness.fixture.whenStable()
    }
    const press = async (id: string) => {
      // How a line is measured and the other lines are in "Más opciones".
      openMoreOptions(host)
      await harness.fixture.whenStable()
      find(id)!.click()
      await settle()
    }
    const persons = () => all('thread.person').map(text)
    /** The other lines of the grandparent are in "Más opciones". */
    const lines = async () => {
      openMoreOptions(host)
      await harness.fixture.whenStable()
      return [...(find('thread.lines')?.querySelectorAll('button') ?? [])]
    }
    const url = () => TestBed.inject(Router).url
    await settle()
    return { harness, store, host, all, find, text, settle, press, persons, lines, url }
  }

  beforeEach(() => {
    localStorage.clear()
    server = new FakeTreeServer()
    server.unlocked = true
    cache = new MemorySnapshotCache()
    history = []
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_the_thread_lists_the_line_from_the_viewer_to_the_oldest_ancestor', async () => {
    const { host, persons, find, text } = await render()

    expect(persons()).toHaveLength(6)
    const names = ['Tú', 'Krellan', 'Íñigo', 'Quimbo', 'Feldrin', 'Zorvan']
    for (const [at, name] of names.entries()) expect(persons()[at]).toContain(name)
    expect(persons()[0]).toContain('Zelpha Glimworth')
    expect(persons()[2]).toMatch(/Generación 2 Íñigo.*1920–1990 · tu abuelo\s+Port Glimmer/)
    expect(persons()[5]).toMatch(/Generación 5 Zorvan.*leyenda · tu chozno/)
    expect(text(find('thread.heading'))).toBe('De ti a Zorvan Tarnablix')
    expect(host.querySelector('h1')?.textContent).toBe('El hilo más largo')
    expect(find('thread.line')!.tagName).toBe('OL')
    expect(find('thread.line')!.getAttribute('aria-label')).toBe('Hilo de ti a Zorvan Tarnablix')
  })

  it('test_a_place_out_of_its_time_is_said_to_be_doubtful', async () => {
    const { persons } = await render(misplacedFamily())

    expect(persons()[2]).toContain('Zandrobar, Quarzel, Brasil')
    expect(persons()[2]).not.toContain('dudoso')
    expect(persons()[3]).toMatch(/500–550 · leyenda · .*Zandrobar, Quarzel, Brasil · lugar dudoso/)
  })

  it('test_a_corrected_place_says_who_located_it', async () => {
    const { persons } = await render(correctedFamily('GE'), '', true)

    expect(persons()[3]).toMatch(
      /500–550 .*Zandrobar, Quarzel, Brasil · ubicado en Georgia por quien cuida este árbol/
    )
  })

  it('test_the_longest_line_can_be_shared', async () => {
    const { find, host } = await render()
    await vi.waitFor(() => expect(offered(host, 'thread.share')).not.toBeNull())
    find('thread.share')!.querySelector('button')!.click()

    const card = TestBed.inject(CardSharing).card()!
    expect(card.headline).toBe('El hilo más largo')
    // The branch says the grandparent: a name would say that he died.
    expect(card.lines[0]).toMatch(/^Por mi abuelo paterno, /)
    expect(JSON.stringify(card)).not.toContain('Íñigo Glimworth')
    expect(JSON.stringify(card)).toContain('Zorvan Tarnablix')
    // The viewer is alive.
    expect(JSON.stringify(card)).not.toContain('Zelpha')
  })

  it('test_thread_rows_link_to_the_person_page', async () => {
    const { all } = await render()
    const links = all('thread.person').map((row) => row.querySelector('a')?.getAttribute('href'))

    expect(links).toEqual(
      ['root', 'dad', 'grandpa', 'founder', 'undated', 'myth'].map((id) => `/t/glim/persona/${id}`)
    )
  })

  it('test_a_person_of_the_thread_opens_their_page', async () => {
    history = [{ id: 'x', year: 1905, region: 'world', title: 'Algo pasa en el mundo' }]
    const { all, url } = await render()
    const rows = all('thread.person')
    // Neither what happened then nor the separator leads anywhere.
    for (const id of ['thread.event', 'thread.legend']) {
      expect(all(id)).toHaveLength(1)
      expect(all(id)[0].closest('a') ?? all(id)[0].querySelector('a, button')).toBeNull()
    }

    rows[2].querySelector('a')!.click()
    await vi.waitFor(() => expect(url()).toBe('/t/glim/persona/grandpa'))
  })

  it('test_back_from_a_person_returns_to_the_same_line_and_place', async () => {
    const tree = fictionalFamily()
    tree.persons.push({
      ...tree.persons.find(({ id }) => id === 'grandma')!,
      ...{ id: 'foundress', displayName: 'Ombria Quandrel' },
    })
    tree.parentLinks.push({
      ...{ childId: 'grandpa', parentId: 'foundress', role: 'mother' },
      ...{ lineage: 'biological', preferred: true },
    })
    const address = '?grandparent=1&ranking=documented&line=2'
    const { harness, all, find, text, url, persons, lines, settle } = await render(tree, address)
    TestBed.inject(Router).setUpLocationChangeListener()
    all('thread.person')[2].querySelector('a')!.click()
    await vi.waitFor(() => expect(url()).toBe('/t/glim/persona/grandpa'))
    await harness.fixture.whenStable()
    expect(find('thread.line')).toBeNull()

    TestBed.inject(Location).back()
    await vi.waitFor(() => expect(url()).toBe(`/tiempo/la-linea${address}`))
    await settle()

    expect(persons()).toHaveLength(4)
    expect(text(find('thread.heading'))).toBe('De ti a Ombria Quandrel')
    expect((await lines()).map((line) => line.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
    ])
    expect(find('thread.ranking.documented')?.getAttribute('aria-pressed')).toBe('true')
  })

  it('test_the_header_is_absent_at_the_top_of_the_page', async () => {
    const { harness, host, find } = await render(longFamily(68), '?whole=1')
    const view = movableView(host, { '[data-testid="thread.person"] > div': 500 })

    for (const top of [0, 300, 580]) {
      view.scrollTo(top)
      await harness.fixture.whenStable()
      expect(find('thread.toYou'), String(top)).toBeNull()
      expect(find('thread.position')?.textContent?.trim()).toBe('')
    }
  })

  it('test_the_thread_header_names_the_generation_at_the_top_of_the_view', async () => {
    const { harness, host, find, text } = await render(longFamily(68), '?whole=1')
    const view = movableView(host, { '[data-testid="thread.person"] > div': 500 })
    const reached = async (top: number) => {
      view.scrollTo(top)
      await harness.fixture.whenStable()
      return text(find('thread.position')!.querySelector('p'))
    }

    expect(await reached(500 + 13 * 80)).toBe('Generación 13 de 68')
    expect(await reached(500 + 13 * 80 + 1)).toBe('Generación 14 de 68')
    expect(await reached(90_000)).toBe('Generación 68 de 68')
    // It changes with every row: nothing may announce it.
    expect(find('thread.position')!.closest('[aria-live]')).toBeNull()
    expect(find('thread.position')!.querySelector('[aria-live], [role]')).toBeNull()
  })

  it('test_go_to_you_returns_to_the_first_row', async () => {
    const { harness, host, all, find, text } = await render(longFamily(68), '?whole=1')
    document.body.append(host)
    const view = movableView(host, { '[data-testid="thread.person"] > div': 500 })
    // jsdom has none.
    const shown: Element[] = []
    Element.prototype.scrollIntoView = function (this: Element) {
      shown.push(this)
      view.scrollTo(400)
    }
    view.scrollTo(2000)
    await harness.fixture.whenStable()
    expect(text(find('thread.toYou'))).toBe('Ir a ti')

    find('thread.toYou')!.click()
    await harness.fixture.whenStable()

    const [you] = all('thread.person')
    expect(shown).toEqual([you])
    expect(document.activeElement).toBe(you.querySelector('a'))
    expect(find('thread.toYou')).toBeNull()
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    host.remove()
  })

  it('test_each_grandparent_shows_its_generation_count', async () => {
    const tree = fictionalFamily()
    const { find, text } = await render(tree)
    const { byGrandparent } = longestLines(buildTreeGraph(tree), 'root')

    for (const [branch, name] of [
      ['fathersFather', 'Íñigo'],
      ['fathersMother', 'Brisella'],
      ['mothersFather', 'Yortu'],
    ] as const) {
      const segment = find(`thread.grandparent.${branch}`)
      expect(text(segment)).toContain(name)
      expect(text(segment)).toContain(`${byGrandparent[branch][0].generations} gen.`)
      expect(segment!.querySelector('rt-branch-marker')).not.toBeNull()
    }
  })

  it('test_an_unknown_grandparent_is_shown_and_disabled', async () => {
    const { find, text } = await render(undefined, '?grandparent=4')
    const missing = find('thread.grandparent.mothersMother') as HTMLButtonElement

    expect(text(missing)).toContain('Abuela materna')
    expect(text(missing)).toContain('sin datos')
    expect(missing.disabled).toBe(true)
    expect(missing.getAttribute('aria-pressed')).toBe('false')
  })

  it('test_choosing_a_grandparent_changes_the_lines', async () => {
    const { press, persons, lines, text } = await render()
    expect(text((await lines())[0])).toContain('Zorvan Tarnablix')

    await press('thread.grandparent.fathersMother')

    expect(await lines()).toHaveLength(1)
    expect(text((await lines())[0])).toContain('Brisella Skrindle')
    expect(text((await lines())[0])).toContain('2 gen.')
    expect(text((await lines())[0])).toContain('hasta 1922')
    expect(persons()).toHaveLength(3)
  })

  it('test_choosing_a_line_shows_its_thread', async () => {
    const tree = fictionalFamily()
    tree.persons.push({
      ...tree.persons.find(({ id }) => id === 'grandma')!,
      ...{ id: 'foundress', displayName: 'Ombria Quandrel' },
    })
    tree.parentLinks.push({
      ...{ childId: 'grandpa', parentId: 'foundress', role: 'mother' },
      ...{ lineage: 'biological', preferred: true },
    })
    const { harness, lines, persons, text, find, url } = await render(tree)
    const before = await lines()
    expect(before.map((line) => line.getAttribute('aria-pressed'))).toEqual(['true', 'false'])

    before[1].click()
    await vi.waitFor(() => expect(persons()).toHaveLength(4))
    await harness.fixture.whenStable()

    expect((await lines()).map((line) => line.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
    ])
    expect(text(find('thread.heading'))).toBe('De ti a Ombria Quandrel')
    expect(url()).toBe('/tiempo/la-linea?grandparent=1&line=2')
  })

  it('test_documented_ranking_stops_before_the_first_legendary_person', async () => {
    const { press, persons, lines, text, find } = await render()
    expect(text((await lines())[0])).toContain('Termina en leyenda')

    await press('thread.ranking.documented')
    await vi.waitFor(() => expect(persons()).toHaveLength(5))

    expect(persons()[4]).toContain('Feldrin Vexlantis')
    expect(text((await lines())[0])).not.toContain('leyenda')
    expect(find('thread.legend')).toBeNull()
  })

  it('test_a_side_that_is_all_legend_says_so_in_the_documented_ranking', async () => {
    const { find } = await render(
      longFamily(4, (generation) => 1420 - generation * 28),
      '?ranking=documented'
    )

    expect(find('thread.noLines')).not.toBeNull()
    expect(find('thread.line')).toBeNull()
  })

  it('test_the_legend_separator_sits_above_the_first_legendary_person', async () => {
    const { all, text } = await render()
    const [separator, ...others] = all('thread.legend')
    const rows = all('thread.person')
    const row = rows.find((person) => person.contains(separator))!

    expect(others).toEqual([])
    expect(rows.indexOf(row)).toBe(5)
    expect(text(separator)).toContain('Aquí empieza la leyenda')
    expect(text(separator)).toContain('antes de 1400')
    expect(text(row).indexOf('Aquí empieza')).toBeLessThan(text(row).indexOf('Zorvan'))
    expect(rows.map((person) => person.querySelector('.type-name-legendary') !== null)).toEqual([
      ...[false, false, false, false, false, true],
    ])
  })

  it('test_a_line_without_legend_has_no_separator', async () => {
    const { find, persons } = await render(undefined, '?grandparent=2')

    expect(persons()).toHaveLength(3)
    expect(find('thread.legend')).toBeNull()
  })

  it('test_a_year_before_the_common_era_is_shown_in_the_thread', async () => {
    const { harness, persons, lines, text } = await render(longFamily(75), '?whole=1')
    expect(persons().at(-1)).toContain('n. 100\u00a0a.\u00a0C.')
    expect(text((await lines())[0])).toContain('hasta 100\u00a0a.\u00a0C.')

    TestBed.inject(LanguageService).choose('en')
    await harness.fixture.whenStable()

    expect(persons().at(-1)).toContain('b. 100\u00a0BCE')
    expect(persons()[9]).toContain('your 7th great-grandfather')
  })

  it('test_estimated_years_are_marked_in_the_thread', async () => {
    const { persons } = await render()

    expect(persons()[4]).toContain('c.\u00a01860')
    expect(persons()[3]).toContain('n. 1890')
    expect(persons()[0]).toContain('sin fechas')
  })

  it('test_a_long_line_folds_its_middle_and_keeps_the_oldest_in_sight', async () => {
    const { all, press, persons, url, find, text } = await render(longFamily(76))
    expect(persons()).toHaveLength(5)
    expect(persons()[3]).toContain('Generación 3 Zorvan3')
    expect(persons()[4]).toContain('Generación 76 Zorvan76')
    expect(text(find('thread.fold'))).toBe('Ver las 72 generaciones que siguen')
    // It stands where the others will come.
    expect(all('thread.person')[3].nextElementSibling).toBe(find('thread.fold'))

    find('thread.fold')!.querySelector('button')!.click()
    await vi.waitFor(() => expect(persons()).toHaveLength(77))
    expect(url()).toBe('/tiempo/la-linea?grandparent=1&whole=1')
    expect(find('thread.fold')!.querySelector('button')!.getAttribute('aria-expanded')).toBe('true')
    // Another way to measure it, and it is still open.
    await press('thread.ranking.documented')
    expect(url()).toBe('/tiempo/la-linea?grandparent=1&whole=1&ranking=documented')
  })

  it('test_a_folded_line_that_ends_in_legend_still_says_so', async () => {
    const { persons, find } = await render(longFamily(76))

    expect(find('thread.legend')).toBeNull()
    expect(persons().at(-1)).toContain('leyenda')
    expect(persons()[3]).not.toContain('leyenda')
  })

  it('test_the_page_says_what_it_shows_and_speaks_of_you_only_to_you', async () => {
    const { store, host, harness } = await render()
    expect(host.textContent).toContain('La familia hacia atrás')

    store.chooseViewer('root')
    await harness.fixture.whenStable()

    expect(host.textContent).toContain('Tu familia hacia atrás')
  })

  it('test_the_facts_of_the_line_say_how_far_it_goes', async () => {
    const { find, text } = await render()

    expect(text(find('thread.facts'))).toMatch(
      /Generaciones conocidas\s*5\s*El año más antiguo.*Empieza la leyenda\s*generación 5/
    )
  })

  it('test_the_first_visit_finds_how_to_read_the_page_open_and_the_next_one_folded', async () => {
    const isOpen = ({ find }: { find(id: string): HTMLElement | null }) =>
      find('howToRead')!.querySelector('button')!.getAttribute('aria-expanded')

    expect(isOpen(await render())).toBe('true')
    expect(isOpen(await render())).toBe('false')
  })

  it('test_an_event_of_the_time_is_told_between_two_persons', async () => {
    history = [
      { id: 'x', year: 1905, region: 'world', title: 'Algo pasa en el mundo' },
      { id: 'y', year: 1906, region: 'iberia', title: 'Algo pasa en otra parte' },
    ]
    const { all, text } = await render()
    const rows = all('thread.person')

    expect(all('thread.event')).toHaveLength(1)
    expect(text(rows[3])).toMatch(/^1905 · Algo pasa en el mundo.*Quimbo/s)
  })

  it('test_the_url_remembers_grandparent_ranking_and_line_without_names', async () => {
    const { press, url, persons, settle } = await render()
    expect(url()).toBe('/tiempo/la-linea')

    await press('thread.grandparent.mothersFather')
    expect(url()).toBe('/tiempo/la-linea?grandparent=3')
    await press('thread.ranking.documented')
    await vi.waitFor(() => expect(persons()).toHaveLength(5))
    expect(url()).toBe('/tiempo/la-linea?grandparent=3&ranking=documented')
    await press('thread.ranking.total')
    expect(url()).toBe('/tiempo/la-linea?grandparent=3')
    await settle()

    for (const { displayName } of fictionalFamily().persons) {
      for (const word of displayName.split(' ')) expect(url()).not.toContain(word)
    }
    const shared = await render(undefined, '?grandparent=3&ranking=documented&line=9')
    expect(shared.persons()).toHaveLength(5)
    expect(shared.persons()[2]).toContain('Yortu')
  })

  it('test_changing_the_viewer_rebuilds_the_thread', async () => {
    const { store, persons, settle, find, text } = await render()

    store.chooseViewer('dad')
    await vi.waitFor(() => expect(persons()).toHaveLength(5))
    await settle()

    expect(persons()[0]).toContain('Krellan Glimworth')
    expect(persons()[1]).toContain('tu padre')
    expect(text(find('thread.grandparent.fathersFather'))).toContain('Quimbo')
  })

  it('test_a_viewer_without_grandparents_gets_an_honest_empty_state', async () => {
    const { store, find, text } = await render()
    store.chooseViewer('undated')
    await vi.waitFor(() => expect(find('thread.empty')).not.toBeNull())

    expect(text(find('thread.empty'))).toContain('Todavía no conocemos a tus abuelos')
    expect(text(find('thread.empty'))).toContain('quien cuida el árbol')
    expect(find('thread.line')).toBeNull()
  })

  it('test_persons_the_server_hides_have_a_placeholder', async () => {
    const tree = fictionalFamily()
    for (const person of tree.persons.filter(({ id }) => ['root', 'dad', 'grandpa'].includes(id))) {
      Object.assign(person, { displayName: '', givenName: '', surname: '', living: true })
    }
    const { persons, find, text } = await render(tree)

    expect(persons()[0]).toMatch(/^Tú\s*Tú\s*sin fechas/)
    expect(persons()[1]).toContain('Familiar vivo')
    expect(text(find('thread.grandparent.fathersFather'))).toContain('Abuelo paterno')
  })

  it('test_the_thread_works_offline_from_the_saved_copy', async () => {
    await render()
    server.online = false
    const { persons, find, text } = await render()

    expect(persons()).toHaveLength(6)
    expect(text(find('thread.stale'))).toBe('Sin conexión. Ves la última copia guardada.')
  })

  it('test_a_worker_that_cannot_answer_offers_to_start_over', async () => {
    const { store, find, settle } = await render()
    const failing = vi.spyOn(FakeTreeWorker.prototype, 'postMessage').mockImplementation(function (
      this: FakeTreeWorker
    ) {
      setTimeout(() => this.dispatchEvent(new Event('error')))
    })
    store.chooseViewer('dad')
    await vi.waitFor(() => expect(find('thread.failed')).not.toBeNull())
    failing.mockRestore()

    find('thread.failed')!.querySelector('button')!.click()
    await vi.waitFor(() => expect(find('thread.failed')).toBeNull())
    await settle()

    expect(find('thread.line')).not.toBeNull()
  })

  it('test_a_thread_of_150_generations_renders_within_budget', async () => {
    const { press, persons, find, all } = await render(
      longFamily(150),
      '?ranking=documented&whole=1'
    )
    expect(persons().length).toBeLessThan(30)

    // Time of the processor in jsdom, which lays nothing out: a guard against slow code only.
    const budget = new CpuBudget(1500)
    await budget.measureAsync('switch to 150 generations', async () => {
      await press('thread.ranking.total')
      await vi.waitFor(() => expect(all('thread.person')).toHaveLength(151))
    })
    console.info(budget.report())

    budget.assertKept()
    const elements = find('thread.line')!.querySelectorAll('*').length
    expect(elements / 151).toBeLessThan(14)
  })

  it('test_only_the_rows_of_people_with_a_portrait_show_one', async () => {
    const before = await render()
    const without = before.persons()
    server.portraits = [portrait('founder'), portrait('somebody-else')]
    cache = new MemorySnapshotCache()
    const { host, all, persons } = await render()
    await vi.waitFor(() => expect(host.querySelectorAll('img')).toHaveLength(1))

    const image = host.querySelector('img')!
    const row = image.closest('[data-testid="thread.person"]')!
    expect(row.querySelector('a')!.getAttribute('href')).toBe('/t/glim/persona/founder')
    expect([image.getAttribute('src'), image.getAttribute('alt')]).toEqual([src('founder'), ''])
    // Every row says what it said without portraits.
    expect(persons()).toEqual(without)
    expect(all('thread.person').filter((one) => one.querySelector('rt-portrait'))).toEqual([row])
  })
})
