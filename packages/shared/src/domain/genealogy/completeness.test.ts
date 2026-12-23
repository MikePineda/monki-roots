import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { GRANDPARENT_BRANCH } from './ancestor_paths.ts'
import { completeness } from './completeness.ts'
import { buildTreeGraph } from './tree_graph.ts'

const graph = buildTreeGraph(
  smallTree({
    me: { father: 'dad', mother: 'mum' },
    dad: { father: 'x' },
    mum: { father: 'mf', mother: 'mm' },
    mf: { mother: 'x' },
  })
)

test('test_each_generation_counts_distinct_known_ancestors_against_the_expected', () => {
  assert.deepEqual(completeness(graph, 'me').generations, [
    { generation: 0, knownAncestors: 1, expectedAncestors: 1n },
    { generation: 1, knownAncestors: 2, expectedAncestors: 2n },
    { generation: 2, knownAncestors: 3, expectedAncestors: 4n },
    { generation: 3, knownAncestors: 1, expectedAncestors: 8n },
  ])
})

test('test_the_ends_say_what_is_missing_in_which_generation_and_branch', () => {
  const { fathersFather, mothersFather, mothersMother } = GRANDPARENT_BRANCH
  const at = (min: number, max = min) => ({ min, max })
  assert.deepEqual(completeness(graph, 'me').ends, [
    { personId: 'dad', missing: 'mother', generation: at(1), branches: 0 },
    { personId: 'mf', missing: 'father', generation: at(2), branches: mothersFather },
    { personId: 'mm', missing: 'both', generation: at(2), branches: mothersMother },
    {
      personId: 'x',
      missing: 'both',
      generation: at(2, 3),
      branches: fathersFather | mothersFather,
    },
  ])
})
