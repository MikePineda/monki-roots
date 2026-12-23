import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { mostCommonOccupation } from './most_common_occupation.ts'

/** The viewer, a lamp poet, and a line of ancestors with these occupations. */
const factOf = (lists: string[][], living = false) => {
  const persons = Object.fromEntries(
    [['Lamp poet'], ...lists].map((occupations, index) => [
      `p${index}`,
      { father: `p${index + 1}`, occupations, living: living && index > 0 },
    ])
  )
  return mostCommonOccupation(buildTreeGraph(smallTree(persons)), 'p0')
}

test('test_the_occupation_most_ancestors_had', () => {
  assert.deepEqual(
    factOf([['Fog merchant', 'fog merchant'], ['Cloud tamer'], ['cloud  tamer'], ['Cloud tamer']]),
    { kind: 'most_common_occupation', occupation: 'Cloud tamer', count: 3 }
  )
})

test('test_among_equals_the_first_in_alphabetical_order_wins', () => {
  const fact = factOf([['Moon polisher'], ['Fog merchant'], ['Fog merchant'], ['Moon polisher']])
  assert.equal(fact?.occupation, 'Fog merchant')
})

test('test_the_living_do_not_count', () => {
  assert.equal(factOf([['Cloud tamer'], ['Cloud tamer']], true), null)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf([]), null)
  assert.equal(factOf([['Lamp poet'], ['Cloud tamer']]), null)
})
