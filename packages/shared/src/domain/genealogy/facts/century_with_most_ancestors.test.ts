import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { centuryWithMostAncestors } from './century_with_most_ancestors.ts'

/** The viewer and a line of ancestors born in these years. */
const factOf = (years: number[], living = false) => {
  const persons = Object.fromEntries(
    [1850, ...years].map((born, index) => [
      `p${index}`,
      { father: `p${index + 1}`, born, living: living && index > 0 },
    ])
  )
  return centuryWithMostAncestors(buildTreeGraph(smallTree(persons)), 'p0')
}

test('test_the_century_in_which_most_ancestors_were_born', () => {
  assert.deepEqual(factOf([1820, 1800, 1790, 1701, 1700, -20]), {
    kind: 'century_with_most_ancestors',
    century: 18,
    count: 3,
    datedAncestors: 6,
  })
})

test('test_among_equals_the_earliest_century_wins', () => {
  assert.equal(factOf([1820, 1810, 1790, 1780, -10, -20])?.century, -1)
})

test('test_the_living_do_not_count', () => {
  assert.equal(factOf([1820, 1810], true), null)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf([]), null)
  assert.equal(factOf([1820, 1790]), null)
})
