import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import type { TreeData } from '@monkiroots/shared'
import { smallTree, type SmallTreePerson } from '@monkiroots/shared/testing'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalSnapshot, servedSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { offered, openMoreOptions } from '../../../testing/more-options'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { spokenText } from '../../../testing/spoken-text'
import { correctedFamily, misplacedFamily, undatedFamily } from '../../../testing/misplaced-family'
import { travellingFamily } from '../../../testing/travelling-family'
import { notAFirstVisit } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { LanguageService } from '../../core/i18n/language.service'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { CardSharing } from '../../core/sharing/card_sharing'
import { TreeStore } from '../../core/tree/tree.store'
import { WorldMapClient } from '../../core/world/world_map.client'
import type { WorldMap } from '../../domain/origins/world_map'

const WORLD = JSON.parse(
  readFileSync(join(process.cwd(), 'public/geo/world.json'), 'utf8')
) as WorldMap

/** `count` generations through the fathers, all born in one country and `yearsApart`. */
function longLine(count: number, yearsApart = 10): TreeData {
  const persons: Record<string, SmallTreePerson> = {}
  for (let at = 0; at < count; at++) {
    persons[`p${at}`] = {
      ...(at < count - 1 && { father: `p${at + 1}` }),
      born: { year: 1990 - at * yearsApart, formal: null, original: null, placeId: 'mx' },
      givenName: `Zorvan${at}`,
    }
  }
  const place = { id: 'mx', name: 'Quarzel, México', lat: null, lng: null, countryCode: 'MX' }
  return smallTree(persons, { places: [place] })
}

/** Twenty generations in Spain and France, and two ancestors far away. The viewer was born in `own`. */
function europeans(own: string | null): TreeData {
  const persons: Record<string, SmallTreePerson> = {}
  for (let at = 0; at <= 22; at++) {
    const country = at === 0 ? own : at === 3 ? 'AU' : at === 4 ? 'JP' : at % 2 ? 'ES' : 'FR'
    const year = 1990 - at * 20
    persons[`p${at}`] = {
      ...(at < 22 && { father: `p${at + 1}` }),
      born: { year, formal: null, original: null, placeId: country },
      givenName: `Zorvan${at}`,
    }
  }
  const places = ['ES', 'FR', 'AU', 'JP', 'MX'].map((countryCode) => ({
    ...{ id: countryCode, name: `Quarzel ${countryCode}`, lat: null, lng: null, countryCode },
  }))
  return smallTree(persons, { places })
}

