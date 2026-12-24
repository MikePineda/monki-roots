import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { farthestBirthplace } from './farthest_birthplace.ts'

/** The viewer, then a line of ancestors, born on the equator at these longitudes. */
const factOf = (longitudes: (number | null)[], living = false) => {
  const persons = Object.fromEntries(
    longitudes.map((_, index) => [
      `p${index}`,
      {
        father: `p${index + 1}`,
        born: smallEvent(null, `place${index}`),
        living: living && index > 0,
      },
    ])
  )
  const places = longitudes.map((lng, index) => ({
    ...{ id: `place${index}`, name: '', countryCode: null, lng },
    lat: lng === null ? null : 0,
  }))
  return farthestBirthplace(buildTreeGraph(smallTree(persons, { places })), 'p0')
}

test('test_the_ancestor_born_farthest_from_the_viewer', () => {
  const fact = factOf([170, 160, -100, null, 175])
  assert.deepEqual([fact?.kind, fact?.person.id], ['farthest_birthplace', 'p2'])
  assert.ok(Math.abs(fact!.kilometres - 10007.5) < 1)
})

test('test_among_equals_the_smallest_id_wins', () => {
  assert.equal(factOf([0, 10, 10])?.person.id, 'p1')
})

test('test_a_living_ancestor_is_not_told', () => {
  assert.equal(factOf([0, 10], true), null)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf([null, 10]), null)
  assert.equal(factOf([0, null]), null)
  // Everybody was born in one place.
  assert.equal(factOf([10, 10]), null)
})

test('test_a_birthplace_out_of_its_time_is_at_no_distance', () => {
  const place = (id: string, countryCode: string, lng: number) => ({
    ...{ id, name: id, countryCode, lat: 0, lng },
  })
  const born = (year: number, placeId: string) => ({ ...smallEvent(null, placeId), year })
  const farthest = (viewerYear: number) =>
    farthestBirthplace(
      buildTreeGraph(
        smallTree(
          {
            me: { father: 'dad', born: born(viewerYear, 'home') },
            dad: { father: 'old', born: born(1900, 'near') },
            old: { father: 'recent', born: born(500, 'far') },
            recent: { born: born(1880, 'nearer') },
          },
          {
            places: [
              ...[place('home', 'BR', -50), place('near', 'IT', 10)],
              ...[place('far', 'NZ', 170), place('nearer', 'IT', 0)],
            ],
          }
        )
      ),
      'me'
    )

  assert.equal(farthest(1990)?.person.id, 'dad')
  // The viewer's own place is judged too.
  assert.equal(farthest(500), null)
})

test('test_a_point_out_of_its_time_is_at_no_distance_without_a_country', () => {
  const born = (year: number, placeId: string) => ({ ...smallEvent(null, placeId), year })
  const farthest = (year: number) =>
    farthestBirthplace(
      buildTreeGraph(
        smallTree(
          { me: { father: 'dad', born: born(1950, 'home') }, dad: { born: born(year, 'far') } },
          {
            places: [
              { id: 'home', name: 'Vexmouth', countryCode: 'IT', lat: 42, lng: 12 },
              { id: 'far', name: 'Zandrobar', countryCode: null, lat: -10, lng: -50 },
            ],
          }
        )
      ),
      'me'
    )

  assert.equal(farthest(500), null)
  assert.equal(farthest(1900)?.person.id, 'dad')
})
