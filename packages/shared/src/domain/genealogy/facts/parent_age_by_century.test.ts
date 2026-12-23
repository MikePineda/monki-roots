import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { parentAgeByCentury } from './parent_age_by_century.ts'

/** A father born in 1770 with children in the years given; the first one is the viewer. */
const family = (years: number[], living = false) => {
  const persons: Record<string, SmallTreePerson> = {}
  for (const [index, year] of years.entries()) {
    persons[`c${index}`] = { father: 'dad', living, born: smallEvent(`+${year}`) }
  }
  persons.dad = { born: smallEvent('+1770') }
  return parentAgeByCentury(buildTreeGraph(smallTree(persons)), 'c0')
}

test('test_the_average_age_is_told_for_each_century_earliest_first', () => {
  const later = [1801, 1802, 1803, 1804, 1805]
  const earlier = [1790, 1790, 1790, 1790, 1800]
  assert.deepEqual(family([...later, ...earlier]), {
    kind: 'parent_age_by_century',
    centuries: [
      { century: 18, averageAge: 22, births: 5 },
      { century: 19, averageAge: 33, births: 5 },
    ],
  })
})

test('test_centuries_with_the_same_average_are_both_told', () => {
  const fact = family([1799, 1799, 1799, 1799, 1799, 1801, 1801, 1801, 1801, 1801])
  assert.deepEqual(
    fact?.centuries.map(({ century }) => century),
    [18, 19]
  )
})

test('test_a_century_with_few_births_is_left_out', () => {
  assert.equal(family([1801, 1802, 1803, 1804]), null)
  assert.equal(family([1801, 1802, 1803, 1804, 1790])?.centuries, undefined)
})

test('test_living_children_do_not_count', () => {
  assert.equal(family([1801, 1802, 1803, 1804, 1805], true), null)
})