describe('MapPage', () => {
  let server: FakeTreeServer
  let world: () => Promise<WorldMap>
  let reducedMotion: boolean
  let isDesktop: boolean

  async function render(address = '', tree: TreeData = travellingFamily(), asServed = false) {
    server.snapshot = asServed ? servedSnapshot(tree) : fictionalSnapshot(tree)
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
        { provide: WorldMapClient, useValue: { load: () => world() } },
      ],
    })
    await TestBed.inject(TreeStore).open('glim')
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(`/t/glim/lugares/mapa${address}`)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(id).at(0) ?? null
    const text = (id: string) => spokenText(find(id)).replaceAll('\u00a0', ' ')
    const settle = () => harness.fixture.whenStable()
    const press = async (element: HTMLElement | null) => {
      element!.click()
      await settle()
    }
    const slider = () => host.querySelector<HTMLInputElement>('input[type="range"]')!
    const chosen = () => slider().getAttribute('aria-valuetext')!.replaceAll('\u00a0', ' ')
    const slide = async (to: number) => {
      slider().value = String(to)
      slider().dispatchEvent(new Event('input'))
      await settle()
    }
    /** What each country looks like on the map, as a shape or as a mark. */
    const shades = () =>
      Object.fromEntries(
        [...host.querySelectorAll('[data-code], [data-mark]')].map((shape) => [
          shape.getAttribute('data-code') ?? shape.getAttribute('data-mark'),
          shape.getAttribute('data-tone'),
        ])
      )
    const view = () => host.querySelector('g[data-scale]')!.getAttribute('transform')!
    const isSeen = (code: string) => {
      const [x, y, scale] = view()
        .match(/-?[\d.]+(?:e-?\d+)?/g)!
        .map(Number)
      const [left, top] = WORLD.countries.find((one) => one.code === code)!.point
      const at = [left * scale + x, top * scale + y]
      return at[0] >= 0 && at[0] <= 390 && at[1] >= 0 && at[1] <= 340
    }
    const outside = () => find('map.outside')!.querySelector('p')!.textContent!.trim()
    const lines = () =>
      [...host.querySelectorAll('[data-line]')].map((line) => line.getAttribute('data-line'))
    const ranking = () => all('map.country').map((row) => spokenText(row).replaceAll('\u00a0', ' '))
    const country = (code: string) =>
      host.querySelector<HTMLElement>(`[data-testid="map.country"][data-country="${code}"]`)
    const cells = (id: string) =>
      [...find(id)!.querySelectorAll('tbody tr')].map((row) =>
        [...row.children].map((cell) => spokenText(cell).trim())
      )
    const url = () => TestBed.inject(Router).url
    await vi.waitFor(() => {
      const isReady = ['map.empty', 'map.world', 'map.failed', 'map.table'].some(find)
      if (!isReady) throw new Error('still loading')
    })
    await settle()
    return {
      ...{ harness, host, all, find, text, settle, press, slider, chosen, slide, shades, lines },
      ...{ ranking, country, cells, url, view, isSeen, outside },
    }
  }

  beforeEach(() => {
    localStorage.clear()
    // Not a first visit: what a tree asks before its pages has a spec of its own.
    notAFirstVisit()
    server = new FakeTreeServer()
    server.unlocked = true
    world = async () => WORLD
    reducedMotion = false
    isDesktop = false
    document.documentElement.style.setProperty('--breakpoint-desktop', '64rem')
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.stubGlobal('matchMedia', (media: string) => ({
      ...{
        media,
        matches: media.includes('reduce') ? reducedMotion : isDesktop && media.includes('64rem'),
      },
      ...{ addEventListener: vi.fn(), removeEventListener: vi.fn() },
    }))
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    vi.useRealTimers()
    document.documentElement.removeAttribute('style')
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('test_the_headline_of_the_map_can_be_shared', async () => {
    const { host, text } = await render()
    const button = () => offered(host, 'share.open')
    await vi.waitFor(() => expect(button()).not.toBeNull())
    button()!.click()

    const card = TestBed.inject(CardSharing).card()!
    const said = card.lines[0].replaceAll('\u00a0', ' ')
    // The page speaks to the viewer, the card for them.
    expect(text('map.count')).toContain('de tus antepasados')
    expect(said).toBe(text('map.count').replace('Sabemos', 'Sé').replace('tus', 'mis'))
    expect(card.lines[0]).toContain(card.figure)
  })

  it('test_the_card_of_the_map_counts_the_dead_alone', async () => {
    const tree = longLine(10)
    // The policy `full`: the page counts these two, and nothing about them is hidden.
    for (const { id, ...person } of tree.persons) {
      if (id === 'p1' || id === 'p2') {
        Object.assign(
          tree.persons.find((one) => one.id === id)!,
          { ...person, living: true }
        )
      }
    }
    const { host, text } = await render('', tree)
    const button = () => offered(host, 'share.open')
    await vi.waitFor(() => expect(button()).not.toBeNull())
    button()!.click()

    expect(text('map.count')).toContain('nacieron 9 de tus antepasados')
    expect(TestBed.inject(CardSharing).card()!.lines[0]).toContain('nacieron 7 de mis antepasados')
  })

  it('test_a_century_of_the_living_alone_has_no_card', async () => {
    const tree = longLine(10)
    for (const person of tree.persons) person.living = person.birth!.year! > 1900
    const { harness, host, text } = await render('?century=20', tree)
    const button = () => offered(host, 'share.open')
    expect(text('map.count')).toContain('En el siglo XX')
    // The control, on the same page: all the centuries have a card.
    await harness.navigateByUrl('/t/glim/lugares/mapa')
    await vi.waitFor(() => expect(button()).not.toBeNull())
    await harness.navigateByUrl('/t/glim/lugares/mapa?century=20')
    await vi.waitFor(() => expect(text('map.count')).toContain('En el siglo XX'))
    expect(button()).toBeNull()
  })

  it('test_the_first_view_shades_every_country_with_ancestors', async () => {
    const { shades, text, host, all, settle } = await render()

    expect(shades()).toEqual({
      ...{ MX: 'class-1', ES: 'class-1', MT: 'class-1', MA: 'class-1', VA: 'class-1' },
      FR: 'guess',
    })
    expect(text('map.count')).toBe(
      'Sabemos en qué país nacieron 11 de tus antepasados: 5 países, y 1 más que es aproximado.'
    )
    // Too small for a finger, or without a shape.
    const marks = [...host.querySelectorAll('[data-mark]')].map((mark) =>
      mark.getAttribute('data-mark')
    )
    expect(marks).toEqual(expect.arrayContaining(['MT', 'VA']))
    // The marks are in words behind the button; a desktop has them under the map as well.
    openMoreOptions(host)
    await settle()
    expect(all('map.legend').map((entry) => spokenText(entry).trim())).toEqual([
      ...['1 a 9', '10 a 99', '100 a 999', '1,000 o más', 'Solo aproximado'],
    ])
  })

  it('test_choosing_a_century_changes_the_shading_and_the_list', async () => {
    const { slider, chosen, slide, shades, ranking, text, url } = await render()
    expect([slider().min, slider().max, slider().value]).toEqual(['0', '2', '0'])
    expect(chosen()).toBe('Todos los siglos')
    expect(ranking()[0]).toContain('México')

    await slide(2)
    expect(chosen()).toBe('Siglo XX')
    expect(shades()).toEqual({ MX: 'class-1' })
    expect(ranking()).toHaveLength(1)
    expect(text('map.count')).toBe('En el siglo XX nacieron 3 de tus antepasados, en 1 país.')
    await vi.waitFor(() => expect(url()).toBe('/t/glim/lugares/mapa?century=20'))

    await slide(1)
    expect(Object.keys(shades()).sort()).toEqual(['ES', 'FR', 'MA', 'MT', 'MX', 'VA'])
    expect(ranking()[0]).toMatch(/España.*2/)
  })

  it('test_the_first_view_frames_the_countries_with_nine_in_ten_births', async () => {
    const { find, press, isSeen, outside } = await render('', europeans(null))

    expect(['ES', 'FR', 'AU', 'JP'].map(isSeen)).toEqual([true, true, false, false])
    await press(find('map.whole'))
    expect(['ES', 'FR', 'AU', 'JP'].map(isSeen)).toEqual([true, true, true, true])
    expect(outside()).toBe('Todos los países con nacimientos están a la vista.')
    await press(find('map.fit'))
    expect(outside()).toContain('2 países más')
  })

  it('test_the_countries_outside_the_first_view_are_counted_in_words', async () => {
    const { find, press, isSeen, outside } = await render('', europeans(null))

    expect(outside()).toBe('Fuera de esta vista: 2 países más, con 2 nacimientos.')
    await press(find('map.seeWorld'))
    expect(isSeen('AU')).toBe(true)
    expect(outside()).toBe('Todos los países con nacimientos están a la vista.')
  })

  it('test_the_viewers_own_country_is_named_when_it_is_outside_the_view', async () => {
    const { slide, text, outside } = await render('', europeans('MX'))

    // Nobody but the viewer was born there: it is in the sentence and in no count.
    expect(outside()).toBe(
      'Fuera de esta vista: México, donde naciste tú, y 2 países más, con 2 nacimientos.'
    )
    expect(text('map.count')).toContain('4 países.')
    await slide(1)
    expect(outside()).toBe('Fuera de esta vista: México, donde naciste tú.')
  })

  it('test_the_viewers_own_country_is_not_named_when_it_is_in_the_view', async () => {
    const { outside } = await render('', europeans('ES'))

    expect(outside()).toBe('Fuera de esta vista: 2 países más, con 2 nacimientos.')
  })

  it('test_changing_the_century_does_not_move_the_map', async () => {
    const { view, slide, find, press, slider } = await render('', europeans(null))
    const first = view()
    await slide(Number(slider().max))
    expect(view()).toBe(first)
    await slide(1)
    expect(view()).toBe(first)

    await slide(Number(slider().max))
    await press(find('map.fit'))
    expect(view()).not.toBe(first)
  })

  it('test_the_map_and_the_cover_count_the_same_countries', async () => {
    const { harness, find, text } = await render()
    const [, onTheMap] = /: (\d+) países/.exec(text('map.count'))!
    await harness.navigateByUrl('/t/glim')
    await vi.waitFor(() => expect(find('cover.countries')).not.toBeNull())

    expect(find('cover.countries')!.querySelector('[data-part="value"]')!.textContent!.trim()).toBe(
      `${onTheMap} países`
    )
  })

  it('test_the_slider_asks_the_worker_for_nothing', async () => {
    const { slide } = await render()
    const requests = FakeTreeWorker.started.at(-1)!.requests
    const before = requests.length
    await slide(1)
    await slide(2)

    expect(requests.length).toBe(before)
  })

  it('test_the_play_control_stops_at_the_last_century_and_respects_reduced_motion', async () => {
    const page = await render()
    const icon = () => page.find('map.play')!.querySelector('use')!.getAttribute('href')!
    vi.useFakeTimers()
    const later = async () => {
      await vi.advanceTimersByTimeAsync(1500)
      page.harness.detectChanges()
    }
    page.find('map.play')!.focus()
    page.find('map.play')!.click()
    await vi.advanceTimersByTimeAsync(50)

    expect(page.chosen()).toBe('Siglo XIX')
    expect(icon()).toContain('pause')
    await later()
    expect(page.chosen()).toBe('Siglo XX')
    expect(icon()).toContain('play')
    await later()
    expect(page.chosen()).toBe('Siglo XX')
    // It is still where it was: the same button starts again.
    expect(document.activeElement).toBe(page.find('map.play'))
    vi.useRealTimers()

    document.body.replaceChildren()
    TestBed.resetTestingModule()
    reducedMotion = true
    const still = await render()
    expect(still.find('map.play')).toBeNull()
    await still.press(still.host.querySelectorAll<HTMLElement>('rt-year-slider button')[1])
    expect(still.chosen()).toBe('Siglo XIX')
  })

  it('test_moves_between_countries_follow_the_chosen_century', async () => {
    const { host, find, settle, press, lines, slide, text } = await render()
    expect(lines()).toEqual([])
    openMoreOptions(host)
    await settle()
    await press(find('map.layer.moves'))

    expect(lines()).toContain('ES-MX')
    expect(text('map.largestMove')).toBe(
      'Lo más repetido: nacer en México con papá o mamá de España. Pasó 2 veces.'
    )
    await slide(2)
    expect(lines()).toEqual(['ES-MX'])
    await slide(1)
    expect(lines().sort()).toEqual(['MA-ES', 'MT-MX', 'VA-ES'])
  })

  it('test_the_table_says_everything_the_map_says', async () => {
    const { host, find, settle, press, cells, ranking, shades, lines, url } =
      await render('?layer=moves')
    const [drawn, moves] = [Object.keys(shades()), lines()]
    openMoreOptions(host)
    await settle()
    await press(find('map.look.table'))

    const countries = ranking()
    expect(find('map.table')!.querySelectorAll('li')).toHaveLength(drawn.length)
    expect(countries).toHaveLength(drawn.length)
    expect(countries).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^\s*México\s+4 antepasados\s+1899\s–\s1955\s*$/),
        expect.stringMatching(/^\s*Francia\s+1 antepasado\s+1835 · Solo aproximado\s*$/),
      ])
    )
    expect(cells('map.movesTable')).toHaveLength(moves.length)
    expect(cells('map.movesTable')[0]).toEqual(['España', 'México', '2'])
    expect(url()).toContain('look=table')
  })

  it('test_ancestors_without_a_country_are_counted_in_words', async () => {
    const { all, slide } = await render()
    const notes = () => all('map.note').map((note) => spokenText(note).trim())

    expect(notes()).toEqual([
      'De 2 antepasados no sabemos en qué país nacieron, así que no están en el mapa.',
      '1 lugar anotado es demasiado amplio para un solo país, como un imperio o un continente.',
      '1 nacimiento está en su país más probable, porque el lugar anotado no es seguro.',
      '1 país es solo aproximado: ningún nacimiento ahí es seguro. En el mapa va rayado.',
    ])
    await slide(2)
    expect(notes()).toEqual([
      '1 antepasado tiene país pero no año, así que solo aparece en “Todos los siglos”.',
    ])
  })

  it('test_a_birth_out_of_its_time_is_in_no_list_and_counts_as_not_on_the_map', async () => {
    const { all, find } = await render('?country=BR', misplacedFamily())
    await vi.waitFor(() => expect(find('map.births')).not.toBeNull())

    expect(all('map.person').map((row) => row.getAttribute('href'))).toEqual([
      '/t/glim/persona/recent',
    ])
    expect(all('map.note').map((note) => spokenText(note).trim())).toEqual([
      'De 1 antepasado no sabemos en qué país nació, así que no está en el mapa.',
    ])
  })

  it('test_an_undated_birth_from_before_the_land_was_reached_is_not_on_the_map', async () => {
    const { all, find } = await render('?country=BR', undatedFamily())
    await vi.waitFor(() => expect(find('map.births')).not.toBeNull())

    expect(all('map.person').map((row) => row.getAttribute('href'))).toEqual([
      '/t/glim/persona/recent',
    ])
    expect(all('map.note').map((note) => spokenText(note).trim())).toEqual([
      'De 1 antepasado no sabemos en qué país nació, así que no está en el mapa.',
    ])
  })

  it('test_a_corrected_birth_is_in_the_list_of_its_country_and_says_who_put_it_there', async () => {
    const { all, find } = await render('?country=GE', correctedFamily('GE'), true)
    await vi.waitFor(() => expect(find('map.births')).not.toBeNull())

    const [row, ...others] = all('map.person')
    expect(others).toEqual([])
    expect(row.getAttribute('href')).toBe('/t/glim/persona/old')
    expect(spokenText(row)).toContain(
      'Zandrobar, Quarzel, Brasil · ubicado en Georgia por quien cuida este árbol'
    )
    expect(all('map.note')).toEqual([])
  })

  it('test_a_country_chosen_on_the_map_opens_its_panel', async () => {
    const { host, find, text, settle, press, all, url } = await render()
    host
      .querySelector('[data-code="MX"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: -500 }))
    await vi.waitFor(() => expect(find('map.births')).not.toBeNull())
    await settle()

    expect(url()).toBe('/t/glim/lugares/mapa?country=MX')
    expect(text('map.panel')).toContain('México')
    expect(text('map.panel')).toContain('4 antepasados')
    expect(text('map.panel')).toMatch(/1899\s–\s1955/)
    expect(all('map.person').map((row) => row.getAttribute('href'))).toEqual([
      ...['mum', 'dad', 'grandpa', 'grandma'].map((id) => `/t/glim/persona/${id}`),
    ])
    await press(find('map.seePeople'))
    expect(document.activeElement).toBe(find('map.birthCount'))
    await press(find('peek.close'))
    await vi.waitFor(() => expect(find('map.births')).toBeNull())
    expect(url()).toBe('/t/glim/lugares/mapa')
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(host.querySelector('[data-map-stage]'))
    )
  })

  it('test_the_largest_countries_are_named_in_words_over_the_map_and_no_guess_is_among_them', async () => {
    const { text, slide } = await render()
    expect(text('map.largest').trim()).toMatch(
      /^Sobre todo de México \(4\), España \(\d\) y .+ \(\d\)\.$/
    )
    expect(text('map.largest')).not.toContain('Francia')
    await slide(2)
    expect(text('map.largest').trim()).toBe('De México (3).')
  })

  it('test_the_sheet_of_a_country_has_the_faces_and_names_of_who_was_born_there', async () => {
    const { find } = await render('?country=MX')
    await vi.waitFor(() => expect(find('map.panel')).not.toBeNull())
    const faces = [...find('map.panel')!.querySelectorAll('li')]
    expect(faces).toHaveLength(4)
    for (const one of faces) {
      expect(one.querySelector('rt-face')).not.toBeNull()
      expect(one.textContent.trim()).not.toBe('')
    }
  })

  it('test_a_desktop_has_the_countries_beside_the_map_and_the_chosen_one_in_a_tab', async () => {
    isDesktop = true
    const { find, all, country, press } = await render()
    const tabs = () => all('panel.tab')[0].textContent.trim()
    expect(country('ES')).not.toBeNull()
    expect(tabs()).toContain('Todos los países')
    await press(country('ES'))
    await vi.waitFor(() => expect(document.activeElement).toBe(find('map.birthCount')))
    expect(tabs()).toContain('España')
    expect(country('ES')).toBeNull()

    // The list again, and the same country from it.
    await press(find('panel.tab.list'))
    await press(country('ES'))
    await vi.waitFor(() => expect(document.activeElement).toBe(find('map.birthCount')))
    await press(find('map.leave'))
    await vi.waitFor(() => expect(country('ES')).not.toBeNull())
  })

  it('test_a_country_chosen_in_the_list_takes_the_reader_to_its_persons', async () => {
    const { country, press, find, text } = await render('?century=19')
    await press(country('ES'))
    await vi.waitFor(() => expect(document.activeElement).toBe(find('map.birthCount')))

    expect(country('ES')!.getAttribute('aria-pressed')).toBe('true')
    expect(text('map.birthCount')).toBe(
      '2 antepasados del siglo XIX, de la generación más cercana a la más lejana.'
    )
  })

  it('test_a_selected_country_without_births_in_a_century_says_so', async () => {
    const { text, find } = await render('?century=20&country=FR')

    await vi.waitFor(() => expect(find('map.births')).not.toBeNull())
    expect(text('map.panel')).toContain('Nadie que sepamos en el siglo XX.')
    expect(find('map.seePeople')).toBeNull()
  })

  it('test_those_born_in_a_country_come_in_pages', async () => {
    const { all, find, press, text, url } = await render('?country=MX', longLine(90, 5))
    await vi.waitFor(() => expect(all('map.person')).toHaveLength(50))
    expect(text('map.shown')).toBe('Ves 50 de 89.')
    await press(find('map.morePeople'))

    await vi.waitFor(() => expect(all('map.person')).toHaveLength(89))
    await vi.waitFor(() => expect(document.activeElement).toBe(all('map.person')[50]))
    expect(url()).toContain('pages=2')
    expect(find('map.morePeople')).toBeNull()
  })

  it('test_an_address_that_makes_no_sense_opens_the_whole_map', async () => {
    const { slider, find } = await render('?century=5&country=ZZ&look=globe')

    expect(slider().value).toBe('0')
    expect(find('map.panel')).toBeNull()
  })

  it.each(['mx', 'MEX', '52', 'ZZ', '%3Cb%3E'])(
    'test_a_malformed_year_or_country_in_the_address_opens_the_default_view: country=%s',
    async (country) => {
      const { slider, find } = await render(`?country=${country}`)

      expect(slider().value).toBe('0')
      expect(find('map.world')).not.toBeNull()
      expect(find('map.panel')).toBeNull()
    }
  )

  it('test_without_the_shapes_the_list_still_works', async () => {
    let isOnline = false
    world = async () => {
      if (!isOnline) throw new Error('offline')
      return WORLD
    }
    const { find, press, ranking } = await render()
    expect(ranking()).toHaveLength(6)
    isOnline = true
    await press(find('map.failed')!.closest('rt-stack')!.querySelector('button'))

    await vi.waitFor(() => expect(find('map.world')).not.toBeNull())
  })

  it('test_a_tree_without_places_says_so', async () => {
    const tree = travellingFamily()
    tree.places = []
    const { find } = await render('', tree)

    expect(find('map.empty')?.textContent).toContain('Nadie ha anotado')
    expect(find('map.world')).toBeNull()
  })

  it.each([
    ['is_out_of_its_time', { countryCode: 'BR' }],
    ['has_no_known_country', { countryCode: null, lat: null, lng: null }],
  ])(
    'test_an_empty_map_never_says_that_nobody_wrote_a_place_when_each_one_%s',
    async (_, known) => {
      const tree = misplacedFamily()
      for (const place of tree.places) Object.assign(place, known)
      for (const { birth } of tree.persons) if (birth) Object.assign(birth, { year: 500 })
      const { settle, find } = await render('', tree)
      const said = () => find('map.empty')?.textContent

      expect(said()).toContain('Ningún lugar llega al mapa')
      expect(said()).toContain('de ninguno podemos decir en qué país fue')
      expect(said()).not.toContain('Nadie ha anotado')
      TestBed.inject(LanguageService).choose('en')
      await settle()
      await vi.waitFor(() => expect(said()).toContain('No place makes it onto the map'))
    }
  )

  it('test_the_map_speaks_english', async () => {
    const { settle, text, ranking, slide } = await render()
    TestBed.inject(LanguageService).choose('en')
    await settle()

    await vi.waitFor(() => expect(ranking()[0]).toContain('Mexico'))
    await slide(2)
    expect(text('map.count')).toBe(
      'In the 20th century, 3 of your ancestors were born, in 1 country.'
    )
  })

  it('test_the_whole_screen_keeps_the_century_and_shows_a_country_that_is_tapped', async () => {
    const { find, press, shades, url, view } = await render('?century=20')
    const [before, seen] = [shades(), view()]
    await press(find('stage.enter'))
    expect([shades(), view()]).toEqual([before, seen])
    const code = Object.keys(before)[0]
    find('map.world')!
      .querySelector(`[data-code="${code}"], [data-mark="${code}"]`)!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await vi.waitFor(() => expect(find('map.panel')).not.toBeNull())
    expect(find('map.panel')!.closest('rt-stage-frame')!.hasAttribute('data-whole')).toBe(true)

    await press(find('stage.leave'))
    expect(url()).toBe(`/t/glim/lugares/mapa?century=20&country=${code}`)
    expect(find('map.panel')).not.toBeNull()
  })
})
