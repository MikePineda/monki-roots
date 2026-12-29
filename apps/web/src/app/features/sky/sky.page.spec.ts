import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { redactLiving, type TreeData } from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { collapsedFamily, eightSurnames } from '../../../testing/families-of-the-sky'
import { installFakeCanvas, removeFakeCanvas } from '../../../testing/fake-canvas'
import { installFakeDialog } from '../../../testing/fake-dialog'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import {
  fictionalFamily,
  fictionalSnapshot,
  servedSnapshot,
} from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { correctedFamily, misplacedFamily } from '../../../testing/misplaced-family'
import { spokenText } from '../../../testing/spoken-text'
import { openMoreOptions } from '../../../testing/more-options'
import { notAFirstVisit, rememberViewer } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { LanguageService } from '../../core/i18n/language.service'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import type { TreeQueryKind } from '../../core/tree/tree_queries'
import { TreeStore } from '../../core/tree/tree.store'
import { WorkerTreeEngine } from '../../core/tree/worker_tree_engine'

/** The eight great-grandparents, and two of them carry the same surname. */
function twoOfTheSameSurname(): TreeData {
  const tree = eightSurnames()
  for (const id of ['p8', 'p10']) tree.persons.find((one) => one.id === id)!.surname = 'Glim'
  tree.persons.find((one) => one.id === 'p9')!.surname = ''
  return tree
}

