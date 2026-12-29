import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { redactLiving, type TreeData } from '@monkiroots/shared'
import { smallTree, type SmallTreePerson } from '@monkiroots/shared/testing'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { openMoreOptions } from '../../../testing/more-options'
import { spokenText } from '../../../testing/spoken-text'
import { notAFirstVisit } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { CLOCK } from '../../core/clock'
import { HistoryClient } from '../../core/history/history.client'
import { LanguageService } from '../../core/i18n/language.service'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'
import { WorkerTreeEngine } from '../../core/tree/worker_tree_engine'
import type { HistoryEvent } from '../../domain/history/history_event'

const HISTORY: HistoryEvent[] = [
  { id: 'a', year: 1212, region: 'iberia', title: 'Batalla de Las Navas de Tolosa' },
  { id: 'b', year: 1492, region: 'world', title: 'Colón llega a América' },
  { id: 'c', year: 1910, region: 'world', title: 'Revolución mexicana' },
  { id: 'd', year: 1928, region: 'world', title: 'Fleming descubre la penicilina' },
]

/** `count` couples, a generation every `gap` years, through the father's father. */
function longFamily(count: number, gap: number, life = 60): TreeData {
  const persons: Record<string, SmallTreePerson> = {}
  for (let at = 0; at < count; at++) {
    const born = 1990 - at * gap
    const parents = at < count - 1 && { father: `p${at + 1}`, mother: `m${at + 1}` }
    persons[`p${at}`] = { ...parents, born, died: born + life, givenName: `Zorvan${at}` }
    if (at > 0) persons[`m${at}`] = { born, died: born + life, givenName: `Zelpha${at}` }
  }
  return smallTree(persons)
}

