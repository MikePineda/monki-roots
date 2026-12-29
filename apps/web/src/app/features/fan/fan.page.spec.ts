import { Location } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { redactLiving, type TreeData } from '@monkiroots/shared'
import { CpuBudget, smallTree, type SmallTreePerson } from '@monkiroots/shared/testing'
import { installFakeDialog } from '../../../testing/fake-dialog'
import { below } from '../../../testing/descendants-of'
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
import { notAFirstVisit, rememberViewer } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { LanguageService } from '../../core/i18n/language.service'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'
import { FAN_COLOURS } from '../../domain/fan/fan_address'
import { rememberedDescendant } from '../../domain/tree/remembered_viewer'
import { FanSelection } from './fan_selection'

/** Everybody known for `generations`, named by their position: `p9` is the mother of `p4`. */
function fullFamily(generations: number) {
  const persons: Record<string, SmallTreePerson> = {}
  for (let at = 1; at < 2 ** (generations + 1); at++) {
    const generation = 31 - Math.clz32(at)
    const parents = generation < generations && { father: `p${2 * at}`, mother: `p${2 * at + 1}` }
    const born = 1990 - generation * 28
    persons[`p${at}`] = {
      ...parents,
      gender: at % 2 === 0 ? 'male' : 'female',
      ...{ born, died: born + (at % 90), givenName: `Zorvan${at}`, surname: 'Tarnablix' },
    }
  }
  return smallTree(persons, { rootId: 'p1' } as object)
}

/** The fictional family with places in two countries, one of them a guess. */
function familyOfTwoCountries(): TreeData {
  const tree = fictionalFamily()
  const birth = (id: string, placeId: string) => {
    const person = tree.persons.find((one) => one.id === id)!
    person.birth = { ...person.birth!, placeId }
  }
  tree.places.push(
    { ...tree.places[0], id: 'P2', name: 'Vexland', countryCode: 'MX' },
    { ...tree.places[0], id: 'P3', name: 'near Vexland', countryCode: 'MX', approximate: true }
  )
  birth('mum', 'P2')
  birth('grandma', 'P2')
  birth('mumsDad', 'P3')
  return tree
}

const portrait = (personId: string) => ({
  ...{ personId, version: 'aaaa' },
  ...{ width: 400, height: 500 },
})
const src = (personId: string) => `/api/v1/trees/glim/portraits/${personId}?v=aaaa`