describe('SkyPage', () => {
  let server: FakeTreeServer
  let words: string[]

  async function render(tree: TreeData = fictionalFamily(), address = '', asServed = false) {
    server.snapshot = asServed ? servedSnapshot(tree) : fictionalSnapshot(tree)
    TestBed.resetTestingModule()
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
    await harness.navigateByUrl(`/t/glim/mi-gente/cielo${address}`)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(id).at(0) ?? null
    const text = (id: string) => spokenText(find(id))
    const settle = () => harness.fixture.whenStable()
    const appears = async (id: string) => {
      await vi.waitFor(() => expect(find(id), id).not.toBeNull())
      await settle()
    }
    const press = async (element: HTMLElement) => {
      element.click()
      await settle()
    }
    /** On the pole, which is in the middle. */
    const tapYourself = async () => {
      host
        .querySelector('[data-star-stage]')!
        .dispatchEvent(new MouseEvent('click', { clientX: 195, clientY: 195, bubbles: true }))
      await appears('sky.peek')
    }
    const url = () => TestBed.inject(Router).url
    await vi.waitFor(() => {
      const shown = ['summary', 'empty', 'failed'].some((id) => find(`sky.${id}`))
      if (!shown) throw new Error('still loading')
    })
    await settle()
    return { harness, store, host, all, find, text, settle, appears, press, tapYourself, url }
  }

  beforeEach(() => {
    localStorage.clear()
    // Not a first visit: what a tree asks before its pages has a spec of its own.
    notAFirstVisit()
    installFakeDialog()
    const { strokes } = installFakeCanvas()
    words = []
    vi.spyOn(strokes, 'push').mockImplementation((...drawn) => {
      words.push(...drawn.flatMap((stroke) => stroke.text ?? []))
      return drawn.length
    })
    server = new FakeTreeServer()
    server.unlocked = true
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    removeFakeCanvas()
  })

  it('test_the_page_says_how_many_stars_there_are_and_how_far', async () => {
    const { text, find, host } = await render(eightSurnames())

    expect(text('sky.summary')).toBe(
      '14 antepasados conocidos, cada uno una sola estrella. ' +
        'El más lejano está a 3 generaciones de ti, por el camino más corto.'
    )
    expect(find('sky.several')).toBeNull()
    expect(host.querySelector('canvas[role="img"]')!.getAttribute('aria-label')).toContain(
      'La lista tiene a las mismas personas.'
    )
  })

  it('test_who_is_reached_by_several_paths_is_told_in_words', async () => {
    const { text, host, all, settle } = await render(collapsedFamily())

    expect(text('sky.several')).toMatch(/^A \d+ personas llegas por varios caminos\. Cada una/)
    openMoreOptions(host)
    await settle()
    expect(all('stars.legend').map(spokenText)).toContain('Por varios caminos')
  })

  it('test_the_constellations_carry_the_surname_of_their_head', async () => {
    await render(eightSurnames())
    await vi.waitFor(() => expect(words).toContain('Glim'))
    expect(words).toContain('Wob')
  })

  it('test_two_constellations_with_one_surname_are_told_apart', async () => {
    const { all } = await render(twoOfTheSameSurname(), '?look=table')
    const headings = all('sky.group').map((group) =>
      spokenText(group.querySelector('.type-body-strong'))
    )

    expect(headings.slice(0, 5)).toEqual([
      'Tú, tus papás y tus abuelos',
      'Glim: bisabuelo por tu abuelo paterno',
      'Sin apellido: bisabuela por tu abuelo paterno',
      'Glim: bisabuelo por tu abuela paterna',
      'Vex',
    ])
    expect(new Set(headings).size).toBe(9)
  })

  it('test_a_tap_opens_the_person_and_the_steps_go_from_star_to_star', async () => {
    const { tapYourself, text, find, press, url, host } = await render()
    await tapYourself()
    expect(text('sky.panel')).toContain('Eres tú.')
    expect((find('sky.step.child') as HTMLButtonElement).disabled).toBe(true)

    await press(find('sky.step.father')!)
    await vi.waitFor(() => expect(text('sky.panel')).toContain('Krellan Glimworth'))
    expect(text('sky.step.child')).toBe('Tú')
    await press(find('sky.step.father')!)
    await vi.waitFor(() => expect(text('sky.panel')).toContain('Es tu abuelo paterno.'))
    expect(text('sky.panel')).toContain('1920–1990 Port Glimmer')
    expect(text('sky.peek')).toContain('Íñigo Glimworth 1920–1990')
    expect(text('sky.step.child')).toBe('Hacia ti')
    for (const id of ['sky.panel.page', 'sky.peek.page']) {
      expect(find(id)!.getAttribute('href')).toBe('/t/glim/persona/grandpa')
    }
    // The star stays in the page.
    expect(url()).toBe('/t/glim/mi-gente/cielo')

    await press(find('peek.close')!)
    expect(find('sky.peek')).toBeNull()
    expect(text('sky.panel')).toContain('Nadie elegido todavía')
    expect(host.querySelector('[data-selected-at]')).toBeNull()
  })

  it('test_a_place_out_of_its_time_is_said_to_be_doubtful', async () => {
    const { tapYourself, text, find, press } = await render(misplacedFamily())
    await tapYourself()
    for (const name of ['Krellan', 'Quimbo', 'Vexador']) {
      await press(find('sky.step.father')!)
      await vi.waitFor(() => expect(text('sky.panel')).toContain(name))
      expect(text('sky.panel').includes('Brasil · lugar dudoso')).toBe(name === 'Vexador')
    }
  })

  it('test_a_corrected_place_says_who_located_it', async () => {
    const { tapYourself, text, find, press } = await render(correctedFamily('GE'), '', true)
    await tapYourself()
    for (const name of ['Krellan', 'Quimbo', 'Vexador']) {
      await press(find('sky.step.father')!)
      await vi.waitFor(() => expect(text('sky.panel')).toContain(name))
    }
    expect(text('sky.panel')).toContain(
      '500–550 leyenda Zandrobar, Quarzel, Brasil · ubicado en Georgia por quien cuida este árbol'
    )
  })

  it('test_another_viewer_is_another_sky', async () => {
    const { store, tapYourself, text, find, settle } = await render(eightSurnames())
    await tapYourself()
    expect(store.chooseViewer('p2')).toBe(true)
    await vi.waitFor(() => expect(text('sky.summary')).toContain('6 antepasados'))
    await settle()

    expect(find('sky.peek')).toBeNull()
    expect(find('sky.panel.page')).toBeNull()
  })

  it('test_the_relatives_in_the_panel_lead_to_their_stars', async () => {
    const { tapYourself, find, text, settle, url } = await render()
    const go = async (group: string, name: string) => {
      const rows = [...find(`panel.${group}`)!.querySelectorAll('button')]
      rows.find((row) => row.textContent.includes(name))!.click()
      await settle()
      await vi.waitFor(() => expect(text('sky.peek')).toContain(name))
    }
    await tapYourself()
    await go('parents', 'Krellan')
    await go('parents', 'Brisella')
    await go('coParents', 'Íñigo')
    await go('children', 'Krellan')
    // Still the sky: nobody opened a page.
    expect(url()).toBe('/t/glim/mi-gente/cielo')
  })

  it('test_the_lead_and_the_middle_say_who_the_sky_is_about', async () => {
    const lead = (host: HTMLElement) =>
      spokenText(host.querySelector('[data-testid="pageHead.lead"]'))
    const watching = await render()
    await vi.waitFor(() =>
      expect(lead(watching.host)).toContain('Zelpha Glimworth está en el centro')
    )
    await vi.waitFor(() => expect(words).toContain('Zelpha'))
    expect(words).not.toContain('Tú')

    rememberViewer('root')
    const yours = await render()
    expect(lead(yours.host)).toContain('Tú estás en el centro')
    await vi.waitFor(() => expect(words).toContain('Tú'))
  })

  it('test_the_sky_says_that_it_has_no_names_and_leads_to_them', async () => {
    const { host, find, press, url } = await render()
    expect(host.textContent).toContain('Las estrellas no llevan nombre.')
    expect(host.textContent).toContain('Leyenda, antes de 1500')
    await press(find('sky.toNames')!)
    expect(url()).toBe('/t/glim/mi-gente/cielo?look=table')
    expect(find('sky.table')).not.toBeNull()
  })

  it('test_whoever_is_pressed_beside_the_list_is_what_one_looks_at_next', async () => {
    const { tapYourself, text, url } = await render(undefined, '?look=table')
    await tapYourself()
    await vi.waitFor(() => expect(text('sky.panel')).toContain('Eres tú.'))
    expect(url()).toBe('/t/glim/mi-gente/cielo')
  })

  it('test_the_table_opens_one_constellation_at_a_time', async () => {
    const { all, find, text, press, url, appears } = await render(eightSurnames(), '?look=table')
    expect(all('sky.group').map(spokenText).slice(0, 2)).toEqual([
      'Tú, tus papás y tus abuelos 7 personas',
      'Glim 1 persona · hasta la generación 3 · sin fechas',
    ])

    await press(all('sky.group')[0])
    await appears('sky.row')
    expect(all('sky.row')).toHaveLength(7)
    await press(all('sky.group')[1])
    await vi.waitFor(() => expect(all('sky.row')).toHaveLength(1))
    expect(text('sky.row')).toContain('Gen. 3 · tu bisabuelo')
    expect(find('sky.row')!.querySelector('rt-face')).not.toBeNull()
    expect(url()).toBe('/t/glim/mi-gente/cielo?look=table&open=1')

    await press(all('sky.group')[1])
    expect(all('sky.row')).toEqual([])
    expect(url()).toBe('/t/glim/mi-gente/cielo?look=table')
  })

  it('test_thousands_of_persons_are_read_in_pages_from_any_generation', async () => {
    const tree = syntheticTree({ seed: 4, personCount: 3000, depth: 20, spineLength: 60 })
    const { all, find, press, url, host, text, appears } = await render(tree, '?look=table')
    const counts = all('sky.group').map((group) =>
      Number(/([\d,]+) persona/.exec(spokenText(group))![1].replace(',', ''))
    )
    const largest = counts.indexOf(Math.max(...counts))
    await press(all('sky.group')[largest])
    await vi.waitFor(() => expect(all('sky.row')).toHaveLength(25))
    await press(find('sky.more')!)
    await vi.waitFor(() => expect(all('sky.row')).toHaveLength(50))
    expect(url()).toContain('pages=2')

    const slider = host.querySelector<HTMLInputElement>('input[type="range"]')!
    slider.value = '9'
    slider.dispatchEvent(new Event('input'))
    await vi.waitFor(() => expect(url()).toContain(`open=${largest}&from=9`))
    expect(url()).not.toContain('pages')
    await vi.waitFor(() => expect(text('sky.row')).toMatch(/Gen\. 9 /))
    await appears('sky.count')
    expect(host.textContent).toContain('Desde la generación 9')
  })

  it('test_the_living_have_no_years_in_either_view', async () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'dad')!.living = true
    for (const policy of ['full', 'hidden'] as const) {
      const page = await render(redactLiving(tree, policy), '?look=table&open=0')
      await page.appears('sky.row')
      const row = page.all('sky.row').find((one) => one.getAttribute('href')!.endsWith('/dad'))
      expect(spokenText(row!)).not.toMatch(/\b(1[5-9]|20)\d\d\b/)
    }
  })

  it.each([
    ['full', false],
    ['name_only', true],
    ['hidden', true],
  ] as const)(
    'test_only_a_tree_that_withholds_the_living_says_that_it_does: %s',
    async (policy, isSaid) => {
      const { tapYourself, text } = await render(redactLiving(fictionalFamily(), policy))
      await tapYourself()

      expect(text('sky.peek')!.includes('vivas no se muestran')).toBe(isSaid)
    }
  )

  it('test_a_viewer_without_known_parents_has_an_honest_page', async () => {
    const { text, find } = await render(smallTree({ root: {} }))

    expect(text('sky.empty')).toContain('Todavía no conocemos a tus papás')
    expect(find('sky.stars')).toBeNull()
    expect(find('moreOptions.open')).toBeNull()
  })

  it('test_a_failed_sky_can_be_tried_again', async () => {
    const ask = WorkerTreeEngine.prototype.ask as (query: object) => Promise<never>
    const failing = vi.spyOn(WorkerTreeEngine.prototype, 'ask').mockImplementation(function (
      this: WorkerTreeEngine,
      query: { kind: TreeQueryKind }
    ) {
      return query.kind === 'sky' ? Promise.reject(new Error('broken')) : ask.call(this, query)
    })
    const { find, host, press, appears } = await render()
    expect(find('sky.failed')).not.toBeNull()

    failing.mockRestore()
    await press(host.querySelector('button')!)
    await appears('sky.stars')
  })

  it('test_the_page_speaks_english', async () => {
    const { text, settle } = await render(eightSurnames())
    TestBed.inject(LanguageService).choose('en')
    await vi.waitFor(() => expect(text('sky.summary')).toContain('14 known ancestors'))
    await settle()
    expect(text('sky.summary')).toContain('3 generations away')
  })

  it('test_the_whole_screen_keeps_the_star_and_how_near_the_sky_is', async () => {
    const { find, press, tapYourself } = await render()
    await press(find('stars.zoomIn')!)
    const scale = find('sky.stars')!.dataset['scale']
    await press(find('stage.enter')!)
    expect(find('sky.stars')!.dataset['scale']).toBe(scale)
    await tapYourself()
    expect(find('sky.peek')!.closest('rt-stage-frame')!.hasAttribute('data-whole')).toBe(true)

    await press(find('stage.leave')!)
    expect(find('sky.stars')!.dataset['scale']).toBe(scale)
    expect(find('sky.peek')).not.toBeNull()
  })
})
