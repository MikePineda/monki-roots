import { Location } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { redactLiving, type TreeData } from '@monkiroots/shared'
import {
  smallEvent,
  smallTree,
  syntheticTree,
  type SmallTreePerson,
} from '@monkiroots/shared/testing'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { openMoreOptions } from '../../../testing/more-options'
import { spokenText } from '../../../testing/spoken-text'
import { notAFirstVisit } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { foldName } from '../../domain/tree/folded_name'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'

/** Eight great-grandparents: one unknown, one without a surname and one who repeats another's. */
const eightSurnames = (): TreeData =>
  smallTree({
    root: { father: 'f', mother: 'm', surname: 'Glimworth', living: true, born: 1990 },
    f: { father: 'ff', mother: 'fm', surname: 'Glimworth', living: true, born: 1961 },
    m: { father: 'mf', mother: 'mm', surname: 'Tarnablix', born: 1962 },
    ff: { father: 'fff', mother: 'ffm', surname: 'Glimworth', born: 1930 },
    fm: { father: 'fmf', mother: 'fmm', surname: 'Skrindle', born: 1931 },
    mf: { father: 'mff', mother: 'mfm', surname: 'Tarnablix', born: 1932 },
    mm: { father: 'mmf', surname: 'Vexlantis' },
    fff: { surname: 'Glimworth', givenName: 'Quimbo', born: 1900 },
    ffm: { surname: 'Morplin' },
    fmf: { surname: 'Skrindel' },
    fmm: { surname: '', givenName: 'Ombria' },
    mff: { surname: 'Tarnablix Zuvex' },
    mfm: { surname: 'Morplin' },
    mmf: { surname: 'Quazzle' },
  })

/** A line of 60 fathers, each with a surname of his own. */
function manySurnames(): TreeData {
  const persons: Record<string, SmallTreePerson> = {}
  for (let at = 0; at < 60; at++) {
    const letters = [...String(at).padStart(2, '0')].map((digit) => 'bcdfghjklm'[Number(digit)])
    persons[`p${at}`] = { father: `p${at + 1}`, surname: `Zo${letters[0]}u${letters[1]}ix` }
  }
  return smallTree(persons)
}

/** 30 persons with one surname, and 40 with one of their own above them. */
function manyCarriers(name = 'Glim'): TreeData {
  const persons: Record<string, SmallTreePerson> = {}
  for (let at = 0; at < 71; at++) {
    const letters = [...String(at).padStart(2, '0')].map((digit) => 'bcdfhjklmn'[Number(digit)])
    const surname = at <= 30 ? name : `Zo${letters[0]}u${letters[1]}ix`
    persons[`p${at}`] = { father: `p${at + 1}`, surname }
  }
  return smallTree(persons)
}

