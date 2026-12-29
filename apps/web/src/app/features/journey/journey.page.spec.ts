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
import { undatedFamily } from '../../../testing/misplaced-family'
import { correctedJourney, journeyingFamily } from '../../../testing/journeying-family'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { openMoreOptions } from '../../../testing/more-options'
import { spokenText } from '../../../testing/spoken-text'
import { notAFirstVisit } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { LanguageService } from '../../core/i18n/language.service'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'
import { WorldMapClient } from '../../core/world/world_map.client'
import type { WorldMap } from '../../domain/origins/world_map'

const WORLD = JSON.parse(
  readFileSync(join(process.cwd(), 'public/geo/world.json'), 'utf8')
) as WorldMap

/** Every ancestor of six generations: 64 in the last one, born in Spain. */
function wideFamily(): TreeData {
  const persons: Record<string, SmallTreePerson> = {}
  const add = (id: string, generation: number) => {
    persons[id] = {
      ...(generation < 6 && { father: `${id}0`, mother: `${id}1` }),
      ...{ givenName: `Zorvan ${id}` },
      born: { year: null, formal: null, original: null, placeId: 'es' },
    }
    if (generation < 6) for (const side of ['0', '1']) add(`${id}${side}`, generation + 1)
  }
  add('p', 0)
  const place = { id: 'es', name: 'Quarzel, España', lat: 40, lng: -4, countryCode: 'ES' }
  return smallTree(persons, { places: [place] })
}

