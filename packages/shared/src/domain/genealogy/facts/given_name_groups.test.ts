import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { givenNameGroups } from './given_name_groups.ts'

test('test_deceased_ancestors_are_grouped_by_the_name_as_written', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'a', givenName: 'Quimbo' },
      a: { father: 'b', givenName: 'Quimbo' },
      b: { father: 'c', givenName: 'QUIMBO' },
      c: { father: 'd', givenName: 'Quimbo' },
      d: { givenName: 'Quimbo', living: true },
    })
  )
  const { names, counts, nameOf } = givenNameGroups(graph, 'me')

  assert.deepEqual(names, ['Quimbo', 'QUIMBO'])
  assert.deepEqual(counts, [2, 1])
  assert.deepEqual(
    ['me', 'a', 'b', 'c', 'd'].map((id) => nameOf[graph.indexById.get(id)!]),
    [-1, 0, 1, 0, -1]
  )
})