describe('SurnamesPage', () => {
  let server: FakeTreeServer

  /** `address` is what comes after the one of the surnames: the tab, and its query. */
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
      ],
    })
    const store = TestBed.inject(TreeStore)
    await store.open('glim')
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(`/t/glim/apellidos${address}`)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(id).at(0) ?? null
    const text = (id: string) => spokenText(find(id))
    const texts = (id: string) => all(id).map((element) => spokenText(element))
    const press = async (target: string | HTMLElement) => {
      ;(typeof target === 'string' ? find(target)! : target).click()
      await harness.fixture.whenStable()
    }
    const type = (typed: string) => {
      const field = find('surnames.field')!.querySelector('input')!
      field.value = typed
      field.dispatchEvent(new Event('input'))
    }
    const url = () => TestBed.inject(Router).url
    await vi.waitFor(() => {
      if (!find('pageHead.lead') && !find('surnames.empty')) throw new Error('still loading')
    })
    await harness.fixture.whenStable()
    return { harness, store, host, all, find, text, texts, press, type, url }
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

  it('test_the_eight_surnames_are_listed_in_the_traditional_order', async () => {
    const { host, all, text, texts, press, url } = await render(eightSurnames())

    expect(host.querySelector('h1')?.textContent).toBe('Apellidos')
    expect(text('surnames.orderSummary')).toBe('Conoces 6 de tus 8 apellidos; 5 son distintos.')
    const headings = () =>
      all('surnames.inOrder').map((row) => row.querySelector('.type-name-row')?.textContent ?? null)
    expect(headings()).toEqual([
      ...['Glimworth', 'Tarnablix', 'Skrindel', 'Quazzle'],
      ...['Morplin', 'Morplin', null, null],
    ])
    const rows = texts('surnames.inOrder')
    expect(rows[0]).toMatch(/^1 .*Glimworth Quimbo Glimworth · tu bisabuelo/)
    expect(rows[1]).toContain('anotado como Tarnablix Zuvex')
    expect(rows[4]).not.toContain('Se repite')
    expect(rows[5]).toContain('Se repite')
    expect(all('surnames.inOrder')[0].getAttribute('href')).toBe('/t/glim/persona/fff')

    await press('surnames.level.4')
    await vi.waitFor(() => expect(headings()).toHaveLength(4))
    expect(url()).toBe('/t/glim/apellidos?count=4')
    expect(text('surnames.orderSummary')).toBe('Conoces tus 4 apellidos; todos son distintos.')
    await press('surnames.level.8')
    expect(url()).toBe('/t/glim/apellidos')
  })

  it('test_an_unknown_position_says_whether_the_person_or_the_surname_is_missing', async () => {
    const { all, texts, text, find } = await render(eightSurnames())
    const rows = texts('surnames.inOrder')

    expect(rows[6]).toContain('Sin apellido anotado Ombria')
    expect(all('surnames.inOrder')[6].getAttribute('href')).toBe('/t/glim/persona/fmm')
    expect(rows[7]).toMatch(/^8 .*No sabemos quién fue tu bisabuela/)
    expect(all('surnames.inOrder')[7].tagName).toBe('DIV')
    expect(find('surnames.line')).not.toBeNull()
    expect(text('surnames.line')).not.toContain('No sabemos')
  })

  it('test_a_level_nobody_is_known_in_says_so', async () => {
    const { text, all, find } = await render(eightSurnames(), '?count=64')

    expect(text('surnames.orderSummary')).toBe(
      'Todavía no conocemos ninguno de tus 64 apellidos de esa generación.'
    )
    expect(all('surnames.inOrder')).toEqual([])
    expect(find('surnames.copy')).toBeNull()
  })

  it('test_the_copied_line_holds_only_surnames', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(navigator), { clipboard: { writeText } })
    )
    const { text, press } = await render(eightSurnames())
    const line = 'Glimworth, Tarnablix, Skrindel, Quazzle, Morplin, Morplin'
    expect(text('surnames.line')).toBe(line)
    await press('surnames.copy')

    expect(writeText.mock.calls).toEqual([[line]])
    await vi.waitFor(() => expect(text('surnames.copied')).toBe('Apellidos copiados.'))
  })

  it('test_a_copy_that_fails_says_so', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(navigator), { clipboard: { writeText } })
    )
    const { text, press } = await render(eightSurnames())
    await press('surnames.copy')

    await vi.waitFor(() => expect(text('surnames.copied')).toBe('No pudimos copiar los apellidos.'))
  })

  it('test_a_surname_thread_says_why_it_stops', async () => {
    const { text, texts, press, all } = await render(undefined, '/hasta-donde-llegan')

    expect(text('surnames.longest')).toBe(
      'El que más lejos llega es Glimworth: 3 generaciones de padre a hijo.'
    )
    expect(texts('surnames.threadReach')[0]).toBe('Llega a 1920: 3 generaciones de padre a hijo.')
    expect(texts('surnames.threadStop')).toEqual([
      'Se detiene en Íñigo Glimworth: su papá, Quimbo Vexlantis, llevaba otro apellido, Vexlantis.',
      'Se detiene en Íñigo Glimworth: su papá, Quimbo Vexlantis, llevaba otro apellido, Vexlantis.',
      'Se detiene en Brisella Skrindle: nadie ha anotado quién fue su papá.',
      'Se detiene en Yortu Ñandrél: su papá, Quimbo Vexlantis, llevaba otro apellido, Vexlantis.',
    ])
    expect(texts('surnames.threadReach')[4]).toBe(
      'No sabemos quién fue, así que no hay apellido que seguir.'
    )
    await press('surnames.chain')
    expect(all('surnames.chainPerson').map((link) => link.getAttribute('href'))).toEqual(
      ['root', 'dad', 'grandpa'].map((id) => `/t/glim/persona/${id}`)
    )
    expect(texts('surnames.chainPerson')[2]).toContain('1920')
  })

  it('test_a_thread_without_a_dated_ancestor_says_so', async () => {
    const { texts } = await render(
      smallTree({
        root: { father: 'f', mother: 'm', surname: 'Glim', living: true, born: 1990 },
        f: { father: 'ff', surname: 'Glim' },
        ff: { surname: 'Glim' },
        m: { father: 'mf', surname: 'Tarn' },
        mf: { father: 'mff', surname: 'Tarn', born: 1931 },
        mff: { surname: 'Tarn' },
      }),
      '/hasta-donde-llegan'
    )

    expect(texts('surnames.threadReach').slice(0, 3)).toEqual([
      'Son 3 generaciones de padre a hijo, sin fecha.',
      'Son 2 generaciones de padre a hijo. La fecha más antigua que tenemos es 1931; más arriba siguen sin fecha.',
      'Solo conocemos 1 generación, sin fecha.',
    ])
  })

  it('test_the_totals_say_how_many_surnames_are_carried_by_one_ancestor', async () => {
    const { text } = await render(eightSurnames(), '/mas-comunes')

    // Glimworth, Tarnablix and Morplin are carried by more than one.
    expect(text('surnames.totals')).toBe(
      'Entre tus antepasados hay 7 apellidos distintos. ' +
        '4 los lleva un solo antepasado cada uno. ' +
        'De 1 antepasado no sabemos el apellido.'
    )
  })

  it('test_the_ranking_is_paged_by_the_engine', async () => {
    const asked = vi.spyOn(FakeTreeWorker.prototype, 'postMessage')
    const { all, text, press, find, url } = await render(manySurnames(), '/mas-comunes')
    const pages = () =>
      asked.mock.calls
        .map(([message]) => (message as { query?: { kind: string; page: number } }).query)
        .filter((query) => query?.kind === 'surnameRanking')
        .map((query) => query!.page)
    await vi.waitFor(() => expect(all('surnames.ranked')).toHaveLength(25))
    expect(text('surnames.shown')).toBe('Ves 25 de 59.')
    expect(Math.max(...pages())).toBe(0)
    await press('surnames.more')

    await vi.waitFor(() => expect(all('surnames.ranked')).toHaveLength(50))
    expect(pages()).toContain(1)
    expect(url()).toBe('/t/glim/apellidos/mas-comunes?pages=2')
    await press('surnames.more')
    await vi.waitFor(() => expect(all('surnames.ranked')).toHaveLength(59))
    expect(find('surnames.more')).toBeNull()
  })

  it('test_a_surname_opens_its_spellings_and_those_who_carry_it', async () => {
    const { all, text, texts, press, find, url } = await render(undefined, '/mas-comunes')
    await vi.waitFor(() => expect(all('surnames.ranked')).toHaveLength(5))
    const row = all('surnames.ranked').find((one) => one.textContent.includes('Vexlantis'))!
    expect(spokenText(row)).toContain('desde la generación 3, por Íñigo, Yortu · siglo XIX')
    await press(row)

    await vi.waitFor(() => expect(all('surnames.carrier')).toHaveLength(2))
    expect(text('surnames.carrierCount')).toBe('2 antepasados, del más cercano al más lejano.')
    expect(text('surnames.spellings')).toBe('Escrito siempre igual.')
    expect(texts('surnames.carrier')[0]).toBe(
      'QV Quimbo Vexlantis tu bisabuelo · 1890 generación 3'
    )
    expect(row.getAttribute('aria-pressed')).toBe('true')
    expect(url()).toBe('/t/glim/apellidos/mas-comunes')
    await press('surnames.close')
    expect(find('surnames.panel')).toBeNull()
  })

  it('test_the_typed_surname_never_appears_in_the_address', async () => {
    const location = () => TestBed.inject(Location)
    const { all, type, text, press, find, url, harness } = await render(
      manyCarriers('Vexlantis'),
      '/mas-comunes'
    )
    const writes = [vi.spyOn(location(), 'go'), vi.spyOn(location(), 'replaceState')]
    type('vexlan')
    await vi.waitFor(() => expect(text('surnames.found')).toBe('1 apellido con «vexlan».'))
    await vi.waitFor(() => expect(all('surnames.ranked')).toHaveLength(1))
    await press('surnames.ranked')
    await vi.waitFor(() => expect(find('surnames.panel')).not.toBeNull())
    await vi.waitFor(() => expect(find('surnames.morePeople')).not.toBeNull())
    await press('surnames.morePeople')

    // Kept beside the address, also after a number is written in it.
    expect(url()).toBe('/t/glim/apellidos/mas-comunes?people=2')
    await vi.waitFor(() =>
      expect(JSON.stringify(location().getState())).toMatch(/vexlan.*vexlantis/)
    )
    const written = writes.flatMap(({ mock }) =>
      mock.calls.map(([path, query]) => `${path}?${query ?? ''}`)
    )
    expect(written).not.toEqual([])
    expect(foldName([url(), location().path(true), ...written].join(' '))).not.toContain('vexl')

    // Another search closes the open surname.
    type('zzz')
    await vi.waitFor(() =>
      expect(text('surnames.found')).toBe('Ninguno de tus antepasados lleva un apellido con «zzz».')
    )
    await harness.fixture.whenStable()
    expect(find('surnames.panel')).toBeNull()
  })

  it('test_another_search_closes_the_open_surname_and_starts_from_the_first_page', async () => {
    const { all, type, press, find, url } = await render(manyCarriers(), '/mas-comunes?look=table')
    await press('surnames.more')
    await vi.waitFor(() => expect(all('surnames.ranked')).toHaveLength(41))
    await press('surnames.ranked')
    await vi.waitFor(() => expect(find('surnames.morePeople')).not.toBeNull())
    await press('surnames.morePeople')
    await vi.waitFor(() => expect(all('surnames.carrier')).toHaveLength(30))
    expect(url()).toBe('/t/glim/apellidos/mas-comunes?look=table&pages=2&people=2')

    // The open surname is among the results too.
    type('g')
    await vi.waitFor(() => expect(all('surnames.ranked')).toHaveLength(1))
    await vi.waitFor(() => expect(url()).toBe('/t/glim/apellidos/mas-comunes?look=table'))
    expect(all('surnames.ranked')[0].textContent).toContain('Glim')
    expect(find('surnames.panel')).toBeNull()
  })

  it('test_another_surname_opens_from_its_first_page_of_persons', async () => {
    const { all, press, find, url } = await render(manyCarriers(), '/mas-comunes')
    await press('surnames.ranked')
    await vi.waitFor(() => expect(find('surnames.morePeople')).not.toBeNull())
    await press('surnames.morePeople')
    expect(url()).toBe('/t/glim/apellidos/mas-comunes?people=2')
    await press(all('surnames.ranked')[1])

    expect(url()).toBe('/t/glim/apellidos/mas-comunes')
    expect(all('surnames.ranked')[1].getAttribute('aria-pressed')).toBe('true')
  })

  it('test_each_entry_of_the_history_has_its_own_search', async () => {
    const { harness, type, text, press, find } = await render(
      fictionalFamily(),
      '/mas-comunes?look=table'
    )
    TestBed.inject(Router).setUpLocationChangeListener()
    const field = () => find('surnames.field')!.querySelector('input')!.value
    type('vexlan')
    await vi.waitFor(() => expect(text('surnames.found')).toContain('«vexlan»'))
    await press('surnames.ranked')
    await vi.waitFor(() => expect(find('surnames.panel')).not.toBeNull())

    // As "Más" does, and the page is the same component.
    await harness.navigateByUrl('/t/glim/apellidos/mas-comunes')
    expect(field()).toBe('')
    expect(find('surnames.panel')).toBeNull()
    type('skrin')
    await vi.waitFor(() => expect(text('surnames.found')).toContain('«skrin»'))

    TestBed.inject(Location).back()
    await vi.waitFor(() => expect(field()).toBe('vexlan'))
    await vi.waitFor(() => expect(text('surnames.found')).toContain('«vexlan»'))
    await vi.waitFor(() => expect(find('surnames.panel')).not.toBeNull())
    expect(JSON.stringify(TestBed.inject(Location).getState())).toMatch(/vexlan.*vexlantis/)
  })

  it('test_a_carrier_says_another_spelling_and_a_thread_an_uncertain_year', async () => {
    const { harness, all, text, texts, press } = await render(
      smallTree({
        root: { father: 'f', mother: 'm', surname: 'Glím', living: true },
        f: { father: 'ff', surname: 'Glím' },
        ff: { father: 'fff', surname: 'Glím', born: smallEvent('/+1650') },
        fff: { surname: 'GLIM' },
        m: { father: 'mf', surname: 'Tarn' },
        mf: { surname: 'Tarn', died: 1700 },
      }),
      '/hasta-donde-llegan'
    )
    expect(texts('surnames.threadReach').slice(0, 1)).toEqual([
      'Son 4 generaciones de padre a hijo. La fecha más antigua que tenemos es c. 1650; más arriba siguen sin fecha.',
    ])
    expect(texts('surnames.threadReach')).toContain(
      'Llega al menos a 1700: solo conocemos 1 generación.'
    )
    await harness.navigateByUrl('/t/glim/apellidos/mas-comunes')
    await vi.waitFor(() => expect(all('surnames.ranked')).toHaveLength(2))
    await press('surnames.ranked')
    await vi.waitFor(() => expect(all('surnames.carrier')).toHaveLength(3))
    expect(text('surnames.spellings')).toBe('Escrito de 2 formas: Glím, GLIM.')
    const rows = texts('surnames.carrier')
    expect(rows[0]).not.toContain('escrito')
    expect(rows[2]).toContain('escrito GLIM')
    await press(all('surnames.ranked')[1])
    await vi.waitFor(() => expect(texts('surnames.carrier').join()).toContain('m. 1700'))
  })

  it.each(['hidden', 'name_only', 'full'] as const)(
    'test_no_year_is_shown_for_a_living_person_on_the_surnames_page: %s',
    async (policy) => {
      const family = eightSurnames()
      const { harness, host, all, press } = await render(
        policy === 'full' ? family : redactLiving(family, policy)
      )
      let seen = spokenText(host)
      await harness.navigateByUrl('/t/glim/apellidos/hasta-donde-llegan')
      await vi.waitFor(() => expect(all('surnames.chain')).not.toEqual([]))
      for (const chain of all('surnames.chain')) await press(chain)
      seen += spokenText(host)
      await harness.navigateByUrl('/t/glim/apellidos/mas-comunes')
      await vi.waitFor(() => expect(all('surnames.ranked')).not.toEqual([]))
      const names = all('surnames.ranked').map((row) => row.querySelector('span')!.textContent)
      expect(names).not.toEqual([])
      for (const at of names.keys()) {
        await press(all('surnames.ranked')[at])
        await vi.waitFor(() => expect(all('surnames.carrier')).not.toEqual([]))
        seen += spokenText(host)
      }

      expect(seen).toContain('1900')
      expect(seen).not.toMatch(/19(90|61)/)
    }
  )

  it('test_the_table_says_everything_the_chart_says', async () => {
    const { host, find, press, url, text, harness } = await render(
      eightSurnames(),
      '/por-generacion'
    )
    const section = find('surnames.generations')!
    const bars = [...section.querySelectorAll('rt-share-bars li')].map((bar) => spokenText(bar))
    expect(bars).toEqual(['Gen. 1 · 2 de 2', 'Gen. 2 · 4 de 4', 'Gen. 3 · 4 de 6'])
    expect(spokenText(section.querySelector('[role="heading"]'))).toContain(
      'Todavía conocemos muy pocos apellidos'
    )
    expect(spokenText(section.querySelector('[data-lead]'))).toContain('Cada barra es la parte')
    expect(text('surnames.richest')).toBe(
      'La generación con más apellidos distintos es la 3: tiene 5.'
    )
    openMoreOptions(host)
    await harness.fixture.whenStable()
    await press('charts.asTable')

    await vi.waitFor(() => expect(host.querySelectorAll('tbody tr')).toHaveLength(3))
    const numbers = [...host.querySelectorAll('tbody tr')].map((row) =>
      [...row.children].map((cell) => cell.textContent.trim())
    )
    expect(numbers).toEqual([
      ['1', '2', '2', '2', '2'],
      ['2', '4', '4', '4', '4'],
      ['3', '7', '6', '5', '4'],
    ])
    expect(bars.map((bar) => bar.match(/\d+/g))).toEqual(
      numbers.map(([generation, , named, , unshared]) => [generation, unshared, named])
    )
    expect(url()).toBe('/t/glim/apellidos/por-generacion?look=table')
  })

  it('test_a_tree_of_120_generations_shows_the_first_ones_until_it_is_asked_for_all', async () => {
    const tree = syntheticTree({
      ...{ seed: 3, personCount: 1500, depth: 10, spineLength: 120, collapseRate: 0 },
      twoSurnames: true,
    })
    const { host, find, press, harness } = await render(tree, '/por-generacion?look=table')
    const rows = () => host.querySelectorAll('tbody tr').length
    const more = () => find('surnames.allGenerations')!
    const first = rows()
    expect(first).toBeGreaterThanOrEqual(12)
    expect(first).toBeLessThanOrEqual(30)
    expect(spokenText(more())).toBe('Ver las 120 generaciones')
    expect(more().getAttribute('aria-expanded')).toBe('false')
    openMoreOptions(host)
    await harness.fixture.whenStable()
    await press('charts.asTable')
    expect(host.querySelectorAll('rt-share-bars li')).toHaveLength(first)

    await press(more())
    expect(host.querySelectorAll('rt-share-bars li')).toHaveLength(120)
    expect(more().getAttribute('aria-expanded')).toBe('true')
  })

  it('test_a_viewer_without_parents_reads_an_invitation', async () => {
    const { text, find } = await render(smallTree({ root: { surname: 'Glim' } }))

    expect(text('surnames.empty')).toContain('Todavía no conocemos a tus papás')
    expect(find('surnames.orderSummary')).toBeNull()
  })

  it('test_each_tab_shows_one_thing_and_says_what_it_is', async () => {
    const { harness, host, find, text, url, store } = await render()
    store.chooseViewer('root')
    await harness.fixture.whenStable()
    const shown = ['surnames.inOrder', 'surnames.thread', 'surnames.ranked', 'surnames.generations']
    const seen = [[url(), text('pageHead.lead'), shown.filter((id) => find(id) !== null)]]
    for (const mode of ['reach', 'common', 'generations']) {
      find(`modes.${mode}`)!.click()
      await vi.waitFor(() =>
        expect(find(`modes.${mode}`)?.getAttribute('aria-selected')).toBe('true')
      )
      await vi.waitFor(() => expect(find('pageHead.lead')).not.toBeNull())
      await harness.fixture.whenStable()
      await vi.waitFor(() => expect(shown.some((id) => find(id) !== null)).toBe(true))
      seen.push([url(), text('pageHead.lead'), shown.filter((id) => find(id) !== null)])
    }

    expect(host.querySelectorAll('h1')).toHaveLength(1)
    expect(seen).toEqual([
      [
        '/t/glim/apellidos',
        'Los apellidos que llevas y de quién viene cada uno.',
        ['surnames.inOrder'],
      ],
      [
        '/t/glim/apellidos/hasta-donde-llegan',
        'Tu apellido y los de tus abuelos, de hijo a papá, hasta donde se puede seguir.',
        ['surnames.thread'],
      ],
      [
        '/t/glim/apellidos/mas-comunes',
        'Todos los apellidos de tus antepasados, empezando por el que más se repite.',
        ['surnames.ranked'],
      ],
      [
        '/t/glim/apellidos/por-generacion',
        'Cuántos apellidos distintos había en cada generación de tus antepasados.',
        ['surnames.generations'],
      ],
    ])
  })

  describe('on a desktop', () => {
    beforeEach(() => {
      document.documentElement.style.setProperty('--breakpoint-desktop', '1024px')
      vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    })

    afterEach(() => document.documentElement.style.removeProperty('--breakpoint-desktop'))

    it('test_the_chosen_surname_stands_beside_the_list_with_whom_it_comes_from', async () => {
      const { all, find, text, press, url } = await render(eightSurnames())
      await vi.waitFor(() => expect(text('surnames.side')).toContain('Glimworth'))
      const pressed = () => all('surnames.inOrder').map((row) => row.getAttribute('aria-pressed'))
      expect(pressed().slice(0, 2)).toEqual(['true', 'false'])

      const [morplin] = all('surnames.inOrder').filter((row) => spokenText(row).includes('Morplin'))
      await press(morplin)
      await vi.waitFor(() => expect(text('surnames.side')).toContain('Morplin'))
      // Both of its places are chosen at once: it is one surname.
      expect(pressed().filter((one) => one === 'true')).toHaveLength(2)
      expect(text('surnames.side')).toContain('Tu apellido número 5 y 6')
      expect(text('surnames.side')).toContain('Te llega 2 veces')
      expect(text('surnames.side')).toMatch(/Personas que lo llevan 2/)
      expect(text('surnames.side')).toMatch(/Lugar entre los más comunes 3\.º/)
      await vi.waitFor(() => expect(all('surnames.carrier')).toHaveLength(2))
      expect(url()).toBe('/t/glim/apellidos')

      await press('surnames.everybody')
      await vi.waitFor(() => expect(find('surnames.panel')).not.toBeNull())
      expect(text('surnames.panel')).toContain('Quiénes llevan Morplin')
      expect(url()).toBe('/t/glim/apellidos/mas-comunes')
    })

    it('test_the_list_of_the_most_common_ones_has_its_persons_beside_it', async () => {
      const { all, find, text, press } = await render(eightSurnames(), '/mas-comunes')
      await vi.waitFor(() => expect(find('surnames.panel')).not.toBeNull())
      expect(all('surnames.ranked')[0].contains(find('surnames.panel'))).toBe(false)
      expect(all('surnames.ranked')[0].getAttribute('aria-pressed')).toBe('true')
      expect(find('surnames.close')).toBeNull()

      await press(all('surnames.ranked')[1])
      const name = all('surnames.ranked')[1].querySelector('.type-body-strong')!.textContent
      await vi.waitFor(() => expect(text('surnames.panel')).toContain(name))
      await press(all('surnames.ranked')[1])
      expect(text('surnames.panel')).toContain(name)
    })
  })
})