describe('JourneyPage', () => {
  let server: FakeTreeServer
  let world: () => Promise<WorldMap>
  let reducedMotion: boolean

  async function render(address = '', tree: TreeData = journeyingFamily(), asServed = false) {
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
    await harness.navigateByUrl(`/t/glim/lugares/viaje${address}`)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(id).at(0) ?? null
    const said = (element: Element | null) => spokenText(element).replaceAll('\u00a0', ' ').trim()
    const text = (id: string) => said(find(id))
    const settle = () => harness.fixture.whenStable()
    const press = async (element: Element | null | undefined) => {
      ;(element as HTMLElement).click()
      await settle()
    }
    const slider = () => host.querySelector<HTMLInputElement>('input[type="range"]')!
    const step = () => slider().getAttribute('aria-valuetext')!.replaceAll('\u00a0', ' ')
    const button = (name: string) => host.querySelector(`button[aria-label="${name}"]`)
    const news = () => all('journey.news').map(said)
    const countries = () => all('journey.country').map(said)
    const country = (name: string) =>
      all('journey.country').find((row) => said(row).startsWith(name))
    const url = () => TestBed.inject(Router).url
    await vi.waitFor(() => {
      const ready = ['journey.empty', 'journey.map', 'journey.worldFailed', 'journey.table']
      if (!ready.some(find)) throw new Error('still loading')
    })
    await settle()
    return {
      ...{ harness, host, all, find, said, text, settle, press, slider, step, button },
      ...{ news, countries, country, url },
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
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.stubGlobal('matchMedia', (media: string) => ({
      ...{ media, matches: reducedMotion && media.includes('reduce') },
      ...{ addEventListener: vi.fn(), removeEventListener: vi.fn() },
    }))
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('test_it_starts_with_the_parents_and_says_the_step_in_words', async () => {
    const { step, text, news, countries } = await render()

    expect(step()).toBe('Generación 1 · hacia 1960')
    expect(text('journey.sentence')).toBe(
      'En la generación 1, hacia 1960, el árbol conoce a los 2 antepasados posibles. Nacieron 2 en México.'
    )
    expect(news()).toEqual([])
    expect(countries()).toEqual(['México 2 antepasados'])
  })

  it('test_each_step_back_tells_its_news', async () => {
    const { button, press, step, text, news } = await render()
    const next = () => press(button('Más atrás: una generación'))
    await next()
    await next()

    expect(step()).toBe('Generación 3 · hacia 1900')
    expect(text('journey.sentence')).toBe(
      'En la generación 3, hacia 1900, el árbol conoce a 4 antepasados distintos. ' +
        'Podrían ser hasta 8, si nadie se repite. ' +
        'Nacieron 2 en México y 1 en España; de 1 no sabemos el lugar.'
    )
    expect(news()).toEqual(['Aparece por primera vez España.'])
    await vi.waitFor(() =>
      expect(text('journey.crossings')).toBe(
        'En 1 caso, el papá o la mamá nació en un país y su hijo o hija en otro.'
      )
    )

    await next()
    expect(news()).toEqual([
      'Desde aquí, España es el país con más antepasados.',
      'Aquí se queda atrás México: más lejos no conocemos a nadie que naciera ahí.',
    ])
    await next()
    await next()
    expect(news()[1]).toContain('Aquí empieza la leyenda')
    expect(news()[1]).toContain(
      'De quienes tienen fecha en este paso, la mayoría ya nació antes de 1500'
    )
    expect(button('Más atrás: una generación')!.hasAttribute('disabled')).toBe(true)

    await press(button('Hacia ti: una generación'))
    expect(step()).toBe('Generación 5 · hacia 1840')
  })

  it('test_the_map_draws_the_places_of_the_step_the_ones_before_and_the_lines', async () => {
    const { host, all, said, settle } = await render('?step=3')
    const dots = [...host.querySelectorAll<SVGElement>('[data-dots]')]

    expect(dots.map(({ dataset }) => dataset['tone'])).toEqual(['1', '2'])
    expect(host.querySelectorAll('[data-line]')).toHaveLength(1)
    expect(host.querySelector('[data-before]')!.getAttribute('d')!.match(/M/g)).toHaveLength(2)
    expect(all('journey.map')).toHaveLength(1)
    openMoreOptions(host)
    await settle()
    const legend = said(host.querySelector('app-journey-options rt-journey-legend'))
    expect(legend).toContain('El paso anterior')
    expect(legend).not.toContain('Portugal')
  })

  it('test_the_words_under_the_map_say_who_moved_from_where_to_where_and_when', async () => {
    const { text, press, button } = await render('?step=3')
    await vi.waitFor(() =>
      expect(text('journey.now')).toMatch(
        /^Sus bisabuelos, hacia 1900\s*De España a México: 1 vez\.$/
      )
    )
    await press(button('Hacia ti: una generación'))
    await press(button('Hacia ti: una generación'))
    await vi.waitFor(() =>
      expect(text('journey.now')).toMatch(
        /^Sus papás, hacia 1960\s*En este paso no sabemos de nadie que cambiara de país\.$/
      )
    )
  })

  it('test_a_country_known_without_a_point_is_said_not_drawn', async () => {
    const { text } = await render('?step=5')
    expect(text('journey.remark')).toBe(
      'De 1 sabemos el país, pero no el punto, así que no está en el mapa.'
    )
  })

  it('test_a_country_opens_its_persons_and_each_leads_to_their_page', async () => {
    const { country, press, all, said, url } = await render('?step=3')
    await press(country('México'))
    await vi.waitFor(() => expect(all('journey.person')).toHaveLength(2))

    const [first] = all('journey.person')
    expect(first.getAttribute('href')).toBe('/t/glim/persona/ffm')
    expect(said(first)).toContain('Brisella')
    expect(said(first)).toContain('1901 · Quarzel mx1')
    expect(url()).toBe('/t/glim/lugares/viaje?step=3&country=MX')
    await press(country('México'))
    expect(url()).toBe('/t/glim/lugares/viaje?step=3')
  })

  it('test_a_corrected_birth_counts_in_its_country_without_a_dot_and_says_who_put_it_there', async () => {
    const page = await render('?step=3&country=GE', correctedJourney('GE'), true)
    const { host, all, said, text, countries } = page
    await vi.waitFor(() => expect(all('journey.person')).toHaveLength(2))

    // Four known ancestors: two and two, and the two of Georgia are those without a point.
    expect(text('journey.sentence')).toContain('conoce a 4 antepasados distintos')
    expect(text('journey.sentence')).toContain('Nacieron 2 en Georgia y 2 en México.')
    expect(countries()).toEqual([
      ...[expect.stringContaining('Georgia 2'), expect.stringContaining('México 2')],
    ])
    expect(host.querySelectorAll('[data-dots]')).toHaveLength(1)
    expect(text('journey.remark')).toBe(
      'De 2 sabemos el país, pero no el punto, así que no están en el mapa.'
    )
    expect(said(all('journey.person')[0])).toContain(
      '1900 · Quarzel es1 · ubicado en Georgia por quien cuida este árbol'
    )
  })

  it('test_an_undated_birth_from_before_the_land_was_reached_is_place_unknown', async () => {
    const { host, text, countries, find } = await render('?step=4', undatedFamily())
    await vi.waitFor(() => expect(find('journey.sentence')).not.toBeNull())

    expect(text('journey.sentence')).toBe(
      'En la generación 4 el árbol conoce a 1 antepasado. Podrían ser hasta 16, si nadie se repite. No sabemos dónde nació.'
    )
    expect(countries()).toEqual([])
    expect(host.querySelectorAll('[data-dots]')).toHaveLength(0)
  })

  it('test_somebody_without_a_name_is_said_without_telling_why', async () => {
    const tree = journeyingFamily()
    for (const person of tree.persons) {
      if (person.id === 'ffm') Object.assign(person, { givenName: ' ', displayName: ' ' })
    }
    const { all, said } = await render('?step=3&country=MX', tree)
    await vi.waitFor(() => expect(all('journey.person')).toHaveLength(2))
    expect(said(all('journey.person')[0])).toContain('Sin nombre')
  })

  it('test_following_a_country_leaves_the_others_out_until_the_chip_is_pressed', async () => {
    const { country, press, find, text, countries, url, slider, settle } = await render('?step=4')
    expect(countries()).toEqual(['España 2 antepasados', 'México 1 antepasado'])
    await press(country('España'))
    expect(text('journey.follow')).toBe('Seguir solo a estas 2 personas')
    await press(find('journey.follow'))
    await vi.waitFor(() => expect(countries()).toEqual(['España 2 antepasados']))

    expect(text('journey.clear.follow')).toContain('Solo España, desde la generación 4')
    expect(url()).toBe('/t/glim/lugares/viaje?step=4&country=ES&follow=ES&from=4')
    expect(document.activeElement).toBe(find('journey.story'))
    expect(find('journey.follow')).toBeNull()
    // The steps before are as they were.
    slider().value = '3'
    slider().dispatchEvent(new Event('input'))
    await settle()
    expect(countries()).toHaveLength(2)

    await press(find('journey.clear.follow'))
    await vi.waitFor(() => expect(find('journey.clear.follow')).toBeNull())
    expect(url()).toBe('/t/glim/lugares/viaje?step=3&country=ES')
    expect(document.activeElement).toBe(find('journey.story'))
  })

  it('test_one_grandparent_can_be_chosen_and_cleared_and_shows_no_branch_colour', async () => {
    const { host, find, settle, press, text, url, countries } = await render('?step=3')
    expect(host.querySelector('rt-branch-marker')).toBeNull()
    openMoreOptions(host)
    await settle()
    await press(find('journey.grandparent.mothersFather'))
    await vi.waitFor(() => expect(text('journey.clear.branch')).toContain('Solo por Feldrin'))

    expect(url()).toBe('/t/glim/lugares/viaje?step=3&grandparent=3')
    expect(text('journey.sentence')).toContain('conoce a 1 antepasado. No sabemos')
    // The only one of this step was born in a country that is a guess.
    expect(countries()).toEqual([])
    expect(text('journey.unknown')).toContain('no es seguro')
    await press(find('journey.clear.branch'))
    await vi.waitFor(() => expect(find('journey.clear.branch')).toBeNull())
  })

  it('test_the_river_changes_what_its_height_means_and_leads_to_a_step', async () => {
    const { host, find, settle, press, step, url, text } = await render()
    const river = host.querySelector('[data-river-stage]')!
    expect(river.querySelectorAll('[data-column]')).toHaveLength(6)
    river.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', cancelable: true }))
    await vi.waitFor(() => expect(step()).toBe('Generación 6 · hacia 1400'))

    const before = text('journey.riverHelp')
    openMoreOptions(host)
    await settle()
    await press(find('journey.river.size'))
    expect(url()).toBe('/t/glim/lugares/viaje?step=6&river=size')
    expect(text('journey.riverHelp')).not.toBe(before)
  })

  it('test_the_table_has_every_step', async () => {
    const { find, settle, press, host, said, url } = await render()
    openMoreOptions(host)
    await settle()
    await press(find('journey.look.table'))
    const rows = [...find('journey.table')!.querySelectorAll('tbody tr')].map((row) =>
      [...row.children].map(said)
    )

    expect(rows).toHaveLength(6)
    expect(rows[2]).toEqual(['3 hacia 1900', '4 3 con lugar', '2 México 2 España 1'])
    expect(host.querySelector('rt-journey-map')).toBeNull()
    expect(url()).toBe('/t/glim/lugares/viaje?look=table')
  })

  it.each([false, true])(
    'test_play_starts_by_hand_walks_every_step_and_stops_at_the_end: less motion %s',
    async (less) => {
      reducedMotion = less
      const { find, press, step, settle } = await render('?step=4')
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
      vi.advanceTimersByTime(10_000)
      expect(step()).toContain('Generación 4')
      await press(find('journey.play'))
      expect(step()).toContain('Generación 5')
      expect(find('journey.story')!.getAttribute('aria-live')).toBe('off')
      vi.advanceTimersByTime(2200)
      await settle()
      expect(step()).toContain('Generación 6')
      expect(find('journey.story')!.getAttribute('aria-live')).toBe('polite')
      vi.advanceTimersByTime(10_000)
      await settle()
      expect(step()).toContain('Generación 6')

      // From the end it starts again.
      await press(find('journey.play'))
      expect(step()).toContain('Generación 1')
      await press(find('journey.play'))
      vi.advanceTimersByTime(10_000)
      await settle()
      expect(step()).toContain('Generación 1')
    }
  )

  it('test_a_step_by_hand_stops_the_walk', async () => {
    const { find, press, button, step, settle } = await render()
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    await press(find('journey.play'))
    await press(button('Más atrás: una generación'))
    vi.advanceTimersByTime(10_000)
    await settle()
    expect(step()).toContain('Generación 3')
  })

  it('test_the_address_follows_when_the_finger_rests', async () => {
    const { slider, step, url, settle } = await render()
    for (const value of ['2', '3', '4']) {
      slider().value = value
      slider().dispatchEvent(new Event('input'))
      await settle()
    }
    expect(step()).toContain('Generación 4')
    expect(url()).toBe('/t/glim/lugares/viaje')
    await vi.waitFor(() => expect(url()).toBe('/t/glim/lugares/viaje?step=4'))
    expect(step()).toContain('Generación 4')
  })

  it('test_an_address_beyond_the_tree_shows_the_last_step_and_no_filter', async () => {
    const { step, find } = await render('?step=900&follow=JP&from=2&country=JP')
    expect(step()).toContain('Generación 6')
    expect(find('journey.clear.follow')).toBeNull()
    expect(find('journey.person')).toBeNull()
  })

  it('test_a_filter_that_was_dropped_leaves_the_address_too', async () => {
    // From the mother's mother on nobody else is known.
    const { find, press, url } = await render('?step=2&grandparent=4&follow=ES&from=3')
    await vi.waitFor(() => expect(url()).toBe('/t/glim/lugares/viaje?step=2&grandparent=4'))
    expect(find('journey.clear.follow')).toBeNull()

    await press(find('journey.clear.branch'))
    await vi.waitFor(() => expect(find('journey.clear.branch')).toBeNull())
    expect(url()).toBe('/t/glim/lugares/viaje?step=2')
    expect(find('journey.clear.follow')).toBeNull()
  })

  it('test_a_long_list_of_persons_comes_25_at_a_time', async () => {
    const { country, press, all, find, said } = await render('?step=6', wideFamily())
    await press(country('España'))
    await vi.waitFor(() => expect(all('journey.person')).toHaveLength(25))
    await press(find('journey.more'))
    await vi.waitFor(() => expect(all('journey.person')).toHaveLength(50))
    expect(document.activeElement).toBe(all('journey.person')[25])
    await press(find('journey.more'))
    await vi.waitFor(() => expect(all('journey.person')).toHaveLength(64))
    expect(find('journey.more')).toBeNull()
    expect(said(all('journey.person')[0])).toContain('sin fechas')
  })

  it('test_without_known_parents_there_is_no_journey', async () => {
    const { find } = await render('', smallTree({ root: { givenName: 'Zelpha' } }))
    expect(find('journey.empty')).not.toBeNull()
  })

  it('test_without_the_file_of_the_world_everything_else_is_there', async () => {
    world = () => Promise.reject(new Error('offline'))
    const { find, text, countries } = await render('?step=3')
    expect(find('journey.worldFailed')).not.toBeNull()
    expect(text('journey.sentence')).toContain('México')
    expect(countries()).toHaveLength(2)
  })

  it('test_in_english_too', async () => {
    const { settle, text, step } = await render('?step=3')
    TestBed.inject(LanguageService).choose('en')
    await settle()
    await vi.waitFor(() => expect(step()).toBe('Generation 3 · around 1900'))
    expect(text('journey.sentence')).toBe(
      'In generation 3, around 1900, the tree knows 4 different ancestors. ' +
        'There could be up to 8, if nobody repeats. ' +
        'Born: 2 in Mexico and 1 in Spain; we do not know the place of 1.'
    )
    expect(text('journey.news')).toBe('Spain appears for the first time.')
  })
})