describe('TimelinePage', () => {
  let server: FakeTreeServer

  async function render(tree: TreeData = fictionalFamily(), address = '') {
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
        { provide: HistoryClient, useValue: { events: async () => HISTORY } },
        { provide: CLOCK, useValue: () => new Date(2026, 5, 1) },
      ],
    })
    const store = TestBed.inject(TreeStore)
    await store.open('glim')
    await store.useLegendCutoff('glim', 1500)
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(`/t/glim/tiempo/quien-vivia${address}`)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(id).at(0) ?? null
    const text = (id: string) => spokenText(find(id)).replaceAll('\u00a0', ' ')
    const ids = (id: string) =>
      all(id).map((link) => link.getAttribute('href')!.replace('/t/glim/persona/', ''))
    const settle = () => harness.fixture.whenStable()
    const press = async (element: HTMLElement | null) => {
      element!.click()
      await settle()
    }
    /** The year to write, the moments and the tables are in "Más opciones". */
    const openOptions = async () => {
      openMoreOptions(host)
      await settle()
    }
    const slider = () => host.querySelector<HTMLInputElement>('input[type="range"]')!
    const slide = (to: number) => {
      slider().value = String(to)
      slider().dispatchEvent(new Event('input'))
    }
    const says = (year: string) =>
      vi.waitFor(() => expect(text('timeline.count')).toMatch(new RegExp(`[Ee]n ${year}[ .]`)))
    const url = () => TestBed.inject(Router).url
    await vi.waitFor(() => {
      const isEmpty = find('timeline.empty') !== null
      if (!isEmpty && !(find('timeline.count') && find('timeline.line'))) {
        throw new Error('still loading')
      }
    })
    await settle()
    return {
      ...{ harness, store, host, all, find, text, ids, settle, press, slider, slide, says, url },
      openOptions,
    }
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
    document.body.replaceChildren()
  })

  it('test_the_year_slider_covers_the_whole_range_of_the_tree', async () => {
    const { slider, slide, says, host } = await render()

    expect([slider().min, slider().max]).toEqual(['1100', '2026'])
    // A hundred years ago, until somebody chooses.
    expect(slider().value).toBe('1926')
    slide(1100)
    await says('1100')
    expect(slider().getAttribute('aria-valuetext')).toBe('1100')
    slide(2026)
    await says('2026')
    const steps = [...host.querySelectorAll('rt-year-slider button [aria-label]')]
    expect(steps.map((step) => step.getAttribute('aria-label'))).toEqual([
      ...['10 años antes', '10 años después'],
    ])
  })

  it('test_there_is_no_year_zero_and_years_before_the_common_era_are_written_so', async () => {
    const tree = smallTree({
      root: { father: 'dad', born: 1990 },
      dad: { father: 'elder', born: 1950 },
      elder: { born: -30, died: 40 },
    })
    const { slider, says, find, text, slide, url, openOptions } = await render(tree, '?year=1')
    await says('1')
    slide(Number(slider().value) - 1)

    await vi.waitFor(() => expect(text('timeline.count')).toContain('En 1 a. C. vivía'))
    expect(slider().getAttribute('aria-valuetext')).toBe('1\u00a0a.\u00a0C.')
    await vi.waitFor(() => expect(url()).toContain('year=-1'))

    await openOptions()
    const field = find('timeline.field')!.querySelector('input')!
    const write = async (year: string) => {
      field.value = year
      field.dispatchEvent(new Event('input'))
      field.form!.dispatchEvent(new Event('submit', { cancelable: true }))
    }
    await write('0')
    await vi.waitFor(() =>
      expect(text('timeline.field')).toContain(
        'Escribe un año entre 30 a. C. y 2026. El año 0 no existe.'
      )
    )
    await write('20 a. C.')
    await says('20 a. C.')
    // The year is there: what asked for it closes, and the reader goes on from the finding.
    expect(find('timeline.field')).toBeNull()
    expect(document.activeElement).toBe(find('timeline.count'))
    slide(-29)
    await says('30 a. C.')

    TestBed.inject(LanguageService).choose('en')
    await vi.waitFor(() => expect(text('timeline.count')).toContain('In 30 BCE, 1 of your'))
  })

  it('test_who_was_alive_is_listed_nearest_generation_first', async () => {
    const { ids, all } = await render()

    expect(ids('timeline.alive')).toEqual(['grandpa', 'grandma', 'mumsDad', 'founder'])
    expect(spokenText(all('timeline.alive')[0])).toBe(
      'ÍG Íñigo Glimworth Tenía 6 años · tu abuelo 1920–1990 · generación 2'
    )
  })

  it('test_an_age_from_an_estimated_date_says_about', async () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'grandpa')!.birth!.formal = 'A+1920'
    const { all } = await render(tree)
    const rows = all('timeline.alive').map((row) => spokenText(row).replaceAll('\u00a0', ' '))

    expect(rows[0]).toBe(
      'ÍG Íñigo Glimworth Tenía alrededor de 6 años · tu abuelo c. 1920–1990 · generación 2'
    )
    // Nobody recorded when she died.
    expect(rows[1]).toContain('Tenía alrededor de 4 años · tu abuela 1922–c. 1982')
  })

  it('test_a_long_list_comes_a_page_at_a_time_and_starts_over_with_the_year', async () => {
    const { ids, find, press, text, url, slide, says } = await render(longFamily(62, 1))
    const focused = () => document.activeElement?.getAttribute('href')?.split('/').at(-1)
    slide(1980)
    await says('1980')
    await vi.waitFor(() => expect(url()).toContain('year=1980'))
    // First only the nearest ones, and how many there are.
    expect(ids('timeline.alive')).toHaveLength(6)
    expect(text('timeline.more')).toMatch(/^Ver a los 1\d\d$/)
    await press(find('timeline.more'))
    await vi.waitFor(() => expect(ids('timeline.alive')).toHaveLength(50))
    await vi.waitFor(() => expect(focused()).toBe(ids('timeline.alive')[6]))
    expect(url()).toBe('/t/glim/tiempo/quien-vivia?year=1980&pages=1')
    expect(text('timeline.shown')).toMatch(/^Ves 50 de 1\d\d\.$/)
    await press(find('timeline.more'))

    await vi.waitFor(() => expect(ids('timeline.alive')).toHaveLength(100))
    expect(url()).toBe('/t/glim/tiempo/quien-vivia?year=1980&pages=2')
    await vi.waitFor(() => expect(focused()).toBe(ids('timeline.alive')[50]))
    expect(new Set(ids('timeline.alive')).size).toBe(100)

    slide(1970)
    await says('1970')
    expect(ids('timeline.alive')).toHaveLength(6)
    await vi.waitFor(() => expect(url()).toBe('/t/glim/tiempo/quien-vivia?year=1970'))
  })

  it('test_the_count_is_split_by_grandparent_with_text', async () => {
    const { all, text } = await render()

    expect(text('timeline.count')).toBe('En 1926 vivían 4 de tus antepasados.')
    expect(all('timeline.tile').map((tile) => spokenText(tile))).toEqual([
      'Solo por Íñigo 1',
      'Solo por Brisella 1',
      'Solo por Yortu 1',
    ])
    expect(all('timeline.tile').every((tile) => tile.querySelector('rt-branch-marker'))).toBe(true)
    expect(text('timeline.others')).toBe('A 1 más llegas por más de un abuelo.')
  })

  it('test_events_near_the_chosen_year_are_shown', async () => {
    const { text, find, slide, says } = await render()

    expect(text('timeline.events')).toBe(
      'Revolución mexicana 16 años antes 1910 Fleming descubre la penicilina 2 años después 1928'
    )
    slide(1700)
    await vi.waitFor(() => expect(text('timeline.count')).toContain('en 1700'))
    expect(find('timeline.events')).toBeNull()
    slide(1910)
    await says('1910')
    expect(text('timeline.events')).toContain('ese mismo año')
  })

  it('test_a_known_moment_is_one_tap_away', async () => {
    const { find, press, text, openOptions } = await render()
    await openOptions()
    const [first] = find('timeline.moments')!.querySelectorAll('button')
    expect(first.textContent.trim()).toBe('1212 · Batalla de Las Navas de Tolosa')
    await press(first)

    await vi.waitFor(() => expect(text('timeline.count')).toContain('en 1212'))
    expect(document.activeElement).toBe(find('timeline.count'))
  })

  it('test_sliding_asks_the_worker_one_question_at_a_time', async () => {
    const { slide, says, url, harness } = await render()
    let waiting = 0
    let mostWaiting = 0
    const years: number[] = []
    const ask = WorkerTreeEngine.prototype.ask as (query: object) => Promise<never>
    vi.spyOn(WorkerTreeEngine.prototype, 'ask').mockImplementation(async function (
      this: WorkerTreeEngine,
      query: object
    ) {
      if ('year' in query) {
        mostWaiting = Math.max(mostWaiting, ++waiting)
        years.push(Number(query.year))
        await new Promise((done) => setTimeout(done, 20))
        waiting--
      }
      return ask.call(this, query)
    })
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate')
    for (let year = 1900; year <= 1950; year++) {
      slide(year)
      harness.fixture.detectChanges()
      if (year % 10 === 0) await new Promise((done) => setTimeout(done, 5))
    }
    await says('1950')

    expect(mostWaiting).toBe(1)
    expect(years.length).toBeLessThan(10)
    expect(years.at(-1)).toBe(1950)
    await vi.waitFor(() => expect(url()).toBe('/t/glim/tiempo/quien-vivia?year=1950'))
    expect(navigate).toHaveBeenCalledTimes(1)
    expect(navigate.mock.calls[0][1]).toMatchObject({ replaceUrl: true })
  })

  it('test_the_last_answer_stays_until_the_next_one_arrives', async () => {
    const { slide, says, all, harness } = await render()
    slide(1950)
    harness.fixture.detectChanges()

    expect(all('timeline.alive').length).toBeGreaterThan(0)
    await says('1950')
  })

  it('test_tapping_a_period_sets_the_year', async () => {
    const { all, press, says, slider, url, find } = await render()
    const bars = all('period.bar')
    expect(spokenText(bars[0])).toContain('2001–2026')
    const pressed = () => all('period.bar').findIndex((bar) => bar.ariaPressed === 'true')
    expect(all('period.bar')[pressed()].textContent).toContain('1901–1950')
    await press(bars.find((bar) => bar.textContent.includes('1851–1900'))!)

    await says('1875')
    expect(slider().value).toBe('1875')
    expect(url()).toBe('/t/glim/tiempo/quien-vivia?year=1875')
    expect(all('period.bar')[pressed()].textContent).toContain('1851–1900')
    await press(find('timeline.toYear'))
    expect(document.activeElement).toBe(find('timeline.count'))
  })

  it('test_the_histogram_has_an_equivalent_table', async () => {
    const { find, all, press, host, openOptions } = await render()
    const chart = find('timeline.periods')!
    const bars = all('period.bar').map((bar) => spokenText(bar))
    expect(spokenText(chart.querySelector('[role="heading"]'))).toContain(
      '1901–1950 es la época con más antepasados conocidos: 6'
    )
    await openOptions()
    await press(find('charts.asTable'))

    const rows = [...host.querySelectorAll('[data-testid="timeline.periods"] tbody tr')]
    const cells = rows.map((row) => [...row.children].map((cell) => spokenText(cell)))
    expect(cells.map(([period, split, total]) => `${period} ${total} ${split}`)).toEqual(bars)
    expect(cells[1]).toEqual([
      '1951–2000',
      'Íñigo 1 · Brisella 1 · Yortu 1 · varios o papás 2',
      '5',
    ])
  })

  it('test_a_line_is_drawn_life_by_life_with_estimates_dashed', async () => {
    const { all, ids, find, press, openOptions } = await render(
      fictionalFamily(),
      '?year=1926&whole=1'
    )
    const drawn = () =>
      all('life.bar').map((row) =>
        [...row.querySelectorAll('[data-piece]')].map((piece) => piece.getAttribute('data-piece'))
      )

    expect(ids('life.bar')).toEqual(['root', 'dad', 'grandpa', 'founder', 'undated', 'myth'])
    expect(drawn()).toEqual([
      [],
      ['recorded', 'estimated'],
      ['recorded'],
      ['recorded', 'estimated'],
      ['estimated'],
      ['recorded', 'estimated'],
    ])
    const rows = all('life.bar').map((row) => spokenText(row).replaceAll('\u00a0', ' '))
    expect(rows[0]).toContain('Tú vive')
    expect(rows[4]).toContain('c. 1860–c. 1920 · tu tatarabuelo')
    expect(rows[5]).toContain('leyenda')
    expect(spokenText(find('timeline.line'))).toContain('Fecha calculada o dudosa')

    await openOptions()
    await press(find('charts.asTable'))
    const links = [...find('timeline.line')!.querySelectorAll('tbody a')]
    expect(links.map((link) => link.getAttribute('href')!.split('/').at(-1))).toEqual([
      ...['root', 'dad', 'grandpa', 'founder', 'undated', 'myth'],
    ])
  })

  it('test_the_line_follows_the_chosen_grandparent', async () => {
    const { find, press, ids, url } = await render()
    await press(find('timeline.grandparent.mothersFather'))

    await vi.waitFor(() => expect(ids('life.bar')[1]).toBe('mum'))
    expect(url()).toBe('/t/glim/tiempo/quien-vivia?year=1926&grandparent=3')
    expect(find('timeline.grandparent.mothersMother')).toHaveProperty('disabled', true)
  })

  it('test_a_long_line_shows_its_first_block_until_asked_for_all', async () => {
    const { ids, find, all, press, text, url } = await render(longFamily(170, 10))
    expect(ids('life.bar')).toHaveLength(13)
    expect(text('timeline.wholeLine')).toBe('Ver toda la línea (150)')
    await press(find('timeline.wholeLine'))

    await vi.waitFor(() => expect(ids('life.bar')).toHaveLength(150))
    expect(all('life.block')).toHaveLength(13)
    expect(url()).toContain('whole=1')
    expect(text('timeline.lineCut')).toBe('Ves 150 de las 170 personas de esta línea.')
    await press(find('timeline.wholeLine'))
    expect(ids('life.bar')).toHaveLength(13)
  })

  it('test_the_table_lists_everybody_of_a_long_line', async () => {
    const { find, press, openOptions } = await render(longFamily(30, 25))
    await openOptions()
    await press(find('charts.asTable'))

    expect(find('timeline.line')!.querySelectorAll('tbody tr')).toHaveLength(30)
  })

  it('test_a_long_line_is_split_into_blocks_with_their_own_axes', async () => {
    const { all } = await render(longFamily(29, 25, 36), '?year=1700&whole=1')
    const headings = all('life.block').map((block) =>
      spokenText(block.querySelector('[role="heading"]'))
    )

    expect(headings).toEqual([
      'De ti a la generación 12 · 1690–2026',
      'Generaciones 13 a 24 · 1390–1701',
      'Generaciones 25 a 28 · 1290–1401',
    ])
    for (const block of all('life.block')) {
      const lives = [...block.querySelectorAll<HTMLElement>('[data-life]')].map(({ style }) => ({
        start: parseFloat(style.left),
        end: parseFloat(style.left) + parseFloat(style.width),
      }))
      expect(Math.min(...lives.map(({ start }) => start))).toBe(0)
      expect(Math.max(...lives.map(({ end }) => end))).toBeCloseTo(100)
    }
  })

  it('test_the_chosen_year_is_drawn_only_in_its_block', async () => {
    const { all, slide, says } = await render(longFamily(29, 25, 36), '?year=1600&whole=1')
    const said = () =>
      all('life.block').map((block) => {
        const rule = block.querySelector('[data-testid="life.rule"]')
        return `${rule ? '| ' : ''}${spokenText(block.querySelector('[data-testid="life.note"]'))}`
      })

    expect(said()).toEqual([
      '1600 queda antes de este tramo.',
      '| La raya marca 1600.',
      '1600 queda después de este tramo.',
    ])
    slide(1700)
    await says('1700')
    // Two blocks can share some years.
    expect(said()).toEqual([
      '| La raya marca 1700.',
      '| La raya marca 1700.',
      '1700 queda después de este tramo.',
    ])
  })

  it('test_a_block_without_dates_says_so_instead_of_an_empty_axis', async () => {
    const tree = smallTree({
      root: { father: 'dad', mother: 'mum' },
      dad: { father: 'gramps' },
      gramps: {},
      mum: { mother: 'gran', born: 1950 },
      gran: { born: 1920 },
    })
    const { find, all, ids } = await render(tree, '?grandparent=1')

    expect(ids('life.bar')).toEqual(['root', 'dad', 'gramps'])
    expect(spokenText(find('life.note'))).toBe('Nadie en este tramo tiene fechas que podamos usar.')
    expect(spokenText(all('life.block')[0].querySelector('[role="heading"]'))).toBe(
      'De ti a la generación 2'
    )
    expect(find('life.block')!.querySelector('[data-life]')).toBeNull()
    expect(find('life.rule')).toBeNull()
  })

  it('test_the_chosen_year_is_a_rule_across_the_lives', async () => {
    const { all, find, slide, says } = await render(fictionalFamily(), '?year=1926&whole=1')
    const at = () => parseFloat(find('life.rule')!.style.left)
    expect(at()).toBeGreaterThan(0)
    expect(at()).toBeLessThan(100)
    expect(spokenText(find('life.note'))).toBe('La raya marca 1926.')
    // The first year of the oldest life, alone in the last block.
    slide(1100)
    await says('1100')

    expect(at()).toBe(0)
    expect(all('life.block').at(-1)!.contains(find('life.rule'))).toBe(true)
    slide(2026)
    await says('2026')
    expect(find('life.rule')).toBeNull()
  })

  it.each(['full', 'hidden'] as const)(
    'test_a_living_person_has_no_bar_beyond_what_the_snapshot_carries: %s',
    async (policy) => {
      const tree = fictionalFamily()
      Object.assign(
        tree.persons.find(({ id }) => id === 'dad')!,
        { living: true }
      )
      const { all, host } = await render(redactLiving(tree, policy), '?year=2026')
      const [, dad] = all('life.bar')

      expect(dad.querySelectorAll('[data-life]')).toHaveLength(policy === 'full' ? 1 : 0)
      const said = policy === 'full' ? 'n. 1950 · vive' : 'Familiar vivo vive'
      expect(spokenText(dad).replaceAll('\u00a0', ' ')).toContain(said)
      if (policy === 'hidden') expect(host.textContent).not.toContain('Krellan')
      expect(host.textContent).not.toMatch(/undefined|null|NaN|\{\{/)
    }
  )

  it('test_a_tree_without_dates_gets_an_honest_state', async () => {
    const tree = smallTree({ root: { father: 'dad' }, dad: { father: 'gramps' } })
    const { text, find } = await render(tree)

    expect(text('timeline.empty')).toContain('Todavía no hay fechas')
    expect(find('timeline.slider')).toBeNull()
    expect(find('timeline.periods')).toBeNull()
  })

  it('test_those_without_any_date_are_counted_apart', async () => {
    const tree = smallTree({
      root: { father: 'dad', mother: 'mum' },
      dad: { father: 'gramps', born: 1900 },
      mum: { mother: 'gran' },
    })
    expect((await render(tree)).text('timeline.undated')).toContain('Faltan 2 antepasados')
  })

  it('test_an_address_opens_the_same_year_and_survives_nonsense', async () => {
    const { slider, ids, url } = await render(
      fictionalFamily(),
      '?year=9999&pages=77&grandparent=9&whole=x'
    )

    expect(slider().value).toBe('2026')
    expect(ids('life.bar')).toHaveLength(5)
    expect(url()).toContain('year=9999')
  })

  it.each(['abc', '0', '19x0', '99999', '%3Cb%3E'])(
    'test_a_malformed_year_or_country_in_the_address_opens_the_default_view: year=%s',
    async (year) => {
      const { slider } = await render(fictionalFamily(), `?year=${year}`)

      expect(slider().value).toBe('1926')
    }
  )

  it('test_the_page_follows_the_viewer', async () => {
    const { store, text } = await render()
    store.chooseViewer('mum')

    await vi.waitFor(() => expect(text('timeline.count')).toContain('vivían 2 de tus'))
  })
})
