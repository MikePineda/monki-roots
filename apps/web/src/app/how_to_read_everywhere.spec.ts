import { TestBed } from '@angular/core/testing'
import { provideRouter, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { asDesktop } from '../testing/desktop-window'
import { installFakeCanvas, removeFakeCanvas } from '../testing/fake-canvas'
import { installFakeDialog } from '../testing/fake-dialog'
import { FakeTreeServer } from '../testing/fake-tree-server'
import { FakeTreeWorker } from '../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../testing/fictional-family'
import { i18nTesting } from '../testing/i18n-testing'
import { MemorySnapshotCache } from '../testing/memory-snapshot-cache'
import { settledTree } from '../testing/settled-tree'
import { notAFirstVisit } from '../testing/who-is-asked'
import { appRoutes } from './app.routes'
import { SNAPSHOT_CACHE } from './core/tree/snapshot_cache'
import { WorldMapClient } from './core/world/world_map.client'

/** Every page of the five destinations whose marks have to be explained. */
const WITH_MARKS = [
  ...['/mi-gente/abanico', '/mi-gente/arbol', '/mi-gente/cielo'],
  ...['/lugares/mapa', '/lugares/viaje'],
  ...['/tiempo/la-linea', '/tiempo/donde-se-corta', '/tiempo/quien-vivia'],
  ...['/apellidos', '/apellidos/hasta-donde-llegan', '/apellidos/mas-comunes'],
  '/apellidos/por-generacion',
]
/** Rows with words of their own: there is no mark to explain. */
const IN_WORDS = ['', '/mi-gente/lista', '/lugares/paises']

describe('"Cómo leer esta página"', () => {
  let asPhone: () => void = () => undefined

  beforeEach(() => {
    localStorage.clear()
    notAFirstVisit()
    installFakeDialog()
    installFakeCanvas()
    vi.stubGlobal('Worker', FakeTreeWorker)
  })

  afterEach(() => {
    asPhone()
    asPhone = () => undefined
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
    removeFakeCanvas()
  })

  async function visit(address: string) {
    const server = new FakeTreeServer()
    server.unlocked = true
    server.snapshot = fictionalSnapshot(fictionalFamily())
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(appRoutes(false), withComponentInputBinding()),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
        {
          provide: WorldMapClient,
          useValue: {
            load: async () => ({
              ...{ width: 8, height: 4, outline: 'M0 0h8v4h-8Z', graticule: 'M0 0', land: 'M0 0' },
              countries: [],
            }),
          },
        },
      ],
    })
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(`/t/glim${address}`)
    await vi.waitFor(() => expect(host.querySelector('main h1')).not.toBeNull())
    await settledTree(harness.fixture)
    const all = [...host.querySelectorAll<HTMLElement>('[data-testid="howToRead"]')]
    return { all, sentences: [...(all[0]?.querySelectorAll('li') ?? [])] }
  }

  const isOpen = (one: HTMLElement) => one.querySelector('button')?.getAttribute('aria-expanded')

  it.each(WITH_MARKS)(
    'test_a_page_with_marks_explains_them_once_in_three_sentences_open_the_first_time: %s',
    async (address) => {
      const first = await visit(address)
      expect(first.all).toHaveLength(1)
      expect(first.sentences).toHaveLength(3)
      for (const { textContent } of first.sentences) {
        expect(textContent!.trim()).toMatch(/^[^{]{12,}[.?”]$/)
      }
      expect(isOpen(first.all[0])).toBe('true')

      expect(isOpen((await visit(address)).all[0])).toBe('false')
    }
  )

  it.each(WITH_MARKS)(
    'test_on_a_desktop_it_is_always_open_in_the_side_column: %s',
    async (address) => {
      asPhone = asDesktop()
      const { all, sentences } = await visit(address)

      expect(all).toHaveLength(1)
      expect(sentences).toHaveLength(3)
      expect(all[0].querySelector('button')).toBeNull()
      expect(all[0].closest('[data-part="side"]')).not.toBeNull()
    }
  )

  it.each(IN_WORDS)('test_a_page_of_words_has_nothing_to_explain: "%s"', async (address) => {
    expect((await visit(address)).all).toEqual([])
  })
})
