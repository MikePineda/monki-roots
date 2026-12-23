import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { ancestorGenerations } from './generations.ts'
import { buildTreeGraph } from './tree_graph.ts'

test('test_the_root_is_generation_zero_and_parents_generation_one', () => {
  const spans = ancestorGenerations(buildTreeGraph(smallTree({ me: { father: 'dad' } })), 'me')
  assert.deepEqual(spans.get('me'), { min: 0, max: 0 })
  assert.deepEqual(spans.get('dad'), { min: 1, max: 1 })
})

test('test_an_ancestor_reached_at_two_distances_has_a_minimum_and_a_maximum_generation', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'dad', mother: 'mum' },
      dad: { mother: 'x' },
      mum: { father: 'gramps' },
      gramps: { mother: 'x' },
      x: { mother: 'y' },
    })
  )
  const spans = ancestorGenerations(graph, 'me')
  assert.deepEqual(spans.get('x'), { min: 2, max: 3 })
  assert.deepEqual(spans.get('y'), { min: 3, max: 4 })
})

test('test_persons_who_are_not_ancestors_have_no_generation', () => {
  const graph = buildTreeGraph(smallTree({ me: { father: 'dad' }, sis: { father: 'dad' } }))
  assert.equal(ancestorGenerations(graph, 'me').has('sis'), false)
})
