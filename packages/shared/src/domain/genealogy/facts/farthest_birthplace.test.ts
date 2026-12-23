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
