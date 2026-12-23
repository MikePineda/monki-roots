import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { ancestorsReachedBySeveralPaths } from './ancestors_reached_by_several_paths.ts'

const cousins = (founderIsLiving: boolean) =>
  buildTreeGraph(
    smallTree({
      me: { father: 'a', mother: 'b' },
      a: { father: 'c' },
      b: { mother: 'd' },
      c: { father: 'founder' },
      d: { father: 'founder' },
      founder: { father: 'older', givenName: 'Quimbo', living: founderIsLiving },
    })
  )

test('test_repeated_ancestors_are_counted_once_each', () => {
  assert.deepEqual(ancestorsReachedBySeveralPaths(cousins(false), 'me'), {
    kind: 'ancestors_reached_by_several_paths',
    count: 2,
    person: { id: 'founder', name: 'Quimbo' },
    pathCount: 2n,
  })
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(ancestorsReachedBySeveralPaths(cousins(false), 'a'), null)
  assert.equal(ancestorsReachedBySeveralPaths(cousins(true), 'me'), null)
})
