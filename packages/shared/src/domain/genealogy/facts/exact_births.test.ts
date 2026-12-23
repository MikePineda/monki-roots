import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { exactBirths } from './exact_births.ts'

test('test_each_birth_is_read_once_and_only_exact_ones_are_told', () => {
  const graph = buildTreeGraph(
    smallTree({ me: { born: smallEvent('+1800-02-03') }, about: { born: smallEvent('A+1800') } })
  )
  const birth = exactBirths(graph)(0)

  assert.deepEqual(birth, { year: 1800, month: 2, day: 3 })
  assert.equal(exactBirths(graph)(0), birth)
  assert.equal(exactBirths(graph)(1), null)
})
