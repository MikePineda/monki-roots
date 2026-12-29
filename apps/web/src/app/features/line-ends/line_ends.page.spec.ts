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
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'

/** 121 persons where a line ends, all through the father's father but two. */
function familyOfManyEnds(): TreeData {
  const persons: Record<string, SmallTreePerson> = {}
  for (let at = 0; at < 120; at++) {
    persons[`p${at}`] = { father: `p${at + 1}`, mother: `m${at + 1}` }
  }
  return smallTree(persons, { rootId: 'p0' } as object)
}

describe('LineEndsPage', () => {
  let server: FakeTreeServer

  async function render(tree: TreeData = fictionalFamily(), address = '', viewer = 'root') {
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
    if (viewer !== '') store.chooseViewer(viewer)
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(`/t/glim/tiempo/donde-se-corta${address}`)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(id).at(0) ?? null
    const text = (id: string) => spokenText(find(id))
    const ids = (id: string) =>
      all(id).map((link) => link.getAttribute('href')!.replace('/t/glim/persona/', ''))
    const press = async (id: string) => {
      find(id)!.click()
      await harness.fixture.whenStable()
    }
    const url = () => TestBed.inject(Router).url
    await vi.waitFor(() => {
      if (!find('lineEnds.ends') && !find('lineEnds.empty')) throw new Error('still loading')
    })
    await harness.fixture.whenStable()
    return { harness, store, host, all, find, text, ids, press, url }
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

  it('test_the_page_says_where_the_tree_ends_for_each_grandparent', async () => {
    const { host, all, text } = await render()

    expect(host.querySelector('h1')?.textContent).toBe('Dónde se corta')
    expect(text('pageHead.lead')).toContain('Tu árbol se corta en 2 personas')
    expect(all('lineEnds.tile').map((tile) => spokenText(tile))).toEqual([
      'Íñigo 1 línea que se corta, en la generación 5',
      'Brisella 1 línea que se corta, en la generación 2',
      'Yortu 1 línea que se corta, en la generación 5',
      'Abuela materna sin datos todavía no sabemos quién fue',
    ])
    expect(text('lineEnds.start')).toContain('empieza por el lado de Brisella')
  })

  it('test_whoever_only_watches_reads_of_the_tree_and_not_of_theirs', async () => {
    const { text } = await render(undefined, '', '')

    expect(text('pageHead.lead')).toContain('El árbol se corta en 2 personas')
  })

  it('test_every_person_has_a_face_before_the_name', async () => {
    const { all } = await render()

    for (const row of [...all('lineEnds.ends'), ...all('lineEnds.halfOpen')])
      expect(row.querySelector('rt-face')).not.toBeNull()
  })

  it('test_line_ends_are_listed_nearest_first', async () => {
    const { ids, all } = await render()

    expect(ids('lineEnds.ends')).toEqual(['grandma', 'myth'])
    const [near, far] = all('lineEnds.ends').map((row) => spokenText(row))
    expect(near).toContain('tu abuela · generación 2 · 1922 No conocemos a sus papás · sin país · ')
    expect(far).toContain('· leyenda')
  })

  it('test_the_list_can_be_filtered_by_grandparent', async () => {
    const { ids, find, press, url, text } = await render()
    await press('lineEnds.filter.2')

    await vi.waitFor(() => expect(ids('lineEnds.ends')).toEqual(['grandma']))
    expect(url()).toBe('/t/glim/tiempo/donde-se-corta?grandparent=2')
    expect(find('lineEnds.filter.2')?.getAttribute('aria-pressed')).toBe('true')
    expect(find('lineEnds.all')?.getAttribute('aria-pressed')).toBe('false')
    expect(text('lineEnds.endsCount')).toBe('Por Brisella: 1 persona sin papás anotados.')
    // Nobody recorded the fourth grandparent, so there is nothing to filter by.
    expect(find('lineEnds.filter.4')).toBeNull()

    await press('lineEnds.all')
    await vi.waitFor(() => expect(ids('lineEnds.ends')).toEqual(['grandma', 'myth']))
    expect(url()).toBe('/t/glim/tiempo/donde-se-corta')
  })

  it('test_half_open_ends_are_listed_apart', async () => {
    const { ids, all, text } = await render()

    await vi.waitFor(() =>
      expect(ids('lineEnds.halfOpen')).toEqual([
        ...['mum', 'grandpa', 'mumsDad', 'founder', 'undated'],
      ])
    )
    expect(spokenText(all('lineEnds.halfOpen')[0])).toContain('No conocemos a su mamá')
    expect(text('lineEnds.halfOpenCount')).toContain('5 personas')
  })

  it('test_a_long_list_comes_a_page_at_a_time', async () => {
    const { ids, text, press, url, find } = await render(familyOfManyEnds(), '', 'p0')
    // First only the nearest ones, and how many there are.
    expect(ids('lineEnds.ends')).toEqual(['m1', 'm2', 'm3', 'm4', 'm5'])
    expect(text('lineEnds.endsMore')).toBe('Ver las 121')
    expect(find('lineEnds.endsShown')).toBeNull()
    await press('lineEnds.endsMore')
    await vi.waitFor(() => expect(ids('lineEnds.ends')).toHaveLength(50))
    expect(url()).toBe('/t/glim/tiempo/donde-se-corta?ends=1')
    // The reader goes on from the first one who was not there.
    await vi.waitFor(() => expect(document.activeElement?.getAttribute('href')).toContain('m6'))
    expect(text('lineEnds.endsShown')).toBe('Ves 50 de 121.')
    await press('lineEnds.endsMore')

    await vi.waitFor(() => expect(ids('lineEnds.ends')).toHaveLength(100))
    expect(url()).toBe('/t/glim/tiempo/donde-se-corta?ends=2')
    await vi.waitFor(() => expect(document.activeElement?.getAttribute('href')).toContain('m51'))
    await press('lineEnds.endsMore')
    await vi.waitFor(() => expect(ids('lineEnds.ends')).toHaveLength(121))
    expect(new Set(ids('lineEnds.ends')).size).toBe(121)
    expect(find('lineEnds.endsMore')).toBeNull()
    expect(text('lineEnds.endsShown')).toBe('Ves 121 de 121.')
  })

  it('test_an_address_opens_the_same_rows_and_survives_nonsense', async () => {
    const { ids, find } = await render(familyOfManyEnds(), '?ends=999&grandparent=9&half=x', 'p0')

    await vi.waitFor(() => expect(ids('lineEnds.ends')).toHaveLength(121))
    expect(find('lineEnds.all')?.getAttribute('aria-pressed')).toBe('true')
    // Arriving takes the focus from nobody.
    expect(document.activeElement?.closest('[data-testid="lineEnds.ends"]') ?? null).toBeNull()
  })

  it('test_known_of_expected_is_written_per_generation', async () => {
    const { find, host, harness } = await render()
    const chart = find('lineEnds.generations')!
    const bars = [...chart.querySelectorAll('rt-share-bars li')].map((bar) => spokenText(bar))

    expect(bars).toHaveLength(12)
    expect(bars.slice(0, 3)).toEqual(['2 de 2 papás', '3 de 4 abuelos', '2 de 8 bisabuelos'])
    expect(bars[11]).toBe('0 de 4,096 undécimos abuelos')
    expect(chart.querySelector('[role="heading"]')?.textContent).toContain('hasta la generación 1')
    // On a phone its table is in "Más opciones".
    openMoreOptions(host)
    await harness.fixture.whenStable()
    find('charts.asTable')!.click()
    await vi.waitFor(() => expect(host.querySelectorAll('table tbody tr')).toHaveLength(12))
    const cells = [...host.querySelectorAll('tbody tr')[1].children].map((cell) =>
      cell.textContent?.trim()
    )
    expect(cells).toEqual(['2. abuelos', '3', '4'])
  })

  it('test_a_tree_with_no_ends_recorded_gets_an_honest_state', async () => {
    const { text, find } = await render(smallTree({ root: { born: 1990 } }))

    expect(text('lineEnds.empty')).toContain('Nadie ha anotado todavía quiénes son tus papás')
    expect(find('lineEnds.tile')).toBeNull()
    expect(find('lineEnds.generations')).toBeNull()
  })

  it('test_the_page_follows_the_viewer', async () => {
    const { store, text } = await render()
    store.chooseViewer('mum')

    await vi.waitFor(() => expect(text('pageHead.lead')).toContain('en 1 persona:'))
  })

  it('test_a_hidden_living_person_is_a_living_relative', async () => {
    const tree = fictionalFamily()
    for (const person of tree.persons) if (person.id === 'mum') person.living = true
    const { host, all } = await render(redactLiving(tree, 'hidden'))
    await vi.waitFor(() => expect(all('lineEnds.halfOpen')).toHaveLength(5))

    const mother = spokenText(all('lineEnds.halfOpen')[0])
    expect(mother).toContain('Familiar vivo')
    expect(mother).toContain('· vive')
    expect(mother).not.toContain('documentos')
    expect(host.textContent).not.toContain('Quorina')
    expect(host.textContent).not.toMatch(/undefined|null|\{\{/)
  })
})