describe('FanPage', () => {
  let server: FakeTreeServer
  let cache: MemorySnapshotCache

  async function render(tree: TreeData = fictionalFamily(), address = '', asServed = false) {
    server.snapshot = asServed ? servedSnapshot(tree) : fictionalSnapshot(tree)
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(
          // The real route, which keeps the page while the centre changes.
          appRoutes(false).map((route) =>
            route.path === 't/:slug' ? { ...route, loadComponent: undefined } : route
          ),
          withComponentInputBinding()
        ),
        { provide: SNAPSHOT_CACHE, useValue: cache },
      ],
    })
    const store = TestBed.inject(TreeStore)
    await store.open('glim')
    await store.useLegendCutoff('glim', 1400)
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    await harness.navigateByUrl(`/t/glim/mi-gente/abanico${address}`)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(id).at(0) ?? null
    const text = (id: string) => spokenText(find(id))
    const settle = () => harness.fixture.whenStable()
    const appears = async (id: string) => {
      await vi.waitFor(() => expect(find(id), id).not.toBeNull())
      await settle()
    }
    const sectors = () => [...host.querySelectorAll<SVGElement>('path[data-position]')]
    const positions = () => sectors().map((sector) => Number(sector.dataset['position']))
    const tone = (position: number) =>
      host.querySelector<SVGElement>(`path[data-position="${position}"]`)?.dataset['tone']
    const printed = () =>
      [...host.querySelectorAll('svg text')].map((one) => one.textContent!.trim())
    const tap = async (position: number) => {
      host
        .querySelector(`[data-position="${position}"]`)!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await settle()
    }
    const press = async (id: string) => {
      find(id)!.click()
      await settle()
    }
    const key = async (name: string) => {
      host
        .querySelector('[role="application"]')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
      await settle()
    }
    const url = () => TestBed.inject(Router).url
    await vi.waitFor(() => {
      const shown = ['chart', 'table', 'empty', 'unknown', 'failed'].some((id) => find(`fan.${id}`))
      if (!shown) throw new Error('still loading')
    })
    await settle()
    return {
      ...{ harness, store, host, all, find, text, settle, appears, sectors, positions },
      ...{ tone, printed, tap, press, key, url },
    }
  }

  beforeEach(() => {
    localStorage.clear()
    // Not a first visit: what a tree asks before its pages has a spec of its own.
    notAFirstVisit()
    installFakeDialog()
    server = new FakeTreeServer()
    server.unlocked = true
    cache = new MemorySnapshotCache()
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  describe('seen by somebody the tree does not have', () => {
    const asGrandchild = () => rememberViewer(rememberedDescendant(below('grandpa', 2)))

    it('test_a_relative_in_between_has_a_place_and_nothing_to_open_or_to_start_a_fan_from', async () => {
      asGrandchild()
      // "My mother's father": she is in the mother's place.
      const { find, text, appears } = await render(fictionalFamily(), '?place=3')
      await appears('fan.panel')

      expect(text('fan.panel')).toContain('Un familiar que no está en el árbol')
      expect([find('fan.recentre'), find('fan.person')]).toEqual([null, null])
    })

    it('test_no_fan_is_ever_addressed_from_somebody_of_the_device', async () => {
      asGrandchild()
      const { harness, appears, settle, url } = await render(fictionalFamily(), '?place=3')
      await appears('fan.panel')
      const selection = harness.fixture.debugElement.query(By.directive(FanSelection))

      // Asked for by whatever may ask one day: the address still names nobody of the device.
      ;(selection.componentInstance as FanSelection).recentre.emit()
      await settle()
      await vi.waitFor(() => expect(url()).toBe('/t/glim/mi-gente/abanico'))
      expect(url()).not.toMatch(/device|%20|between/)
    })

    it('test_a_fan_is_still_started_from_a_person_of_the_tree', async () => {
      asGrandchild()
      const { appears, press, url } = await render(fictionalFamily(), '?place=6')
      await appears('fan.recentre')

      await press('fan.recentre')
      await vi.waitFor(() => expect(url()).toBe('/t/glim/mi-gente/abanico/grandpa'))
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_the_fan_draws_seven_generations_around_the_centre', async () => {
    // One generation more than the fan shows.
    const { positions, printed, host, text } = await render(fullFamily(8))

    expect(positions()).toEqual(Array.from({ length: 254 }, (_, at) => at + 2))
    expect(host.querySelectorAll('[data-unknown]')).toHaveLength(0)
    expect(printed()).toEqual([
      ...['Zorvan2', 'Zorvan3', 'Zorvan4', 'Zorvan5', 'Zorvan6', 'Zorvan7', 'Tú'],
    ])
    expect(text('fan.known')).toContain('Conocemos a 254 de los 254 antepasados')
    expect(host.querySelector('svg[role="img"]')!.getAttribute('aria-label')).toContain(
      'La vista de tabla tiene los mismos datos.'
    )
  })

  it('test_unknown_ancestors_are_dashed_outlines', async () => {
    const { positions, host, all } = await render()
    const gaps = [...host.querySelectorAll('[data-unknown]')]

    // Two parents, three grandparents, `founder` twice, `undated` twice and `myth` twice.
    expect(positions()).toEqual([2, 3, 4, 5, 6, 8, 12, 16, 24, 32, 48])
    expect(gaps).toHaveLength(254 - 11)
    for (const gap of gaps) {
      expect(gap.getAttribute('class')).toContain('stroke-dasharray')
      expect(gap.getAttribute('class')).toContain('fill-none')
    }
    expect(spokenText(all('fan.legend.entry').at(-1))).toBe('Sin datos 243')
  })

  it('test_each_colour_mode_has_a_text_legend', async () => {
    const legends: Record<string, string[]> = {}
    for (const colour of FAN_COLOURS) {
      const { all, find } = await render(familyOfTwoCountries(), `?colour=${colour}`)
      legends[colour] = [...find('fan.legend')!.querySelectorAll('li')].map(spokenText)
      expect(all('fan.legend.entry').length, colour).toBeGreaterThan(0)
      const total = [...find('fan.legend')!.querySelectorAll('li')]
        .map((item) => Number(spokenText(item).split(' ').at(-1)))
        .reduce((sum, count) => sum + count, 0)
      // The approximate ones are counted in their country as well.
      expect(total, colour).toBe(colour === 'country' ? 255 : 254)
    }

    expect(legends).toEqual({
      grandparent: ['Íñigo 4', 'Brisella 1', 'Yortu 4', 'Papás 2', 'Sin datos 243'],
      country: [
        'MX México 3',
        'XA Pseudoacentos 2',
        '≈ Aproximado 1',
        'Sin país 6',
        'Sin datos 243',
      ],
      century: ['Siglos XX y XXI 5', 'Siglo XIX 4', 'Siglo XV y antes 2', 'Sin datos 243'],
      longevity: ['60 a 79 1', 'Sin edad 10', 'Sin datos 243'],
      completeness: ['Menos de la mitad 8', 'Ninguno 3', 'Sin datos 243'],
    })
  })

  it('test_country_mode_highlights_one_country_at_a_time', async () => {
    const { tone, all, settle, url, printed } = await render(
      familyOfTwoCountries(),
      '?colour=country'
    )
    const pressed = () => all('fan.legend.choice').map((one) => one.getAttribute('aria-pressed'))
    expect(pressed()).toEqual(['true', 'false'])
    expect([2, 3, 4, 5, 6, 8].map(tone)).toEqual([
      ...['quiet', 'marked', 'quiet', 'marked', 'marked-about', 'blank'],
    ])

    all('fan.legend.choice')[1].click()
    await settle()

    expect(pressed()).toEqual(['false', 'true'])
    expect([2, 3, 4, 5, 6].map(tone)).toEqual(['marked', 'quiet', 'marked', 'quiet', 'quiet'])
    expect(url()).toBe('/t/glim/mi-gente/abanico?colour=country&country=2')
    expect(printed()).not.toContain('MX')
  })

  it('test_an_approximate_country_says_so', async () => {
    const { text, tap } = await render(familyOfTwoCountries(), '?colour=country')
    await tap(6)

    expect(text('fan.panel')).toContain('País: México (aproximado)')
  })

  it('test_a_place_out_of_its_time_has_no_country_and_says_it_is_doubtful', async () => {
    const { text, tap, tone } = await render(misplacedFamily(), '?colour=country')
    expect(tone(8)).toBe('blank')
    await tap(8)

    expect(text('fan.panel')).toContain('500–550 · Zandrobar, Quarzel, Brasil · lugar dudoso')
    expect(text('fan.panel')).toContain('País: Sin país')
    await tap(4)
    expect(text('fan.panel')).toContain('País: Brasil')
    expect(text('fan.panel')).not.toContain('dudoso')
  })

  it('test_a_corrected_place_says_who_located_it', async () => {
    const { text, tap } = await render(correctedFamily('GE'), '?colour=country', true)
    await tap(8)

    expect(text('fan.panel')).toContain(
      '500–550 · Zandrobar, Quarzel, Brasil · ubicado en Georgia por quien cuida este árbol'
    )
    expect(text('fan.panel')).toContain('País: Georgia')
  })

  it('test_an_estimated_or_ancient_century_is_told_as_it_is', async () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'myth')!.birth!.year = -50
    const { tap, text } = await render(tree, '?colour=century')

    await tap(32)
    expect(text('fan.panel')).toContain('Siglo: Siglo I a.\u00a0C.'.replace('\u00a0', ' '))
    await tap(16)
    expect(text('fan.panel')).toContain('Alrededor del siglo')
  })

  it('test_tapping_a_sector_selects_that_ancestor', async () => {
    const { tap, text, find, host, url } = await render()
    expect(find('fan.panel')).toBeNull()

    await tap(4)

    expect(text('fan.panel')).toContain('Íñigo Glimworth')
    expect(text('fan.panel')).toContain('1920–1990 · Port Glimmer')
    expect(text('fan.panel')).toContain('Es tu abuelo paterno.')
    expect(find('fan.person')!.getAttribute('href')).toBe('/t/glim/persona/grandpa')
    expect(host.querySelectorAll('[data-selected]')).toHaveLength(1)
    expect(url()).toBe('/t/glim/mi-gente/abanico?place=4')
  })

  it('test_a_person_in_several_sectors_is_marked_in_all_of_them', async () => {
    const { tap, host, text } = await render()
    await tap(12)

    expect(host.querySelectorAll('[data-selected]')).toHaveLength(2)
    expect(text('fan.panel')).toContain('Quimbo Vexlantis')
    expect(text('fan.panel')).toContain('Aparece varias veces en este abanico.')
  })

  it('test_the_step_buttons_walk_child_father_and_mother', async () => {
    const { tap, press, text, find } = await render()
    const isDisabled = (step: string) => (find(`fan.step.${step}`) as HTMLButtonElement).disabled
    await tap(2)
    expect(text('fan.step.child')).toBe('Tú')

    await press('fan.step.mother')
    expect(text('fan.panel')).toContain('Brisella Skrindle')
    expect([isDisabled('father'), isDisabled('mother'), isDisabled('child')]).toEqual([
      ...[true, true, false],
    ])
    expect(text('fan.step.child')).toBe('Hijo')
    await press('fan.step.child')
    expect(text('fan.panel')).toContain('Krellan Glimworth')
    await press('fan.step.father')
    expect(text('fan.panel')).toContain('Íñigo Glimworth')
    await press('fan.step.child')
    await press('fan.step.child')
    expect(text('fan.panel')).toContain('Eres tú.')
    expect(isDisabled('child')).toBe(true)
    expect(find('fan.recentre')).toBeNull()
  })

  it('test_the_fan_can_be_recentred_on_any_ancestor_and_back', async () => {
    const { tap, press, text, find, positions, url, appears, printed } = await render()
    await tap(8)
    await press('fan.recentre')
    await appears('fan.centre')

    expect(url()).toBe('/t/glim/mi-gente/abanico/founder')
    expect(text('fan.centre')).toContain('Quimbo Vexlantis')
    expect(positions()).toEqual([2, 4])
    expect(printed()).toContain('Q.\u00a0V.')
    expect(find('fan.panel')).toBeNull()
    // Still what they are to the viewer.
    await tap(2)
    expect(text('fan.panel')).toContain('Es tu tatarabuelo.')

    find('fan.centre')!.querySelector('button')!.click()
    await vi.waitFor(() => expect(find('fan.centre')).toBeNull())
    expect(url()).toBe('/t/glim/mi-gente/abanico')
    expect(positions()).toHaveLength(11)
  })

  it('test_the_table_lists_the_same_people_as_the_chart', async () => {
    const { positions, press, all, url, text } = await render(familyOfTwoCountries())
    const drawn = positions()

    await press('fan.view.table')

    expect(url()).toBe('/t/glim/mi-gente/abanico?look=table')
    expect(all('fan.row').map((row) => Number(row.dataset['position']))).toEqual([1, ...drawn])
    const [, dad, , grandpa] = all('fan.row').map(spokenText)
    expect(dad).toBe('Krellan Glimworth tu padre n. 1950 Lado paterno')
    expect(grandpa).toBe('Íñigo Glimworth tu abuelo 1920–1990 Íñigo')
    expect(text('fan.table')).toContain('Generación 2: abuelos 3 de 4')
    for (const [colour, value] of [
      ['country', 'México'],
      ['century', 'Siglo XX'],
      ['longevity', 'Sin edad'],
      ['completeness', '3 de 14'],
    ]) {
      const page = await render(familyOfTwoCountries(), `?look=table&colour=${colour}`)
      expect(spokenText(page.all('fan.row')[2]), colour).toContain(value)
    }
  })

  it('test_arrow_keys_move_the_selection', async () => {
    const { key, text, url } = await render()

    await key('ArrowUp')
    expect(text('fan.panel')).toContain('Zelpha Glimworth')
    await key('ArrowUp')
    expect(text('fan.panel')).toContain('Krellan')
    await key('ArrowRight')
    expect(text('fan.panel')).toContain('Quorina')
    await key('ArrowUp')
    expect(text('fan.panel')).toContain('Yortu')
    await key('ArrowLeft')
    expect(text('fan.panel')).toContain('Brisella')
    // Nobody is known above.
    await key('ArrowUp')
    expect(text('fan.panel')).toContain('Brisella')
    await key('ArrowDown')
    expect(text('fan.panel')).toContain('Krellan')
    expect(url()).toBe('/t/glim/mi-gente/abanico?place=2')

    await key('Enter')
    await vi.waitFor(() => expect(url()).toBe('/t/glim/persona/dad'))
  })

  it('test_a_living_person_shows_only_the_name', async () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'dad')!.living = true
    const { tap, text, all, press } = await render(
      redactLiving(tree, 'name_only'),
      '?colour=century'
    )

    await tap(2)
    expect(text('fan.panel')).toMatch(
      /^Krellan Glimworth Es tu padre\. Los datos de las personas vivas no se muestran\. /
    )
    expect(text('fan.panel')).not.toMatch(/\d/)
    await tap(1)
    expect(text('fan.panel')).not.toMatch(/\d/)
    await press('fan.view.table')
    expect(spokenText(all('fan.row')[0])).toBe('Zelpha Glimworth tú vive Sin siglo')
    expect(spokenText(all('fan.row')[1])).toBe('Krellan Glimworth tu padre vive Sin siglo')
  })

  it('test_a_hidden_name_has_a_placeholder', async () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'dad')!.living = true
    const { tap, text, printed } = await render(redactLiving(tree, 'hidden'))

    expect(printed()).toContain('Vive')
    await tap(2)
    expect(text('fan.panel')).toContain('Familiar vivo')
  })

  it('test_a_centre_without_parents_gets_an_honest_empty_state', async () => {
    const { text, find, store, appears } = await render(undefined, '/grandma')

    expect(text('fan.empty')).toContain('No conocemos a sus papás')
    expect(find('fan.chart')).toBeNull()
    expect(text('fan.centre')).toContain('Brisella Skrindle Volver a ti')

    store.chooseViewer('grandma')
    await vi.waitFor(() => expect(find('fan.centre')).toBeNull())
    await appears('fan.empty')
    expect(text('fan.empty')).toContain('Todavía no conocemos a tus papás')
  })

  it('test_a_centre_that_is_not_in_the_tree_says_so', async () => {
    const { text, find } = await render(undefined, '/nobody')

    expect(text('fan.unknown')).toContain('Esta persona no está en el árbol')
    expect(find('fan.unknown')!.querySelector('a')!.getAttribute('href')).toBe(
      '/t/glim/mi-gente/abanico'
    )
  })

  it('test_the_colour_sheet_changes_the_colour', async () => {
    const { press, text, url, tone, host } = await render()
    expect(tone(8)).toBe('branch-1')

    await press('fan.colourBy')
    expect(host.querySelector('dialog')!.open).toBe(true)
    await press('fan.colour.completeness')

    expect(host.querySelector('dialog')!.open).toBe(false)
    expect(text('fan.colourBy')).toContain('Qué tanto sabemos')
    expect(tone(8)).toBe('ramp-2')
    expect(url()).toBe('/t/glim/mi-gente/abanico?colour=completeness')
  })

  it('test_the_fan_speaks_the_chosen_language', async () => {
    const { settle, text, printed, tap } = await render(undefined, '?colour=century')
    await tap(4)
    expect(text('fan.panel')).toContain('Siglo: Siglo XX')
    TestBed.inject(LanguageService).choose('en')
    await settle()

    expect(printed()).toContain('You')
    expect(text('fan.panel')).toContain('Century: 20th century')
    expect(text('fan.legend')).toContain('Unknown 243')
  })

  it('test_a_fan_of_254_sectors_renders_within_its_budget', async () => {
    const { host, press, tap, sectors, tone } = await render(fullFamily(8), '?look=table')

    // Time of the processor in jsdom, which lays nothing out: a guard against slow code only.
    const budget = new CpuBudget(1500)
    await budget.measureAsync('draw 254 sectors', async () => {
      await press('fan.view.chart')
      expect(sectors()).toHaveLength(254)
    })
    await budget.measureAsync('select one', () => tap(200))
    await budget.measureAsync('colour by century', async () => {
      await press('fan.colourBy')
      await press('fan.colour.century')
      expect(tone(200)).toMatch(/^ramp-/)
    })
    console.info(budget.report())

    budget.assertKept()
    expect(host.querySelectorAll('rt-fan *').length / 254).toBeLessThan(2)
  })

  it('test_the_panel_shows_the_portrait_of_the_selected_person_only', async () => {
    server.portraits = [portrait('grandpa')]
    const { find, tap } = await render()
    await tap(4)
    await vi.waitFor(() => expect(find('fan.panel')!.querySelector('img')).not.toBeNull())

    const image = find('fan.panel')!.querySelector('img')!
    expect([image.getAttribute('src'), image.getAttribute('alt')]).toEqual([src('grandpa'), ''])
    expect(image.closest('rt-portrait')!.className).toContain('--portrait-medium')
    await tap(2)
    expect(find('fan.panel')!.querySelector('rt-portrait')).toBeNull()
  })

  it('test_the_whole_screen_keeps_the_colours_the_choice_and_a_new_centre', async () => {
    const { find, press, tap, tone, url, appears, text } = await render(
      fictionalFamily(),
      '?colour=century'
    )
    const before = tone(4)
    await press('stage.enter')
    expect([tone(4), url()]).toEqual([before, '/t/glim/mi-gente/abanico?colour=century'])
    await tap(4)
    await appears('fan.panel')
    // The panel comes along; the table and the colours stay in the page.
    expect(find('fan.panel')!.closest('rt-stage-frame')).not.toBeNull()
    expect(find('fan.colourBy')!.closest('rt-stage-frame')).toBeNull()

    const added = vi.spyOn(TestBed.inject(Location), 'go')
    await press('fan.recentre')
    await vi.waitFor(() => expect(text('fan.centre')).toContain('Íñigo Glimworth'))
    expect(added).not.toHaveBeenCalled()
    await press('stage.leave')
    expect(url()).toBe('/t/glim/mi-gente/abanico/grandpa?colour=century')
  })
})
