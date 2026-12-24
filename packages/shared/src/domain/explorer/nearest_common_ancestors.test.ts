import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { buildTreeGraph } from '../genealogy/tree_graph.ts'
import { descendantGenerations } from './descendant_generations.ts'
import { nearestCommonAncestors } from './nearest_common_ancestors.ts'

const graph = buildTreeGraph(
  smallTree({
    ada: { father: 'bo', mother: 'cy' },
    dot: { father: 'bo', mother: 'cy' },
    eli: { father: 'dot2' },
    dot2: { father: 'bo' },
    bo: { father: 'gil' },
    cy: {},
    far: {},
  })
)
const between = (first: string, second: string) =>
  nearestCommonAncestors(graph, first, second).map(({ row, fromFirst, fromSecond }) => [
    graph.persons[row].id,
    fromFirst,
    fromSecond,
  ])

test('test_siblings_meet_in_both_parents_and_not_in_a_grandparent', () => {
  assert.deepEqual(between('ada', 'dot').sort(), [
    ['bo', 1, 1],
    ['cy', 1, 1],
  ])
})

test('test_an_ancestor_is_the_common_one_with_their_descendant', () => {
  assert.deepEqual(between('ada', 'gil'), [['gil', 2, 0]])
  assert.deepEqual(between('gil', 'ada'), [['gil', 0, 2]])
})

test('test_an_uncle_and_a_nephew_meet_at_different_distances', () => {
  assert.deepEqual(between('ada', 'eli'), [['bo', 1, 2]])
})

test('test_strangers_have_nobody_in_common', () => {
  assert.deepEqual(between('ada', 'far'), [])
})

test('test_descendants_come_with_their_generation_down', () => {
  const generations = Array.from(descendantGenerations(graph, 'gil'), ([row, generation]) => [
    graph.persons[row].id,
    generation,
  ])
  assert.deepEqual(generations[0], ['gil', 0])
  assert.deepEqual(Object.fromEntries(generations), {
    ...{ gil: 0, bo: 1, ada: 2, dot: 2, dot2: 2, eli: 3 },
  })
})
