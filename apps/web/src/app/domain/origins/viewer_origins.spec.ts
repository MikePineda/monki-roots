import { syntheticTree } from '@monkiroots/shared/testing'
import { travellingFamily } from '../../../testing/travelling-family'
import { annotateTree } from '../tree/annotated_tree'
import { BIRTH_PAGE } from './birth_page_size'
import { bornInAll } from './origin_counts'
import { ViewerOrigins } from './viewer_origins'

const family = annotateTree(travellingFamily())
const origins = new ViewerOrigins(family, 'root')

const counts = (century: number | null) => {
  const { whole, centuries } = origins.summary()
  const period = century === null ? whole : centuries.find((one) => one.century === century)!
  return period.countries.map(
    ({ countryCode, certain, approximate }) => `${countryCode} ${certain} ${approximate}`
  )
}

describe('ViewerOrigins', () => {
  it('test_every_century_has_its_own_countries', () => {
    const { centuries } = origins.summary()

    expect(centuries.map(({ century }) => century)).toEqual([19, 20])
    expect(counts(null)).toEqual(['MX 4 0', 'ES 3 0', 'FR 0 1', 'MA 1 0', 'MT 1 0', 'VA 1 0'])
    expect(counts(19)).toEqual(['ES 2 0', 'FR 0 1', 'MA 1 0', 'MT 1 0', 'MX 1 0', 'VA 1 0'])
    expect(counts(20)).toEqual(['MX 3 0'])
  })

  it('test_the_moves_of_a_century_are_those_of_the_children_born_in_it', () => {
    const { whole, centuries } = origins.summary()
    const said = (moves: typeof whole.moves) =>
      moves.map(({ from, to, count }) => `${from} ${to} ${count}`)

    expect(said(centuries[0].moves)).toEqual(['MA ES 1', 'MT MX 1', 'VA ES 1'])
    expect(said(centuries[1].moves)).toEqual(['ES MX 2'])
    expect(whole.moves[0]).toEqual({ from: 'ES', to: 'MX', count: 2 })
  })

  it('test_who_has_no_country_and_what_is_too_broad_is_counted', () => {
    const { whole, centuries, undated, unplaced } = origins.summary()

    // `nobodyKnows` has no place, and `wanderer` one that several countries share.
    expect([whole.unknown, whole.tooBroadPlaces]).toEqual([2, 1])
    expect(centuries.map(({ unknown }) => unknown)).toEqual([2, 0])
    expect(unplaced).toBe(1)
    expect(undated).toBe(1)
  })

  it('test_those_born_in_a_country_come_nearest_first', () => {
    const { rows, total } = origins.bornIn('ES', null, 0)

    expect(total).toBe(3)
    expect(rows.map(({ id, generation }) => `${id} ${generation}`)).toEqual([
      ...['mumsDad 2', 'spaniard 3', 'undated 5'],
    ])
    expect(rows[0]).toMatchObject({
      year: { year: 1890, isEstimate: false },
      place: { name: 'Vexmouth, España', doubtful: false },
      kinship: { es: 'abuelo' },
      approximate: false,
      legendary: false,
    })
    expect(rows[2].year).toBeNull()
    expect(origins.bornIn('ES', 19, 0).total).toBe(2)
    expect(origins.bornIn('FR', 19, 0).rows[0].approximate).toBe(true)
    expect(origins.bornIn('MX', 18, 0)).toMatchObject({ total: 0, rows: [] })
  })

  it('test_the_origins_are_those_of_the_viewer', () => {
    const mum = new ViewerOrigins(family, 'mum')

    expect(mum.summary().whole.countries.map(({ countryCode }) => countryCode)).toEqual([
      ...['ES', 'FR', 'MA', 'VA'],
    ])
  })

  it('test_the_country_of_the_viewer_is_told_only_when_it_is_certain', () => {
    const country = (id: string) => new ViewerOrigins(family, id).summary().viewerCountry

    expect(['mum', 'guessed', 'root', 'wanderer'].map(country)).toEqual(['MX', null, null, null])
  })

  it('test_a_large_tree_is_read_in_pages_that_add_up', () => {
    const tree = syntheticTree({ personCount: 3000, realShape: true, spineLength: 0 })
    const large = new ViewerOrigins(annotateTree(tree), tree.rootPersonId)
    const { whole, centuries, undated } = large.summary()
    const [first] = whole.countries
    const ids: string[] = []
    for (let page = 0; ids.length === page * BIRTH_PAGE; page++) {
      ids.push(...large.bornIn(first.countryCode, null, page).rows.map(({ id }) => id))
    }

    expect(new Set(ids).size).toBe(first.certain + first.approximate)
    const dated = centuries.reduce((sum, { countries }) => sum + bornInAll(countries), 0)
    expect(dated + undated).toBe(bornInAll(whole.countries))
  })

  it('test_a_tree_without_places_has_nothing_to_draw', () => {
    const tree = travellingFamily()
    tree.places = []
    const { whole, centuries } = new ViewerOrigins(annotateTree(tree), 'root').summary()

    expect([whole.countries, whole.moves, centuries]).toEqual([[], [], []])
    expect(whole.unknown).toBe(13)
  })
})
