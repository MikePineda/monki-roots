import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { redactLiving, type TreeData } from '@monkiroots/shared'
import { smallTree, type SmallTreePerson } from '@monkiroots/shared/testing'
import { asDesktop } from '../../../testing/desktop-window'
import { FakeTreeServer, PASSPHRASE } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import {
  fictionalFamily,
  fictionalSnapshot,
  servedSnapshot,
} from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { installFakeDialog } from '../../../testing/fake-dialog'
import { correctedFamily, misplacedFamily, undatedFamily } from '../../../testing/misplaced-family'
import { movableView } from '../../../testing/movable-view'
import { settledTree } from '../../../testing/settled-tree'
import { spokenText } from '../../../testing/spoken-text'
import { LanguageService } from '../../core/i18n/language.service'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'

/** Everybody has two parents who share the paths, down to one path to `last`. */
function familyWithPaths(paths: number): TreeData {
  const persons: Record<string, SmallTreePerson> = {
    last: { gender: 'male', givenName: 'Feldrin' },
  }
  const add = (count: number, gender: 'male' | 'female'): string => {
    const id = `${gender}${count}`
    if (persons[id]) return id
    persons[id] = { gender }
    const half = Math.floor(count / 2)
    Object.assign(
      persons[id],
      count === 1
        ? { father: 'last' }
        : { father: add(count - half, 'male'), mother: add(half, 'female') }
    )
    return id
  }
  const root = add(paths, 'male')
  return { ...smallTree(persons), rootPersonId: root }
}

const portrait = (personId: string) => ({
  ...{ personId, version: 'aaaa' },
  ...{ width: 400, height: 500 },
})
const src = (personId: string) => `/api/v1/trees/glim/portraits/${personId}?v=aaaa`

/** What a tree may know of somebody alive. */
const livingFacts = {
  birth: { year: 1990, formal: '+1990', original: '1990', placeId: 'P1' },
  sourceCount: 2,
}

