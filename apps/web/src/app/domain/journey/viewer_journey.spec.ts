import { redactLiving, type TreeData } from '@monkiroots/shared'
import { cpuMsInTurns, smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { correctedJourney, journeyingFamily } from '../../../testing/journeying-family'
import { annotateTree } from '../tree/annotated_tree'
import { WHOLE_JOURNEY, type JourneyFilter } from './journey_filter'
import { MOST_ROUTES } from './journey_step'
import { ViewerJourney } from './viewer_journey'

const journeyOf = (tree: TreeData = journeyingFamily()) =>
  new ViewerJourney(annotateTree(tree), tree.rootPersonId)
const follow = (countryCode: string, from: number): JourneyFilter => ({
  ...{ branch: null, follow: { countryCode, from } },
})
/** `known/possible year: countries`. */
const lines = (filter: JourneyFilter = WHOLE_JOURNEY, tree?: TreeData) =>
  journeyOf(tree)
    .journey(filter)
    .rows.map(
      ({ known, possible, year, countries }) =>
        `${known}/${possible} ${year?.isEstimate ? 'c. ' : ''}${year?.year}: ` +
        countries.map(({ countryCode, count }) => `${countryCode} ${count}`).join()
    )

describe('ViewerJourney', () => {
  it('test_each_step_counts_a_generation_and_where_it_was_born', () => {
    expect(lines()).toEqual([
      '2/2 1960: MX 2',
      '4/4 1931: MX 3',
      '4/8 1900: MX 2,ES 1',
      '3/16 1870: ES 2,MX 1',
      '2/32 1840: ES 1,PT 1',
      '1/64 1400: PT 1',
    ])
  })

  it('test_an_approximate_country_counts_as_place_unknown', () => {
    const { rows, countryCodes } = journeyOf().journey(WHOLE_JOURNEY)

    expect([rows[2].known, rows[2].located]).toEqual([4, 3])
    expect(countryCodes).toEqual(['MX', 'ES', 'PT'])
  })

  it('test_a_person_reached_by_two_paths_belongs_to_the_shortest', () => {
    const tree = smallTree({
      root: { father: 'dad', mother: 'mum' },
      dad: { father: 'shared' },
      mum: { father: 'grandpa' },
      grandpa: { father: 'shared' },
      shared: { father: 'founder' },
    })
    expect(
      journeyOf(tree)
        .journey(WHOLE_JOURNEY)
        .rows.map(({ known }) => known)
    ).toEqual([2, 2, 1])
  })

  it('test_the_news_of_the_whole_journey', () => {
    const { news } = journeyOf().journey(WHOLE_JOURNEY)

    expect(news.map((step) => step.map(({ kind }) => kind))).toEqual([
      ...[[], [], ['appear'], ['largest', 'left'], ['appear', 'left'], ['largest', 'legend']],
    ])
    expect(news[3][0]).toEqual({ kind: 'largest', countryCode: 'ES' })
  })

  it('test_a_step_with_only_deaths_is_dated_before_them_as_an_estimate', () => {
    const tree = smallTree({
      root: { father: 'dad', mother: 'mum', born: 1950 },
      dad: { father: 'grandpa', died: 1999 },
      mum: { died: 2003 },
      grandpa: { died: 30 },
    })
    // Sixty years, as on the timeline; and there is no year 0.
    expect(lines(WHOLE_JOURNEY, tree)).toEqual(['2/2 c. 1939: ', '1/4 c. -31: '])
  })

  it('test_a_recorded_birth_outranks_the_deaths_of_its_step', () => {
    const tree = smallTree({
      ...{ root: { father: 'dad', mother: 'mum' }, dad: { died: 1999 }, mum: { born: 1925 } },
    })
    expect(lines(WHOLE_JOURNEY, tree)).toEqual(['2/2 1925: '])
  })

  it('test_the_legend_begins_where_most_of_a_step_were_born_before_the_cutoff', () => {
    const legends = (...grandparents: number[]) => {
      const [ff, fm] = grandparents.map((born) => ({ born }))
      const tree = smallTree({
        ...{ root: { father: 'dad' }, dad: { father: 'ff', mother: 'fm', born: 1600 }, ff, fm },
      })
      const { news } = journeyOf(tree).journey(WHOLE_JOURNEY)
      return news.map((step) => step.some(({ kind }) => kind === 'legend'))
    }
    expect(legends(1400, 1550)).toEqual([false, false])
    expect(legends(1400, 1450)).toEqual([false, true])
  })

  it('test_through_a_grandparent_nobody_says_how_many_there_could_be', () => {
    // `x` is nearer through the father, and the step of the mother's grandparents has three.
    const tree = smallTree({
      root: { father: 'f', mother: 'm' },
      f: { father: 'ff' },
      ff: { father: 'x' },
      m: { father: 'mf' },
      mf: { father: 'mff', mother: 'mfm' },
      mff: { father: 'x' },
    })
    const { rows } = journeyOf(tree).journey({ branch: 'mothersFather', follow: null })
    expect(rows.map(({ known, possible }) => [known, possible])).toEqual([
      ...[
        [1, null],
        [1, null],
        [3, null],
      ],
    ])
  })

  it.each([1, 2, 3, 4, 5, 6])(
    'test_no_step_knows_more_than_there_could_be_in_any_filter: seed %s',
    (seed) => {
      const tree = syntheticTree({
        ...{ seed, personCount: 400, depth: 9, spineLength: 12, placeCount: 30 },
        ...{ collapseRate: 0.4, siblingRate: 0, realShape: true, twoSurnames: true },
      })
      const journey = journeyOf(tree)
      const { rows, countryCodes } = journey.journey(WHOLE_JOURNEY)
      expect(rows.some(({ known, possible }) => possible !== null && known < possible)).toBe(true)
      const branches = [
        ...([null, 'fathersFather', 'fathersMother', 'mothersFather', 'mothersMother'] as const),
      ]
      const follows = [
        null,
        ...countryCodes
          .slice(0, 3)
          .flatMap((countryCode) => [2, 4, 6].map((from) => ({ countryCode, from }))),
      ]
      const over = branches.flatMap((branch) =>
        follows.flatMap((one) =>
          journey
            .journey({ branch, follow: one })
            .rows.filter(({ known, possible }) => possible !== null && known > possible)
        )
      )
      expect(over).toEqual([])
    }
  )

  it('test_the_places_of_a_step_and_of_the_one_before_are_added_up_by_place', () => {
    const { dots: places, before, withoutPoint } = journeyOf().step(WHOLE_JOURNEY, 3)

    expect(places.map(({ countryCode, count }) => [countryCode, count])).toEqual([
      ...[
        ['MX', 2],
        ['ES', 1],
      ],
    ])
    expect(before.map(({ lat, count }) => [lat, count])).toEqual([
      ...[
        [20, 2],
        [17, 1],
      ],
    ])
    expect(withoutPoint).toBe(0)
    // Born in Spain, nobody wrote where.
    expect(journeyOf().step(WHOLE_JOURNEY, 5).withoutPoint).toBe(1)
  })

  it('test_a_route_goes_from_the_birthplace_of_a_parent_to_the_one_of_the_child', () => {
    const { routes, crossings } = journeyOf().step(WHOLE_JOURNEY, 3)

    expect(crossings).toBe(1)
    expect(routes).toEqual([
      {
        from: { lat: 40, lng: -4, countryCode: 'ES' },
        to: { lat: 20, lng: -100, countryCode: 'MX' },
        count: 1,
      },
    ])
    expect(journeyOf().step(WHOLE_JOURNEY, 1).routes).toEqual([])
    expect(journeyOf().step(WHOLE_JOURNEY, 99)).toMatchObject({ dots: [], before: [] })
  })

  it('test_every_move_between_two_countries_is_counted_also_without_a_point_on_the_map', () => {
    expect(journeyOf().step(WHOLE_JOURNEY, 3).moves).toEqual([{ from: 'ES', to: 'MX', count: 1 }])
    expect(journeyOf().step(WHOLE_JOURNEY, 1).moves).toEqual([])
  })

  it('test_a_route_needs_two_countries_without_doubt', () => {
    // The founder born in Spain is the father of somebody whose France is a guess.
    const codes = journeyOf()
      .step(WHOLE_JOURNEY, 4)
      .routes.flatMap(({ from, to }) => [from.countryCode, to.countryCode])
    expect(codes).toEqual([])
  })

  it('test_a_parent_whom_the_filter_leaves_out_has_no_route', () => {
    // The Spanish parent of somebody who is still there.
    expect(journeyOf().step(follow('MX', 3), 3)).toMatchObject({ crossings: 0, routes: [] })
  })

  it('test_only_the_largest_routes_are_drawn_and_all_are_counted', () => {
    const count = 8
    const persons: Parameters<typeof smallTree>[0] = {}
    // Generation 6 in Spain, each in a town of its own, over a generation 5 in Mexico.
    const add = (id: string, generation: number) => {
      const isTop = generation === 6
      const placeId = isTop ? `es${Number.parseInt(id.slice(1), 2)}` : 'mx'
      persons[`p${id.slice(1)}`] = {
        ...(!isTop && { father: `p${id.slice(1)}0`, mother: `p${id.slice(1)}1` }),
        born: { year: null, formal: null, original: null, placeId },
      }
      if (!isTop) for (const side of ['0', '1']) add(`${id}${side}`, generation + 1)
    }
    add('p', 0)
    const towns = Array.from({ length: 2 ** 6 }, (_, at) => ({
      ...{ id: `es${at}`, name: `Vexmouth ${at}`, lat: at / count, lng: 0, countryCode: 'ES' },
    }))
    const mexico = { id: 'mx', name: 'Quarzel', lat: 20, lng: -100, countryCode: 'MX' }
    const step = journeyOf(smallTree(persons, { places: [mexico, ...towns] })).step(
      WHOLE_JOURNEY,
      6
    )

    expect(step.crossings).toBe(64)
    expect(step.routes).toHaveLength(MOST_ROUTES)
    expect(step.moves).toEqual([{ from: 'ES', to: 'MX', count: 64 }])
  })

  it('test_through_one_grandparent_only_that_line_counts', () => {
    expect(lines({ branch: 'mothersFather', follow: null })).toEqual([
      '1/null 1962: MX 1',
      '1/null 1931: MX 1',
      '1/null 1902: ',
      '1/null 1870: ES 1',
      '2/null 1840: ES 1,PT 1',
      '1/null 1400: PT 1',
    ])
    // The parents' step already leaves the other one out.
    expect(lines({ branch: 'mothersMother', follow: null })).toEqual([
      ...['1/null 1962: MX 1', '1/null 1935: '],
    ])
  })

  it('test_a_followed_country_counts_from_its_step_on', () => {
    expect(lines(follow('ES', 4))).toEqual([
      '2/2 1960: MX 2',
      '4/4 1931: MX 3',
      '4/8 1900: MX 2,ES 1',
      '2/null 1870: ES 2',
      '2/null 1840: ES 1,PT 1',
      '1/null 1400: PT 1',
    ])
    expect(lines(follow('MX', 4)).slice(3)).toEqual(['1/null 1868: MX 1'])
  })

  it('test_both_filters_combine', () => {
    expect(lines({ branch: 'fathersFather', follow: { countryCode: 'MX', from: 3 } })).toEqual([
      '1/null 1960: MX 1',
      '1/null 1930: MX 1',
      '1/null 1901: MX 1',
      '1/null 1868: MX 1',
    ])
  })

  it('test_following_a_country_is_no_news_of_the_family', () => {
    const { news } = journeyOf().journey(follow('ES', 4))

    // Neither is Mexico left behind nor does Spain become the largest: the reader did that.
    expect(news.map((step) => step.map(({ kind }) => kind))).toEqual([
      ...[[], [], ['appear'], [], ['appear', 'left'], ['largest', 'legend']],
    ])
  })

  it('test_a_country_of_the_steps_before_does_not_appear_again_among_the_followed', () => {
    const born = (placeId: string) => ({ year: null, formal: null, original: null, placeId })
    const place = (id: string) => ({
      ...{ id, name: `Quarzel ${id}`, lat: null, lng: null, countryCode: id },
    })
    const tree = smallTree(
      {
        root: { father: 'dad', born: born('PT') },
        dad: { father: 'grandpa', mother: 'grandma', born: born('MX') },
        grandpa: { father: 'old', born: born('ES') },
        grandma: { born: born('MX') },
        old: { father: 'older', born: born('MX') },
        older: { father: 'oldest', born: born('PT') },
        oldest: { born: born('FR') },
      },
      { places: ['PT', 'MX', 'ES', 'FR'].map(place) }
    )
    const { news } = journeyOf(tree).journey(follow('ES', 2))
    const appeared = news.map((step) =>
      step.flatMap((one) => (one.kind === 'appear' ? one.countryCodes : []))
    )
    expect(appeared).toEqual([['MX'], [], [], [], ['FR']])
  })

  it('test_a_filter_that_leaves_nobody_is_let_go', () => {
    expect(journeyOf().journey(follow('JP', 3)).filter).toEqual(WHOLE_JOURNEY)
    expect(journeyOf().journey(follow('MX', 99)).filter).toEqual(WHOLE_JOURNEY)
    const branch = 'mothersMother' as const
    expect(journeyOf().journey({ branch, follow: { countryCode: 'JP', from: 2 } }).filter).toEqual({
      ...{ branch, follow: null },
    })
  })

  it('test_a_country_keeps_its_place_in_every_filter', () => {
    expect(journeyOf().journey(follow('ES', 4)).countryCodes).toEqual(['MX', 'ES', 'PT'])
    // Along this line Spain and Portugal have as many as Mexico.
    const through = { branch: 'mothersFather' as const, follow: null }
    expect(journeyOf().journey(through).countryCodes).toEqual(['MX', 'ES', 'PT'])
  })

  it('test_the_persons_of_a_country_are_those_of_the_step_and_the_filter', () => {
    const journey = journeyOf()
    const ask = (filter: JourneyFilter, page = 0) =>
      journey.persons(filter, { generation: 3, countryCode: 'MX', page })

    expect(ask(WHOLE_JOURNEY).rows.map(({ id, place }) => [id, place])).toEqual([
      ...[
        ['ffm', { name: 'Quarzel mx1', doubtful: false }],
        ['fmf', { name: 'Quarzel mx1', doubtful: false }],
      ],
    ])
    expect(ask({ branch: 'fathersFather', follow: null })).toMatchObject({ total: 1 })
    expect(ask(WHOLE_JOURNEY, 1)).toEqual({ total: 2, rows: [] })
  })

  it('test_a_corrected_birth_counts_in_its_country_in_the_rows_and_the_news', () => {
    // Somebody written in Spain and somebody written in France, both located in Georgia.
    const tree = correctedJourney('GE')
    expect(lines(WHOLE_JOURNEY, tree)[2]).toBe('4/8 1900: GE 2,MX 2')
    const { rows, news, countryCodes } = journeyOf(tree).journey(WHOLE_JOURNEY)

    expect(rows[2].located).toBe(4)
    expect(countryCodes).toContain('GE')
    expect(news[2]).toEqual([{ kind: 'appear', countryCodes: ['GE'] }])
    // Spain is met one step later than it was written.
    expect(news[3]).toContainEqual({ kind: 'appear', countryCodes: ['ES'] })
    expect(journeyOf(tree).journey(follow('GE', 3)).rows[2].countries).toEqual([
      { countryCode: 'GE', count: 2 },
    ])
  })

  it('test_a_corrected_birth_has_no_dot_nor_line_and_is_counted_as_without_a_point', () => {
    const { dots, routes, crossings, withoutPoint } = journeyOf(correctedJourney('GE')).step(
      WHOLE_JOURNEY,
      3
    )
    expect(dots.map(({ countryCode, count }) => [countryCode, count])).toEqual([['MX', 2]])
    expect(withoutPoint).toBe(2)
    // They are still two children born in another country.
    expect([crossings, routes]).toEqual([2, []])
  })

  it('test_a_doubted_birth_is_place_unknown_on_the_journey', () => {
    const doubted = journeyOf(correctedJourney(null))
    const [, , row] = doubted.journey(WHOLE_JOURNEY).rows

    expect([row.known, row.located]).toEqual([4, 2])
    expect(doubted.step(WHOLE_JOURNEY, 3).withoutPoint).toBe(0)
  })

  it('test_the_persons_of_a_corrected_country_say_who_put_them_there', () => {
    const asked = { generation: 3, countryCode: 'GE', page: 0 }
    const { total, rows } = journeyOf(correctedJourney('GE')).persons(WHOLE_JOURNEY, asked)

    expect(total).toBe(2)
    expect(rows.map(({ id, place }) => [id, place])).toEqual([
      ...[
        ['fff', { name: 'Quarzel es1', doubtful: false, locatedIn: 'GE' }],
        ['mff', { name: 'Quarzel fr?', doubtful: false, locatedIn: 'GE' }],
      ],
    ])
  })

  it.each(['name_only', 'hidden'] as const)(
    'test_the_living_look_like_anybody_without_a_place: %s',
    (policy) => {
      const tree = journeyingFamily()
      const withLiving = (living: boolean) =>
        redactLiving(
          {
            ...tree,
            persons: tree.persons.map((person) =>
              ['root', 'dad'].includes(person.id)
                ? { ...person, ...(living ? { living } : { birth: null, death: null }) }
                : person
            ),
          },
          policy
        )
      const all = (living: boolean) => {
        const journey = journeyOf(withLiving(living))
        return [journey.journey(WHOLE_JOURNEY), journey.step(WHOLE_JOURNEY, 1)]
      }
      expect(all(true)).toEqual(all(false))
    }
  )

  it.each(['full', 'name_only', 'hidden'] as const)(
    'test_the_living_without_dates_and_the_dead_without_dates_are_the_same: %s',
    (policy) => {
      // The dated child of the grandmother dates nobody.
      const withGrandmother = (living: boolean) =>
        redactLiving(
          smallTree({
            root: { father: 'dad', born: 1990 },
            dad: { mother: 'grandma', born: 1960, died: 2001 },
            grandma: { living },
          }),
          policy
        )
      expect(lines(WHOLE_JOURNEY, withGrandmother(true))).toEqual(['1/2 1960: ', '1/4 undefined: '])
      expect(journeyOf(withGrandmother(true)).journey(WHOLE_JOURNEY)).toEqual(
        journeyOf(withGrandmother(false)).journey(WHOLE_JOURNEY)
      )
    }
  )

  it('test_no_typical_year_comes_from_the_living', () => {
    const tree = smallTree({
      root: { father: 'dad', mother: 'mum' },
      dad: { living: true, born: 1961 },
      mum: { living: true, born: 1965 },
    })
    expect(lines(WHOLE_JOURNEY, tree)).toEqual(['2/2 undefined: '])
  })

  it('test_a_step_reads_the_table_that_is_already_there', () => {
    const journey = journeyOf()
    const table = journey.journey(follow('ES', 4))
    journey.step(follow('ES', 4), 5)
    journey.persons(follow('ES', 4), { generation: 4, countryCode: 'ES', page: 0 })

    expect(journey.journey(follow('ES', 4))).toBe(table)
    expect(journey.journey(WHOLE_JOURNEY)).toBe(journey.journey(WHOLE_JOURNEY))
  })

  it('test_the_journey_of_35000_persons_stays_within_its_budget', () => {
    const tree = annotateTree(
      syntheticTree({
        ...{ seed: 5, personCount: 35_000, depth: 24, spineLength: 270, placeCount: 2000 },
        ...{ collapseRate: 0.2, siblingRate: 0, realShape: true, twoSurnames: true },
      })
    )
    const viewerId = tree.graph.persons[0].id
    const known = new ViewerJourney(tree, viewerId)
    const { rows } = known.journey(WHOLE_JOURNEY)
    const largest = rows.reduce((a, b) => (b.known > a.known ? b : a)).generation
    const times = cpuMsInTurns(BUDGET_ROUNDS, () => ({
      table: () => new ViewerJourney(tree, viewerId).journey(WHOLE_JOURNEY),
      step: () => known.step(WHOLE_JOURNEY, largest),
    }))
    const rounds = (all: number[]) => `rounds of ${all.map((ms) => ms.toFixed(1)).join(', ')} ms`

    expect(rows.length).toBeGreaterThan(250)
    expect(rows.reduce((sum, row) => sum + row.known, 0)).toBeGreaterThan(30_000)
    expect(times.table[0], rounds(times.table)).toBeLessThan(TABLE_BUDGET_MS)
    expect(times.step[0], rounds(times.step)).toBeLessThan(STEP_BUDGET_MS)
  }, 60_000)
})

/** The cheapest counts: on a busy machine a few rounds can all fall on a slow core. */
const BUDGET_ROUNDS = 15
/** Processor time in the worker: 14 ms and 1.3 ms on a laptop. CI is three times slower. */
const TABLE_BUDGET_MS = 80
const STEP_BUDGET_MS = 12
