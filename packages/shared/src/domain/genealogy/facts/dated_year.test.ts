import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { datedYear } from './dated_year.ts'

const on = (formal: string | null, year: number | null) => ({
  year,
  formal,
  original: null,
  placeId: null,
})
const yearOf = (person: Parameters<typeof smallTree>[0][string]) =>
  datedYear(buildTreeGraph(smallTree({ person })), 0)

test('test_the_birth_goes_before_the_death', () => {
  assert.deepEqual(yearOf({ born: 1650, died: 1700 }), { year: 1650, isEstimate: false })
  assert.deepEqual(yearOf({ born: on(null, null), died: 1700 }), { year: 1700, isEstimate: false })
})

test('test_a_date_written_as_approximate_is_an_estimate', () => {
  assert.deepEqual(yearOf({ born: on('A+1650', 1650) }), { year: 1650, isEstimate: true })
  assert.deepEqual(yearOf({ born: on('+1650', 1650) }), { year: 1650, isEstimate: false })
})

test('test_a_person_without_dates_has_no_dated_year', () => {
  assert.equal(yearOf({}), null)
})
