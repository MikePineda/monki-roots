import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import { ageAtDeath, isAliveInYear, parentAgesAtBirth, yearsBetween } from './lifespan.ts'
import { bestKnownYear } from './known_year.ts'
import { buildTreeGraph } from './tree_graph.ts'

const person = (described: SmallTreePerson) => smallTree({ me: described }).persons[0]

test('test_from_one_bce_to_one_ce_is_one_year', () => {
  assert.equal(yearsBetween(-1, 1), 1)
  assert.equal(yearsBetween(-50, -10), 40)
  assert.equal(yearsBetween(1700, 1750), 50)
})

test('test_the_best_known_year_is_the_birth_and_else_the_death', () => {
  assert.equal(bestKnownYear(person({ born: 1700, died: 1750 })), 1700)
  assert.equal(bestKnownYear(person({ died: 1750 })), 1750)
  assert.equal(bestKnownYear(person({})), null)
})

test('test_age_at_death_crosses_the_era', () => {
  assert.equal(ageAtDeath(person({ born: 1700, died: 1750 })), 50)
  assert.equal(ageAtDeath(person({ born: -30, died: 20 })), 49)
})

test('test_age_at_death_is_unknown_without_both_years_or_when_they_contradict', () => {
  assert.equal(ageAtDeath(person({ born: 1700 })), null)
  assert.equal(ageAtDeath(person({ died: 1700 })), null)
  assert.equal(ageAtDeath(person({ born: 1700, died: 1690 })), null)
})

test('test_the_age_of_each_parent_at_a_birth_tolerates_missing_years', () => {
  const graph = buildTreeGraph(
    smallTree({ me: { born: 10, father: 'dad', mother: 'mum' }, dad: { born: -20 }, mum: {} })
  )
  assert.deepEqual(parentAgesAtBirth(graph, 'me'), { father: 29, mother: null })
  assert.deepEqual(parentAgesAtBirth(graph, 'dad'), { father: null, mother: null })
})

test('test_a_person_is_alive_from_the_birth_year_to_the_death_year', () => {
  const known = person({ born: -10, died: 30 })
  assert.deepEqual(
    [-11, -10, 5, 30, 31].map((year) => isAliveInYear(known, year)),
    [false, true, true, true, false]
  )
})

test('test_nobody_is_alive_in_the_year_zero', () => {
  assert.equal(isAliveInYear(person({ born: -10, died: 30 }), 0), false)
})

test('test_a_living_person_is_alive_in_every_year_since_birth', () => {
  assert.equal(isAliveInYear(person({ born: 1950, living: true }), 1949), false)
  assert.equal(isAliveInYear(person({ born: 1950, living: true }), 1990), true)
  assert.equal(isAliveInYear(person({ living: true }), 1990), null)
})

test('test_with_one_missing_year_being_alive_is_unknown_within_a_long_life', () => {
  const noDeath = person({ born: 1700 })
  assert.deepEqual(
    [1699, 1700, 1750, 1821].map((year) => isAliveInYear(noDeath, year)),
    [false, true, null, false]
  )
  const noBirth = person({ died: 1800 })
  assert.deepEqual(
    [1679, 1750, 1800, 1801].map((year) => isAliveInYear(noBirth, year)),
    [false, null, true, false]
  )
  assert.equal(isAliveInYear(person({}), 1750), null)
})