describe('PersonPage', () => {
  let server: FakeTreeServer
  let leaveTheDesktop: (() => void) | undefined
  /** Where the family is listed with years and places, and not drawn as faces. */
  const onADesktop = () => (leaveTheDesktop = asDesktop())

  async function visit(
    address: string,
    tree: TreeData = fictionalFamily(),
    snapshot = fictionalSnapshot(tree)
  ) {
    server.snapshot = snapshot
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(
          [
            { path: 't/glim', pathMatch: 'full', children: [] },
            { path: 't/glim/persona/:personId', loadComponent: () => import('./person.page') },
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
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(id).at(0) ?? null
    const text = spokenText
    const go = async (to: string) => {
      await harness.navigateByUrl(`/t/glim/persona/${to}`)
      await vi.waitFor(() => expect(find('person.header') ?? find('person.unknown')).not.toBeNull())
      await harness.fixture.whenStable()
    }
    const press = async (element: HTMLElement | null | undefined) => {
      element!.click()
      await harness.fixture.whenStable()
    }
    const hrefs = (id: string) =>
      [...(find(id)?.querySelectorAll('a') ?? [])].map((link) => link.getAttribute('href'))
    await go(address)
    const url = () => TestBed.inject(Router).url
    const settled = () => settledTree(harness.fixture)
    return { harness, store, host, all, find, text, go, press, hrefs, url, settled }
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
    leaveTheDesktop?.()
    leaveTheDesktop = undefined
  })

  it('test_the_person_page_says_the_relationship_to_the_viewer', async () => {
    const { store, host, find, text, go } = await visit('grandpa')

    expect(text(host.querySelector('[role="heading"][aria-level="1"]'))).toBe('Íñigo Glimworth')
    expect(text(find('person.header'))).toContain('1920–1990')
    expect(text(find('person.header'))).toContain('Nació en Port Glimmer')
    expect(text(find('person.header'))).toContain('Es tu abuelo paterno.')
    await go('founder')
    expect(text(find('person.header'))).toContain('Es tu bisabuelo por tu abuelo paterno.')

    store.chooseViewer('dad')
    await vi.waitFor(() => expect(text(find('person.header'))).toContain('Es tu abuelo paterno.'))
  })

  it('test_reliability_is_told_with_a_sentence', async () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'grandma')!.sourceCount = 0
    const { find, text, go } = await visit('dad', tree)
    expect(text(find('person.reliability'))).toBe(
      'Con documentos: el árbol tiene 2 fuentes de esta persona.'
    )
    await go('founder')
    // The export did not count its sources: that is not the same as none.
    expect(text(find('person.reliability'))).toContain('No sabemos si tiene documentos')
    await go('grandma')
    expect(text(find('person.reliability'))).toContain('Sin documentos')
    await go('myth')
    expect(text(find('person.reliability'))).toContain('Es parte de la leyenda')
    expect(text(find('person.header'))).toContain('Sería tu chozno por tu abuelo paterno.')
  })

  it('test_the_path_folds_its_middle_and_links_every_step', async () => {
    const persons: Record<string, SmallTreePerson> = {}
    for (let at = 0; at <= 8; at++) {
      persons[`g${at}`] = { gender: 'male', givenName: `Zorvan${at}`, surname: 'Tarnablix' }
      if (at < 8) persons[`g${at}`].father = `g${at + 1}`
    }
    const { all, find, text, press } = await visit('g8', smallTree(persons))

    expect(text(find('person.paths')?.querySelector('[role="heading"]'))).toBe('De ti a Zorvan8')
    expect(all('person.step')).toHaveLength(5)
    const button = find('person.steps')!.querySelector('button')
    expect(text(button)).toBe('Ver 4 generaciones más')
    await press(button)

    expect(all('person.step')).toHaveLength(9)
    expect(text(button)).toBe('Ver menos')
    const links = all('person.step').map((step) => step.querySelector('a')?.getAttribute('href'))
    expect(links[4]).toBe('/t/glim/persona/g4')
    // The last one is the person of this page.
    expect(links[8]).toBeUndefined()
    await press(button)
    expect(all('person.step')).toHaveLength(5)
  })

  it('test_a_person_reached_by_several_paths_lists_them', async () => {
    const { all, find, text, press, url } = await visit('founder')
    const steps = () => all('person.step').map(text)

    expect(text(find('person.paths')?.querySelector('[role="heading"]'))).toBe(
      'Llegas a Quimbo por 2 caminos'
    )
    const [first, second] = all('person.through')
    expect(text(first)).toBe('Por Íñigo, tu abuelo paterno bisabuelo · 3 pasos')
    expect(text(second)).toBe('Por Yortu, tu abuelo materno bisabuelo · 3 pasos')
    expect(first.getAttribute('aria-expanded')).toBe('true')
    expect(steps()[1]).toContain('Krellan')

    await press(second)
    expect(second.getAttribute('aria-expanded')).toBe('true')
    expect(first.getAttribute('aria-expanded')).toBe('false')
    expect(steps()[1]).toContain('Quorina')
    expect(url()).toBe('/t/glim/persona/founder?path=2')
    expect(text(find('person.paths'))).not.toContain('más cortos')
    await press(second)
    expect(steps()).toEqual([])
  })

  it('test_countless_paths_are_capped_and_said', async () => {
    const persons: Record<string, SmallTreePerson> = {}
    for (let at = 0; at < 40; at++) {
      const parents = { father: `m${at + 1}`, mother: `f${at + 1}` }
      persons[`m${at}`] = { ...parents, gender: 'male', givenName: `Zorvan${at}` }
      persons[`f${at}`] = { ...parents, gender: 'female', givenName: `Ombria${at}` }
    }
    persons['m40'] = { gender: 'male', givenName: 'Feldrin' }
    const { all, find, text } = await visit('m40', smallTree(persons))

    expect(all('person.through')).toHaveLength(5)
    expect(text(all('person.through')[0])).toContain('Por Zorvan2, tu abuelo paterno')
    expect(text(all('person.through')[1])).toContain('Por Zorvan2, otra línea')
    expect(text(find('person.paths'))).toContain(
      'Llegas a Feldrin por más de 549 mil millones de caminos'
    )
    expect(text(find('person.paths'))).toContain('Aquí están los 5 más cortos.')
  })

  it.each([
    ['name_only', 'ZG Zelpha Glimworth Es tu hija.'],
    ['hidden', 'Familiar vivo Es tu hija.'],
  ] as const)(
    'test_a_tree_that_withholds_the_living_says_so_of_each_of_them: %s',
    async (policy, who) => {
      const tree = fictionalFamily()
      Object.assign(
        tree.persons.find(({ id }) => id === 'root')!,
        livingFacts
      )
      const { store, find, text, go } = await visit('root', redactLiving(tree, policy))
      store.chooseViewer('dad')
      await go('root')

      const header = text(find('person.header'))
      expect(header).toContain(who)
      expect(header).toMatch(/Los datos de las personas vivas no se muestran\.$/)
      expect(header).not.toMatch(/\d|sin fechas/)
      expect(find('person.reliability')).toBeNull()
    }
  )

  it('test_a_tree_that_shows_the_living_tells_what_is_recorded_and_never_that_it_is_hidden', async () => {
    const tree = fictionalFamily()
    const zelpha = tree.persons.find(({ id }) => id === 'root')!
    Object.assign(zelpha, livingFacts)
    const { store, find, text, go } = await visit('root', tree)
    store.chooseViewer('dad')
    await go('root')

    expect(text(find('person.header'))).toMatch(
      /^ZG Zelpha Glimworth n\. 1990 Nació en .+ Es tu hija\.$/
    )
    expect(find('person.living')).toBeNull()
    expect(text(find('person.reliability'))).toContain('2')
  })

  it('test_a_living_person_that_the_tree_shows_without_dates_is_undated_as_anybody_is', async () => {
    const { store, find, text, go } = await visit('root')
    store.chooseViewer('dad')
    await go('root')
    expect(text(find('person.header'))).toBe('ZG Zelpha Glimworth sin fechas Es tu hija.')
    expect(find('person.reliability')).toBeNull()
  })

  it('test_a_living_person_without_a_name_is_not_a_blank', async () => {
    const tree = fictionalFamily()
    Object.assign(tree.persons[0], { displayName: '', givenName: '', surname: '' })
    const { find, text } = await visit('root', tree)

    expect(text(find('person.header'))).toContain('Familiar vivo')
  })

  it('test_partners_are_worded_as_co_parents', async () => {
    const { host, find, text, hrefs, go } = await visit('dad')

    expect(text(find('person.coParents')?.querySelector('h3'))).toBe('Tuvo hijos con')
    expect(hrefs('person.coParents')).toEqual(['/t/glim/persona/mum', '/t/glim/persona/other'])
    expect(hrefs('person.parents')).toEqual(['/t/glim/persona/grandpa', '/t/glim/persona/grandma'])
    expect(hrefs('person.children')).toHaveLength(3)
    // Their couple record has a marriage: nobody is told of it.
    expect(host.textContent).not.toMatch(/espos|casad|casó|1978/i)

    await go('other')
    expect(text(find('person.header'))).toContain('Tuvo hijos con tu padre.')
  })

  it('test_siblings_are_listed_in_order_and_open_their_page', async () => {
    const { find, all, text, hrefs, go, press, url } = await visit('root')

    expect(text(find('person.siblings')?.querySelector('[role="heading"]'))).toBe(
      'Sus hermanos (2)'
    )
    expect(hrefs('person.siblings')).toEqual([
      '/t/glim/persona/halfSister',
      '/t/glim/persona/brother',
    ])
    const rows = [...find('person.siblings')!.querySelectorAll('a')]
    expect(text(rows[0])).toBe('OG Ombria Glimworth n. 1970 · media hermana')
    expect(text(rows[1])).toBe('TG Tavrik Glimworth n. 1985')

    await press(rows[1])
    await vi.waitFor(() => expect(url()).toBe('/t/glim/persona/brother'))
    await vi.waitFor(() => expect(text(all('person.header')[0])).toContain('Tavrik'))
    expect(hrefs('person.siblings')).toEqual(['/t/glim/persona/halfSister', '/t/glim/persona/root'])
    // They share a father and nobody recorded a mother: nothing proves "half".
    await go('grandpa')
    expect(text(find('person.siblings')?.querySelector('a'))).toBe('YÑ Yortu Ñandrél n. 1925')
  })

  it('test_a_living_sibling_has_a_name_and_nothing_that_dates_them', async () => {
    // As a server that shares everything about the living would send it.
    const tree = fictionalFamily()
    const [brother, halfSister] = ['brother', 'halfSister'].map((id) =>
      tree.persons.find((person) => person.id === id)!
    )
    Object.assign(brother, { living: true, birth: { ...brother.birth, placeId: 'P1' } })
    Object.assign(halfSister, { living: true, displayName: '', givenName: '', surname: '' })
    const { find, text } = await visit('root', tree)

    const rows = [...find('person.siblings')!.querySelectorAll('a')].map(text)
    expect(rows.sort()).toEqual(['Familiar vivo vive · media hermana', 'TG Tavrik Glimworth vive'])
  })

  it('test_a_person_without_siblings_has_no_siblings_section', async () => {
    const { find, host } = await visit('founder')

    expect(find('person.family')).not.toBeNull()
    expect(find('person.siblings')).toBeNull()
    expect(host.textContent).not.toContain('hermanos')
  })

  it('test_the_person_header_appears_once_the_name_has_scrolled_away', async () => {
    const { host, find, harness, press, go, url } = await visit('dad')
    TestBed.inject(Router).setUpLocationChangeListener()
    await go('grandpa')
    const view = movableView(host, { '[aria-level="1"]': 0 })
    const scrollTo = async (top: number) => {
      view.scrollTo(top)
      await harness.fixture.whenStable()
    }
    const head = () => spokenText(find('person.runningHead'))
    await scrollTo(20)
    expect(head()).toBe('')

    await scrollTo(200)
    expect(head()).toBe('Volver Íñigo Glimworth')
    expect(document.title).not.toMatch(/Íñigo|Glimworth/)
    await scrollTo(0)
    expect(head()).toBe('')

    await scrollTo(200)
    await press(find('person.backAgain'))
    await vi.waitFor(() => expect(url()).toBe('/t/glim/persona/dad'))
  })

  it('test_a_huge_count_of_paths_is_said_in_words', async () => {
    const persons: Record<string, SmallTreePerson> = {}
    for (let at = 0; at < 24; at++) {
      const parents = { father: `m${at + 1}`, mother: `f${at + 1}` }
      persons[`m${at}`] = { ...parents, gender: 'male', givenName: `Zorvan${at}` }
      persons[`f${at}`] = { ...parents, gender: 'female', givenName: `Ombria${at}` }
    }
    persons['m24'] = { gender: 'male', givenName: 'Feldrin' }
    const { find, text, go } = await visit('m24', smallTree(persons))
    const heading = () => text(find('person.paths')?.querySelector('[role="heading"]'))

    expect(heading()).toBe('Llegas a Feldrin por más de 8 millones de caminos')
    await go('m11')
    expect(heading()).toBe('Llegas a Zorvan11 por 1,024 caminos')
  })

  it('test_a_million_paths_are_still_said_in_figures', async () => {
    const heading = async (paths: number) => {
      const { find, text } = await visit('last', familyWithPaths(paths))
      return text(find('person.paths')?.querySelector('[role="heading"]'))
    }

    expect(await heading(1_000_000)).toBe('Llegas a Feldrin por 1,000,000 caminos')
    expect(await heading(1_000_001)).toBe('Llegas a Feldrin por más de un millón de caminos')
  })

  it('test_a_legendary_name_is_also_in_italics_in_the_header', async () => {
    const { host, find, harness, go } = await visit('dad')
    const view = movableView(host, { '[aria-level="1"]': 0 })
    const style = async () => {
      view.scrollTo(200)
      await harness.fixture.whenStable()
      return find('person.runningHead')!.querySelector('.type-name-legendary') !== null
    }

    expect(await style()).toBe(false)
    await go('myth')
    expect(await style()).toBe(true)
  })

  it('test_a_dated_person_links_to_the_timeline_at_their_year', async () => {
    const { find, text, go } = await visit('grandpa')

    await vi.waitFor(() => expect(find('person.timeline')).not.toBeNull())
    await vi.waitFor(() => expect(find('person.map')).not.toBeNull())
    expect(find('person.timeline')?.getAttribute('href')).toBe(
      '/t/glim/tiempo/quien-vivia?year=1920'
    )
    expect(text(find('person.timeline'))).toBe('Ver su año en la línea del tiempo 1920')
    expect(find('person.map')?.getAttribute('href')).toBe('/t/glim/lugares/mapa?country=XA')
    // Nobody recorded a year of birth: one guessed from the family is no link.
    await go('undated')
    expect(find('person.timeline')).toBeNull()
    expect(find('person.map')).toBeNull()
  })

  it('test_a_doubtful_country_is_said_to_be_approximate', async () => {
    const tree = fictionalFamily()
    Object.assign(tree.places[0], { countryCode: 'DE', approximate: true })
    const { harness, find, text } = await visit('grandpa', tree)
    await vi.waitFor(() => expect(find('person.map')).not.toBeNull())

    expect(text(find('person.map'))).toBe('Ver su país en el mapa Alemania (aproximado)')
    TestBed.inject(LanguageService).choose('en')
    await harness.fixture.whenStable()
    await vi.waitFor(() =>
      expect(text(find('person.map'))).toBe('See their country on the map Germany (approximate)')
    )
  })

  it('test_a_place_out_of_its_time_is_said_to_be_doubtful_wherever_it_is_written', async () => {
    onADesktop()
    const { harness, find, text, go, settled } = await visit('old', misplacedFamily())
    await settled()

    const header = () => text(find('person.header'))
    expect(header()).toContain('Nació en Zandrobar, Quarzel, Brasil · lugar dudoso')
    expect(header()).toContain('Murió en Zandrobar, Quarzel, Brasil · lugar dudoso')
    expect(text(find('person.doubtfulPlace'))).toBe(
      'Este lugar no cuadra con el año: los registros de esa tierra no llegan tan atrás. Por eso no lo ponemos en el mapa ni contamos su país. Puede ser otro lugar con el mismo nombre.'
    )
    expect(find('person.map')).toBeNull()

    TestBed.inject(LanguageService).choose('en')
    await harness.fixture.whenStable()
    await vi.waitFor(() =>
      expect(header()).toContain('Born in Zandrobar, Quarzel, Brasil · doubtful place')
    )
    TestBed.inject(LanguageService).choose('es')

    // Born in the same place twelve centuries later.
    await go('recent')
    await vi.waitFor(() => expect(find('person.map')).not.toBeNull())
    await vi.waitFor(() => expect(header()).toContain('Nació en Zandrobar, Quarzel, Brasil'))
    expect(header()).not.toContain('dudoso')
    expect(find('person.doubtfulPlace')).toBeNull()
    expect(text(find('person.parents'))).toContain('Zandrobar, Quarzel, Brasil · lugar dudoso')
  })

  it('test_a_doubtful_place_without_a_year_is_explained_by_the_family', async () => {
    const { harness, find, all, text, settled } = await visit('elder', undatedFamily())
    await settled()

    const header = text(find('person.header'))
    expect(header).toContain('Nació en Zandrobar, Quarzel, Brasil · lugar dudoso')
    expect(header).toContain('Murió en Zandrobar, Quarzel, Brasil · lugar dudoso')
    expect(all('person.doubtfulUndatedPlace').map((note) => text(note))).toEqual([
      'No sabemos el año, pero esta persona o sus descendientes ya habían nacido antes de que alguien de la familia pudiera llegar a esa tierra. Por eso no ponemos este lugar en el mapa ni contamos su país. Puede ser otro lugar con el mismo nombre.',
    ])
    expect(find('person.doubtfulPlace')).toBeNull()
    expect(find('person.map')).toBeNull()

    TestBed.inject(LanguageService).choose('en')
    await harness.fixture.whenStable()
    await vi.waitFor(() =>
      expect(text(find('person.doubtfulUndatedPlace'))).toContain('We do not know the year')
    )
  })

  it('test_a_corrected_place_says_who_locates_it_and_why', async () => {
    const family = correctedFamily('GE')
    onADesktop()
    const { harness, find, all, text, go } = await visit('old', family, servedSnapshot(family))
    await vi.waitFor(() => expect(find('person.map')).not.toBeNull())

    const header = () => text(find('person.header'))
    const place = 'Zandrobar, Quarzel, Brasil'
    expect(header()).toContain(`Nació en ${place} · ubicado en Georgia por quien cuida este árbol`)
    expect(header()).toContain(`Murió en ${place} · ubicado en Georgia por quien cuida este árbol`)
    expect(text(find('person.map'))).toContain('Georgia')
    expect(all('person.correctedPlace').map((note) => text(note))).toEqual([
      'El país de este lugar lo dice quien cuida este árbol, no el registro. Contamos ese país, pero no sabemos el punto exacto.',
    ])
    expect(find('person.doubtfulPlace')).toBeNull()

    TestBed.inject(LanguageService).choose('en')
    await harness.fixture.whenStable()
    await vi.waitFor(() =>
      expect(header()).toContain(`${place} · located in Georgia by whoever looks after this tree`)
    )
    TestBed.inject(LanguageService).choose('es')

    // And in every list of persons.
    await go('recent')
    await vi.waitFor(() =>
      expect(text(find('person.parents'))).toContain(
        `${place} · ubicado en Georgia por quien cuida este árbol`
      )
    )
  })

  it('test_a_place_the_keeper_doubts_does_not_blame_the_year', async () => {
    const family = correctedFamily(null)
    const { find, text, settled } = await visit('old', family, servedSnapshot(family))
    await settled()

    expect(text(find('person.header'))).toContain('Zandrobar, Quarzel, Brasil · lugar dudoso')
    expect(text(find('person.doubtedPlace'))).toContain('Quien cuida este árbol revisó este lugar')
    expect(find('person.doubtfulPlace')).toBeNull()
    expect(find('person.map')).toBeNull()
  })

  it('test_a_vouched_place_needs_no_note', async () => {
    const family = correctedFamily('BR')
    const { find, text } = await visit('old', family, servedSnapshot(family))
    await vi.waitFor(() => expect(find('person.map')).not.toBeNull())

    expect(text(find('person.header'))).not.toMatch(/dudoso|ubicado/)
    for (const note of ['doubtful', 'doubted', 'corrected']) {
      expect(find(`person.${note}Place`)).toBeNull()
    }
  })

  it.each(['birth', 'death'] as const)(
    'test_the_note_is_there_when_only_the_place_of_the_%s_is_doubtful',
    async (doubtful) => {
      const tree = misplacedFamily()
      const old = tree.persons.find(({ id }) => id === 'old')!
      old[doubtful === 'birth' ? 'death' : 'birth']!.placeId = 'home'
      const { find, text, settled } = await visit('old', tree)
      await settled()

      expect(find('person.doubtfulPlace')).not.toBeNull()
      expect(text(find('person.header')).split('lugar dudoso')).toHaveLength(2)
    }
  )

  it('test_a_link_exists_only_where_the_timeline_or_the_map_opens_there', async () => {
    const tree = fictionalFamily()
    tree.places.push({ ...tree.places[0], id: 'P2', countryCode: 'XB' })
    const { birth } = tree.persons.find(({ id }) => id === 'grandpa')!
    const add = (id: string, year: number, placeId: string) =>
      tree.persons.push({
        ...{ ...tree.persons.find((person) => person.id === 'grandma')!, id },
        birth: { ...birth!, year, formal: `+${year}`, placeId },
      })
    add('older', 1050, 'P1')
    add('abroad', 1900, 'P2')
    const { store, find, go, settled } = await visit('older', tree)

    // Each page shows the other link, so the worker has answered.
    await vi.waitFor(() => expect(find('person.map')).not.toBeNull())
    await settled()
    expect(find('person.timeline')).toBeNull()
    await go('abroad')
    await vi.waitFor(() => expect(find('person.timeline')).not.toBeNull())
    await settled()
    expect(find('person.map')).toBeNull()

    // Seen by somebody without a single dated ancestor, there is no timeline at all.
    store.chooseViewer('grandma')
    await vi.waitFor(() => expect(find('person.timeline')).toBeNull())
    await settled()
    expect(find('person.timeline')).toBeNull()
  })

  it('test_a_living_person_has_no_link_to_a_year_or_a_country', async () => {
    const tree = fictionalFamily()
    const { birth } = tree.persons.find(({ id }) => id === 'dad')!
    Object.assign(tree.persons[0], { birth })
    const { find, host, settled } = await visit('root', tree)
    await settled()

    expect(find('person.timeline')).toBeNull()
    expect(find('person.map')).toBeNull()
    expect(host.innerHTML).not.toMatch(/year=|country=/)
  })

  it('test_somebody_without_a_known_relationship_is_told_so', async () => {
    const tree = fictionalFamily()
    tree.persons.push({ ...tree.persons[1], id: 'stranger', displayName: 'Vrenna Oxtal' })
    const { find, text } = await visit('stranger', tree)

    expect(text(find('person.header'))).toContain('No encontramos un parentesco directo')
    expect(find('person.paths')).toBeNull()
    expect(text(find('person.noParents'))).toContain('No conocemos a sus papás')
  })

  it('test_the_child_on_the_way_is_marked_and_a_long_list_folds', async () => {
    onADesktop()
    const persons: Record<string, SmallTreePerson> = {
      root: { father: 'kid0' },
      elder: { gender: 'male' },
    }
    for (let at = 0; at < 15; at++) persons[`kid${at}`] = { father: 'elder', born: 1900 + at }
    const { find, text, hrefs, press } = await visit('elder', smallTree(persons))

    expect(hrefs('person.children')).toHaveLength(12)
    expect(text(find('person.children')?.querySelector('a'))).toContain(
      'Por aquí llegas a esta persona'
    )
    const button = find('people.all')
    expect(text(button)).toBe('Ver todos (15)')
    await press(button)
    expect(hrefs('person.children')).toHaveLength(15)
  })

  it('test_an_unknown_person_gets_an_honest_state', async () => {
    const { host, find, text, go, press, url } = await visit('nobody')

    expect(text(find('person.unknown'))).toContain('Esta persona no está en el árbol')
    expect(host.querySelector('[aria-level="1"]')).not.toBeNull()
    expect(host.textContent).not.toContain('nobody')
    expect(find('person.unknown')!.querySelector('a')?.getAttribute('href')).toBe('/t/glim/buscar')
    await go('dad')
    expect(find('person.unknown')).toBeNull()
    await go('nobody')
    expect(find('person.header')).toBeNull()
    expect(find('back')).not.toBeNull()
    expect(url()).toBe('/t/glim/persona/nobody')
    await press(find('back'))
  })

  it('test_seeing_the_tree_as_somebody_goes_to_the_cover', async () => {
    const { store, find, press, url } = await visit('dad')
    await press(find('person.seeAs'))

    expect(store.viewer()).toBe('dad')
    await vi.waitFor(() => expect(url()).toBe('/t/glim'))
  })

  it('test_the_viewer_cannot_be_chosen_again', async () => {
    const { find, text } = await visit('root')

    expect(find('person.seeAs')).toBeNull()
    expect(find('person.paths')).toBeNull()
    expect(text(find('person.header'))).toContain('Eres tú.')
  })

  it('test_a_phone_draws_the_closest_family_as_faces_with_names_that_open_their_page', async () => {
    const { find, text, hrefs, press, url } = await visit('dad')

    expect(text(find('person.figure')!.querySelector('[role="heading"]'))).toBe('Su familia')
    expect(text(find('person.person'))).toContain('Krellan')
    expect(hrefs('person.parents').sort()).toEqual([
      '/t/glim/persona/grandma',
      '/t/glim/persona/grandpa',
    ])
    expect(text(find('person.parents'))).toContain('tu abuelo')
    expect(find('person.children')!.querySelectorAll('rt-face').length).toBeGreaterThan(0)
    await press(find('person.parents')!.querySelector('a'))
    await vi.waitFor(() => expect(url()).toMatch(/persona\/grand(ma|pa)$/))
  })

  it('test_a_desktop_lists_the_closest_family_with_years_and_places', async () => {
    onADesktop()
    const { find, text } = await visit('dad')

    expect(find('person.figure')).toBeNull()
    expect(text(find('person.parents')!.querySelector('[role="heading"]'))).toBe('Sus papás')
    expect(text(find('person.parents'))).toContain('Íñigo Glimworth 1920–1990')
  })

  it('test_whoever_has_a_name_of_one_word_has_it_whole_under_their_face', async () => {
    const tree = fictionalFamily()
    Object.assign(
      tree.persons.find(({ id }) => id === 'grandpa')!,
      {
        ...{ displayName: 'Zorvan', givenName: 'Zorvan', surname: '' },
      }
    )
    const { find, text } = await visit('dad', tree)

    expect(text(find('person.parents'))).toContain('Zorvan tu abuelo')
    expect(text(find('person.parents'))).not.toContain('Z.')
  })

  it('test_a_phone_folds_a_long_row_of_children', async () => {
    const persons: Record<string, SmallTreePerson> = { elder: { gender: 'male' } }
    for (let at = 0; at < 15; at++) persons[`kid${at}`] = { father: 'elder', born: 1900 + at }
    const { find, text, hrefs, press } = await visit('elder', smallTree(persons))

    expect(hrefs('person.children')).toHaveLength(12)
    expect(text(find('people.all'))).toBe('Ver todos (15)')
    await press(find('people.all'))
    expect(hrefs('person.children')).toHaveLength(15)
    expect(find('people.all')!.getAttribute('aria-expanded')).toBe('true')
  })

  it('test_a_far_ancestor_says_how_the_viewer_reaches_them_name_by_name', async () => {
    const { find, text, go } = await visit('founder')

    expect(text(find('person.way'))).toMatch(/^Llegas así: Tú › Krellan › /)
    // To a parent there is nothing in between.
    await go('dad')
    expect(find('person.way')).toBeNull()
  })

  it.each(['name_only', 'hidden'] as const)(
    'test_the_family_of_a_hidden_living_person_says_only_what_the_server_sent: %s',
    async (policy) => {
      for (const isDesktop of [false, true]) {
        if (isDesktop) onADesktop()
        const { host, text } = await visit('dad', redactLiving(fictionalFamily(), policy))
        const said = text(host)

        expect(said.includes('Zelpha')).toBe(policy === 'name_only')
        // Not a year of hers either.
        const born = fictionalFamily().persons.find(({ id }) => id === 'root')!.birth?.year
        if (born !== undefined) {
          expect(text(host.querySelector('[data-testid="person.children"]'))).not.toContain(
            String(born)
          )
        }
      }
    }
  )

  describe('an invitation', () => {
    interface Shared {
      text?: string
      files?: File[]
      url?: string
    }

    function device() {
      const share = vi.fn<(data: Shared) => Promise<void>>().mockResolvedValue()
      const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue()
      // A device that takes a text alone, and no list without files.
      const canShare = (data: Shared) => data.files === undefined
      vi.stubGlobal('navigator', { share, canShare, clipboard: { writeText } })
      return { share, writeText }
    }

    beforeEach(() => installFakeDialog())

    it('test_only_a_living_person_can_be_invited', async () => {
      const { host, find, text, go } = await visit('root')

      expect(text(find('person.invite'))).toBe('Invitar al árbol')
      expect(find('person.invite')!.getAttribute('aria-haspopup')).toBe('dialog')
      for (const dead of ['dad', 'brother', 'grandpa', 'myth']) {
        await go(dead)
        expect(find('person.invite'), dead).toBeNull()
        expect(host.querySelector('app-invitation-sheet'), dead).toBeNull()
      }
    })

    it.each(['full', 'name_only', 'hidden'] as const)(
      'test_a_living_person_is_invited_whatever_the_tree_shows_of_the_living: %s',
      async (policy) => {
        const { find, text, press } = await visit('root', redactLiving(fictionalFamily(), policy))
        await press(find('person.invite'))

        expect(text(find('invite.address'))).toBe(`${location.origin}/t/glim?you=root`)
      }
    )

    it('test_an_invitation_carries_no_passphrase_and_no_name', async () => {
      const { share, writeText } = device()
      const tree = fictionalFamily()
      const { host, find, text, press } = await visit('root', tree)
      await press(find('person.invite'))

      expect(host.querySelector('dialog')!.open).toBe(true)
      expect(text(host.querySelector('dialog h2'))).toBe('Invitar al árbol')
      const address = `${location.origin}/t/glim?you=root`
      const message = `Te invito al árbol de nuestra familia. Abre el enlace y lo verás desde tu lugar.\n${address}`
      expect(text(find('invite.message'))).toBe(message.split('\n')[0])
      expect(text(find('invite.address'))).toBe(address)
      expect(text(find('invite.passphrase'))).toBe(
        'La frase de la familia va aparte: mándala por otro lado.'
      )

      await press(find('invite.send'))
      expect(share).toHaveBeenCalledExactlyOnceWith({ text: message })
      await press(find('invite.copy'))
      expect(writeText).toHaveBeenCalledExactlyOnceWith(message)
      expect(text(find('invite.notice'))).toBe('Invitación copiada.')

      // Nobody is named, by the link or by the words, and the passphrase is in neither.
      const names = tree.persons.flatMap(({ givenName, surname }) => [givenName, surname])
      const sheet = text(host.querySelector('dialog'))
      for (const secret of [...names, PASSPHRASE, 'Familia Glimworth'].filter(Boolean)) {
        expect(message, secret).not.toContain(secret)
        expect(sheet, secret).not.toContain(secret)
      }
      expect(new URL(address).search).toBe('?you=root')
      expect(server.requests.join(' ')).not.toContain('you=')
    })

    it('test_an_invitation_is_said_in_english_too', async () => {
      const { share } = device()
      const { find, text, press } = await visit('root')
      TestBed.inject(LanguageService).choose('en')
      await vi.waitFor(() => expect(text(find('person.invite'))).toBe('Invite to the tree'))
      await press(find('person.invite'))
      await press(find('invite.send'))

      expect(share).toHaveBeenCalledExactlyOnceWith({
        text: `I invite you to our family tree. Open the link and you will see it from your place.\n${location.origin}/t/glim?you=root`,
      })
      expect(text(find('invite.passphrase'))).toBe(
        'The family passphrase goes separately: send it some other way.'
      )
    })

    it('test_a_device_that_shares_nothing_copies_the_invitation_and_says_when_it_cannot', async () => {
      const { host, find, text, press } = await visit('root')
      vi.stubGlobal('navigator', {})
      await press(find('person.invite'))

      expect(find('invite.send')).toBeNull()
      expect(text(find('invite.notice'))).toBe('')
      await press(find('invite.copy'))
      await vi.waitFor(() =>
        expect(text(find('invite.notice'))).toBe('No pudimos copiar la invitación.')
      )
      // Closed and opened again, it has nothing to say.
      await press(host.querySelector<HTMLElement>('dialog button'))
      expect(find('invite.copy')).toBeNull()
      await press(find('person.invite'))
      expect(text(find('invite.notice'))).toBe('')
    })

    it('test_a_share_that_fails_offers_to_copy_and_one_that_is_dismissed_says_nothing', async () => {
      const { share } = device()
      const { find, text, press } = await visit('root')
      await press(find('person.invite'))
      share.mockRejectedValueOnce(new DOMException('no', 'AbortError'))
      await press(find('invite.send'))
      expect(text(find('invite.notice'))).toBe('')

      share.mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'))
      await press(find('invite.send'))
      await vi.waitFor(() =>
        expect(text(find('invite.notice'))).toBe(
          'No se pudo compartir. Copia la invitación y mándala tú.'
        )
      )
    })
  })

  describe('an invitation for a descendant', () => {
    interface Shared {
      text?: string
      files?: File[]
    }

    function device() {
      const share = vi.fn<(data: Shared) => Promise<void>>().mockResolvedValue()
      const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue()
      const canShare = (data: Shared) => data.files === undefined
      vi.stubGlobal('navigator', { share, canShare, clipboard: { writeText } })
      return { share, writeText }
    }
    const WORDS = 'Te invito al árbol de nuestra familia. Abre el enlace y lo verás desde tu lugar.'

    beforeEach(() => installFakeDialog())

    it('test_the_page_of_anybody_offers_to_invite_a_descendant', async () => {
      const { find, text, go } = await visit('root')

      // The living and the dead, a far ancestor and somebody without children in the tree.
      for (const anybody of ['root', 'dad', 'brother', 'grandpa', 'myth']) {
        await go(anybody)
        expect(text(find('person.inviteDescendant')), anybody).toBe('Invitar a un descendiente')
        expect(find('person.inviteDescendant')!.getAttribute('aria-haspopup')).toBe('dialog')
      }
    })

    it('test_an_invitation_for_a_child_is_what_the_sheet_offers_first', async () => {
      const { share } = device()
      const { host, find, text, press } = await visit('grandpa')
      await press(find('person.inviteDescendant'))

      expect(host.querySelector('dialog')!.open).toBe(true)
      expect(text(host.querySelector('dialog h2'))).toBe('Invitar a un descendiente')
      const choice = find('inviteDescendant.who')!
      expect(choice.getAttribute('aria-label')).toBe('¿A quién invitas?')
      expect([...choice.querySelectorAll('button')].map((button) => text(button))).toEqual([
        ...['Hijo o hija', 'Nieto o nieta', 'Bisnieto o bisnieta'],
      ])
      expect(find('inviteDescendant.who.1')!.getAttribute('aria-pressed')).toBe('true')
      const address = `${location.origin}/t/glim?ancestor=grandpa`
      expect(text(find('invite.message'))).toBe(WORDS)
      expect(text(find('invite.address'))).toBe(address)
      expect(text(find('invite.passphrase'))).toBe(
        'La frase de la familia va aparte: mándala por otro lado.'
      )

      await press(find('invite.send'))
      expect(share).toHaveBeenCalledExactlyOnceWith({ text: `${WORDS}\n${address}` })
    })

    it.each([
      [2, 'grandpa', '?ancestor=grandpa&generations=2'],
      [3, 'root', '?ancestor=root&generations=3'],
    ] as const)(
      'test_the_link_follows_who_is_invited: %s generations below %s',
      async (steps, personId, query) => {
        const { writeText } = device()
        const { find, text, press } = await visit(personId)
        await press(find('person.inviteDescendant'))
        await press(find('invite.copy'))
        expect(text(find('invite.notice'))).toBe('Invitación copiada.')

        await press(find(`inviteDescendant.who.${steps}`))

        const address = `${location.origin}/t/glim${query}`
        expect(text(find('invite.address'))).toBe(address)
        // What was said of the other link is not said of this one.
        expect(text(find('invite.notice'))).toBe('')
        await press(find('invite.copy'))
        expect(writeText).toHaveBeenLastCalledWith(`${WORDS}\n${address}`)
      }
    )

    it('test_an_invitation_for_a_descendant_carries_no_passphrase_and_no_name', async () => {
      const { share } = device()
      const tree = fictionalFamily()
      const { host, find, text, press } = await visit('grandpa', tree)
      await press(find('person.inviteDescendant'))
      await press(find('inviteDescendant.who.2'))
      await press(find('invite.send'))

      const message = share.mock.calls.at(-1)![0].text!
      const names = tree.persons.flatMap(({ givenName, surname }) => [givenName, surname])
      // The sheet names nobody but whoever it lets the sender choose beside this person.
      const dialog = host.querySelector('dialog')!.cloneNode(true) as HTMLElement
      const choices = dialog.querySelectorAll('[data-testid^="inviteDescendant.partner."]')
      expect([...choices].map((choice) => text(choice))).toEqual([
        ...['También de Brisella Skrindle', 'De nadie más del árbol'],
      ])
      for (const choice of choices) choice.remove()
      const sheet = text(dialog)
      for (const secret of [...names, PASSPHRASE, 'Familia Glimworth'].filter(Boolean)) {
        expect(message, secret).not.toContain(secret)
        expect(sheet, secret).not.toContain(secret)
      }
      expect(message.split('\n')).toHaveLength(2)
      expect(server.requests.join(' ')).not.toMatch(/ancestor=|generations=|through=|partner=/)
    })

    it('test_a_link_says_through_whom_and_with_whom_once_its_sender_said_all_of_it', async () => {
      const { share } = device()
      const { find, text, press } = await visit('grandpa')
      const link = (query: string) => `${location.origin}/t/glim?ancestor=grandpa${query}`
      await press(find('person.inviteDescendant'))
      await press(find('inviteDescendant.who.2'))

      // Nothing was said yet: the link leaves it to its reader, and the sheet says so.
      expect(text(find('invite.address'))).toBe(link('&generations=2'))
      expect(text(find('inviteDescendant.asks'))).toBe(
        'Lo que no digas aquí se le pregunta a quien abra el enlace.'
      )
      const through = find('inviteDescendant.through.0')!
      expect(through.getAttribute('aria-label')).toBe('¿Por su mamá o por su papá?')
      expect([...through.querySelectorAll('button')].map((button) => text(button))).toEqual([
        ...['Por su mamá', 'Por su papá'],
      ])
      expect(through.querySelector('[aria-pressed="true"]')).toBeNull()
      // He is a man: what he is to them is not asked.
      expect(find('inviteDescendant.role')).toBeNull()
      expect(find('inviteDescendant.through.1')).toBeNull()

      await press(find('inviteDescendant.through.0.mother'))
      // Half said is not said: whether they descend from his wife too is still open.
      expect(text(find('invite.address'))).toBe(link('&generations=2'))
      expect(find('inviteDescendant.asks')).not.toBeNull()

      await press(find('inviteDescendant.partner.0'))
      expect(find('inviteDescendant.partner.0')!.getAttribute('aria-pressed')).toBe('true')
      expect(text(find('invite.address'))).toBe(link('&through=mf&partner=grandma'))
      expect(find('inviteDescendant.asks')).toBeNull()

      await press(find('inviteDescendant.partner.none'))
      expect(text(find('invite.address'))).toBe(link('&through=mf'))
      await press(find('inviteDescendant.through.0.father'))
      expect(text(find('invite.address'))).toBe(link('&through=ff'))

      // A great-grandchild: one more relative in between, who was not said yet.
      await press(find('inviteDescendant.who.3'))
      expect(find('inviteDescendant.through.1')!.getAttribute('aria-label')).toBe(
        '¿Por su abuela o por su abuelo?'
      )
      expect(text(find('invite.address'))).toBe(link('&generations=3'))
      await press(find('inviteDescendant.through.1.mother'))
      expect(text(find('invite.address'))).toBe(link('&through=fmf'))
      await press(find('invite.send'))
      expect(share.mock.calls.at(-1)![0].text).toBe(`${WORDS}\n${link('&through=fmf')}`)
    })

    it('test_what_the_tree_knows_is_not_asked_of_the_sender', async () => {
      const { find, text, press } = await visit('founder')
      await press(find('person.inviteDescendant'))

      // A man with nobody beside him in the tree: his child has nothing left to say.
      expect(text(find('invite.address'))).toBe(
        `${location.origin}/t/glim?ancestor=founder&through=f`
      )
      expect([
        find('inviteDescendant.role'),
        find('inviteDescendant.through.0'),
        find('inviteDescendant.partner.none'),
        find('inviteDescendant.asks'),
      ]).toEqual([null, null, null, null])
    })

    it('test_the_sender_says_whether_a_person_without_a_gender_is_a_mother_or_a_father', async () => {
      const tree = fictionalFamily()
      tree.persons.find(({ id }) => id === 'founder')!.gender = 'unknown'
      const { find, text, press } = await visit('founder', tree)
      const link = (query: string) => `${location.origin}/t/glim?ancestor=founder${query}`
      await press(find('person.inviteDescendant'))

      const role = find('inviteDescendant.role')!
      expect(role.getAttribute('aria-label')).toBe('Para quien recibe el enlace, esta persona es')
      expect([...role.querySelectorAll('button')].map((button) => text(button))).toEqual([
        ...['Su mamá', 'Su papá'],
      ])
      expect(text(find('invite.address'))).toBe(link(''))
      await press(find('inviteDescendant.role.mother'))
      expect(text(find('invite.address'))).toBe(link('&through=m'))

      await press(find('inviteDescendant.who.2'))
      expect(
        [...find('inviteDescendant.role')!.querySelectorAll('button')].map((button) => text(button))
      ).toEqual(['Su abuela', 'Su abuelo'])
      await press(find('inviteDescendant.through.0.father'))
      expect(text(find('invite.address'))).toBe(link('&through=fm'))
    })

    it('test_a_tree_that_serves_an_id_of_a_device_offers_no_invitation_for_a_descendant', async () => {
      const tree = fictionalFamily()
      tree.persons.push({ ...tree.persons.find(({ id }) => id === 'brother')!, id: ' device:you' })
      const { find } = await visit('grandpa', tree)

      expect(find('person.header')).not.toBeNull()
      expect(find('person.inviteDescendant')).toBeNull()
    })

    it.each(['name_only', 'hidden'] as const)(
      'test_a_descendant_of_a_living_person_is_invited_whatever_the_tree_shows_of_them: %s',
      async (policy) => {
        const { find, text, press } = await visit('root', redactLiving(fictionalFamily(), policy))
        await press(find('person.inviteDescendant'))

        // A woman with nobody beside her in the tree: to her child she is the mother, and
        // the link says what the tree knows, whatever it shows of her.
        expect(text(find('invite.address'))).toBe(
          `${location.origin}/t/glim?ancestor=root&through=m`
        )
      }
    )

    it('test_the_two_invitations_of_a_living_person_are_two_sheets_and_one_is_open', async () => {
      const { host, find, text, press } = await visit('root')
      document.body.append(host)
      await press(find('person.invite'))
      expect(text(find('invite.address'))).toBe(`${location.origin}/t/glim?you=root`)
      expect(find('inviteDescendant.who')).toBeNull()

      await press(host.querySelector<HTMLElement>('dialog[open] button'))
      await press(find('person.inviteDescendant'))
      expect(host.querySelectorAll('dialog[open]')).toHaveLength(1)
      expect(text(find('invite.address'))).toBe(`${location.origin}/t/glim?ancestor=root&through=m`)

      // The veil of the sheet dims the page: the page never dims itself under it as well.
      expect(host.querySelector('.opacity-40')).toBeNull()
      // Closed, it gives the focus back to what opened it.
      host
        .querySelector('dialog[open]')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await vi.waitFor(() => expect(host.querySelectorAll('dialog[open]')).toHaveLength(0))
      expect(document.activeElement).toBe(find('person.inviteDescendant'))
      expect(host.querySelector('.opacity-40')).toBeNull()
      host.remove()
    })

    it('test_an_invitation_for_a_descendant_is_said_in_english_too', async () => {
      const { share } = device()
      const { find, text, press } = await visit('grandpa')
      TestBed.inject(LanguageService).choose('en')
      await vi.waitFor(() =>
        expect(text(find('person.inviteDescendant'))).toBe('Invite a descendant')
      )
      await press(find('person.inviteDescendant'))
      expect(find('inviteDescendant.who')!.getAttribute('aria-label')).toBe('Whom do you invite?')
      await press(find('inviteDescendant.who.3'))
      await press(find('invite.send'))

      expect(share).toHaveBeenCalledExactlyOnceWith({
        text: `I invite you to our family tree. Open the link and you will see it from your place.\n${location.origin}/t/glim?ancestor=grandpa&generations=3`,
      })
    })
  })

  describe('with portraits', () => {
    const face = (host: HTMLElement) =>
      host.querySelector<HTMLImageElement>('[data-testid="person.portrait"] img')

    beforeEach(() => {
      installFakeDialog()
      server.portraits = [portrait('grandpa')]
    })

    it('test_the_page_shows_the_portrait_and_says_whose_it_is', async () => {
      const { host, find, go } = await visit('grandpa')
      await vi.waitFor(() => expect(face(host)).not.toBeNull())

      expect(face(host)!.getAttribute('src')).toBe(src('grandpa'))
      expect(face(host)!.alt).toBe('Retrato de Íñigo Glimworth')
      expect(find('person.portrait')!.querySelector('rt-face')).not.toBeNull()
      TestBed.inject(LanguageService).choose('en')
      await vi.waitFor(() => expect(face(host)!.alt).toBe('Portrait of Íñigo Glimworth'))
      // Somebody without one has their initials, no silhouette and no button.
      await go('dad')
      expect(spokenText(find('person.header')!.querySelector('rt-face'))).toBe('KG')
      expect(host.querySelector('rt-portrait, dialog')).toBeNull()
      expect(find('person.portrait')).toBeNull()
    })

    it('test_a_portrait_without_a_name_still_has_a_text', async () => {
      const tree = fictionalFamily()
      const grandpa = tree.persons.find(({ id }) => id === 'grandpa')!
      Object.assign(grandpa, { displayName: '', givenName: '', surname: '' })
      const { host } = await visit('grandpa', tree)
      await vi.waitFor(() => expect(face(host)?.alt).toBe('Retrato de esta persona'))
    })

    it('test_pressing_the_portrait_opens_it_larger_and_escape_gives_the_focus_back', async () => {
      const { harness, host, find, press, text } = await visit('grandpa')
      document.body.append(host)
      await vi.waitFor(() => expect(face(host)).not.toBeNull())
      const button = find('person.portrait')!
      expect(button.getAttribute('aria-haspopup')).toBe('dialog')
      // Closed, it holds no second image.
      expect(host.querySelector('dialog img')).toBeNull()
      button.focus()
      await press(button)

      const dialog = host.querySelector('dialog')!
      const large = dialog.querySelector('img')!
      expect(dialog.open).toBe(true)
      expect(text(dialog.querySelector('h2'))).toBe('Íñigo Glimworth')
      expect([large.getAttribute('src'), large.alt]).toEqual([
        src('grandpa'),
        'Retrato de Íñigo Glimworth',
      ])
      expect(large.closest('rt-portrait')!.className).toContain('--portrait-full')
      // The veil of the sheet dims the page: the page never dims itself under it as well.
      expect(host.querySelector('.opacity-40')).toBeNull()

      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await harness.fixture.whenStable()
      expect(dialog.open).toBe(false)
      expect(document.activeElement).toBe(button)
      expect(host.querySelector('.opacity-40')).toBeNull()
      host.remove()
    })

    it('test_an_image_that_fails_leaves_no_button_and_no_empty_sheet', async () => {
      const { harness, host, find, press } = await visit('grandpa')
      await vi.waitFor(() => expect(face(host)).not.toBeNull())
      await press(find('person.portrait'))
      host.querySelector('dialog img')!.dispatchEvent(new Event('error'))
      await harness.fixture.whenStable()
      expect(host.querySelector('dialog')!.open).toBe(false)

      face(host)!.dispatchEvent(new Event('error'))
      await harness.fixture.whenStable()
      expect(find('person.header')!.querySelector('img')).toBeNull()
      expect(find('person.portrait')).toBeNull()
    })

    it('test_reading_the_index_again_neither_closes_the_sheet_nor_asks_for_a_lost_image', async () => {
      const { store, harness, host, find, press } = await visit('grandpa')
      await vi.waitFor(() => expect(face(host)).not.toBeNull())
      const reread = async () => {
        // Another index with the same portrait in it.
        server.portraits = [...server.portraits, portrait(`p${server.portraits.length}`)]
        const before = server.requests.length
        await store.refresh()
        await harness.fixture.whenStable()
        await vi.waitFor(() => expect(server.requests.length).toBe(before + 2))
        const { personId } = server.portraits.at(-1)!
        const portraits = TestBed.inject(PortraitStore)
        await vi.waitFor(() => expect(portraits.of(personId), 'the new index').toBeDefined())
        await harness.fixture.whenStable()
      }
      await press(find('person.portrait'))
      await reread()
      expect(host.querySelector('dialog')!.open).toBe(true)

      face(host)!.dispatchEvent(new Event('error'))
      await harness.fixture.whenStable()
      await reread()
      expect(find('person.portrait')).toBeNull()
      expect(face(host)).toBeNull()
    })

    it('test_the_address_and_the_title_do_not_change_with_the_enlarged_portrait', async () => {
      const { host, find, press, url } = await visit('grandpa')
      await vi.waitFor(() => expect(face(host)).not.toBeNull())
      const before = [url(), document.title, JSON.stringify(history.state)]
      await press(find('person.portrait'))

      expect([url(), document.title, JSON.stringify(history.state)]).toEqual(before)
    })
  })
})
