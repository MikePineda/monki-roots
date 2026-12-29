import { TestBed } from '@angular/core/testing'
import { provideRouter, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { installFakeDialog } from '../testing/fake-dialog'
import { FakeTreeServer } from '../testing/fake-tree-server'
import { FakeTreeWorker } from '../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../testing/fictional-family'
import { i18nTesting } from '../testing/i18n-testing'
import { MemorySnapshotCache } from '../testing/memory-snapshot-cache'
import { spokenText } from '../testing/spoken-text'
import { notAFirstVisit } from '../testing/who-is-asked'
import { appRoutes } from './app.routes'
import { SNAPSHOT_CACHE } from './core/tree/snapshot_cache'

/** A page, what has to be on it, and the text typed in its search. */
const PAGES: [name: string, address: string, part: string, typed?: string][] = [
  ['cover', '', 'cover.fact'],
  ['thread', '/tiempo/la-linea', 'thread.person'],
  ['facts', '/datos', 'facts.card'],
  ['person', '/persona/founder', 'person.header'],
  ['fan', '/mi-gente/abanico?look=table', 'fan.table'],
  ['line ends', '/tiempo/donde-se-corta', 'lineEnds.halfOpen'],
  ['surnames', '/apellidos', 'surnames.inOrder'],
  ['star chart', '/mi-gente/cielo?look=table&open=1', 'sky.row'],
  ['journey', '/lugares/viaje?step=1&country=XA', 'journey.person'],
  ['family tree', '/mi-gente/arbol?look=table', 'familyTree.table'],
  ['search', '/buscar', 'people.person', 'zed'],
  ['who', '/quien-soy', 'who.person', 'zed'],
]

/** Names somebody could type into a family tree: data, whatever they look like. */
describe('names that look like placeholders', () => {
  beforeEach(() => {
    localStorage.clear()
    // Not a first visit: what a tree asks before its pages has a spec of its own.
    notAFirstVisit()
    installFakeDialog()
    vi.stubGlobal('Worker', FakeTreeWorker)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  async function visit(givenName: string, address: string, surname?: string) {
    const family = fictionalFamily()
    for (const person of family.persons) {
      person.givenName = givenName
      person.surname = surname ?? person.surname
      person.displayName = `${givenName} ${person.surname}`
    }
    const server = new FakeTreeServer()
    server.unlocked = true
    // "Who am I?" is a page of whoever keeps the tree.
    server.keeper = true
    server.snapshot = fictionalSnapshot(family)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(appRoutes(false), withComponentInputBinding()),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
      ],
    })
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(`/t/glim${address}`)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const appears = (id: string) => vi.waitFor(() => expect(all(id), id).not.toEqual([]))
    const type = async (text: string) => {
      await appears('search.field')
      const field = host.querySelector('input')!
      field.value = text
      field.dispatchEvent(new Event('input'))
    }
    return { host, all, appears, type, harness }
  }

  const NAMES = ['Zed {{ more.close }}', 'Zed{{ foo }}y', 'Zed{{name}}', '{{count}}Zed{{', 'Zed$&']

  describe.each(NAMES)('%s', (name) => {
    it.each(PAGES)(
      'test_a_person_named_like_a_placeholder_never_hangs_a_page: %s',
      async (_, address, part, typed) => {
        const { all, appears, type } = await visit(name, address)
        if (typed !== undefined) await type(typed)
        await appears(part)

        expect(all(part).map(spokenText).join(' ')).toContain(name)
      }
    )
  })

  it.each(['{{text}}', '{{ more.close }}', 'x{{ foo }}y'])(
    'test_a_search_like_a_placeholder_finds_nothing_and_says_what_was_typed: %s',
    async (typed) => {
      const { all, appears, type } = await visit('Zorvan', '/buscar')
      await type(typed)
      await appears('search.none')

      expect(spokenText(all('search.none')[0])).toContain(typed)
    }
  )

  it.each(['{{surname}}', '{{name}} {{father}}x', '<img src=x>'])(
    'test_a_surname_like_a_placeholder_is_shown_as_it_is: %s',
    async (surname) => {
      const { host, all, appears, harness } = await visit('Zorvan', '/apellidos', surname)
      await appears('surnames.line')
      expect(spokenText(all('surnames.line')[0])).toContain(surname)

      await harness.navigateByUrl('/t/glim/apellidos/hasta-donde-llegan')
      await appears('surnames.chain')
      all('surnames.chain')[0].click()
      await appears('surnames.chainPerson')
      expect(spokenText(all('surnames.longest')[0])).toContain(surname)
      expect(spokenText(all('surnames.threadStop')[0])).toContain(`Zorvan ${surname}`)
      expect(spokenText(all('surnames.chainPerson')[0])).toContain(`Zorvan ${surname}`)
      expect(host.querySelector('img')).toBeNull()

      await harness.navigateByUrl('/t/glim/apellidos/mas-comunes')
      await appears('surnames.ranked')
      all('surnames.ranked')[0].click()
      await appears('surnames.carrier')
      expect(spokenText(all('surnames.ranked')[0])).toContain(surname)
      expect(spokenText(all('surnames.panel')[0])).toContain(`Quiénes llevan ${surname}`)
      expect(host.querySelector('img')).toBeNull()
    }
  )
})
