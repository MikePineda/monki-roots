import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { mostRepeatedAncestor, pedigreeCollapse } from './pedigree_collapse.ts'
import { syntheticTree } from '../../testing/synthetic_tree.ts'
import { buildTreeGraph } from './tree_graph.ts'

const graph = buildTreeGraph(
  smallTree({
    me: { father: 'dad', mother: 'mum' },
    dad: { father: 'ff', mother: 'fm' },
    mum: { father: 'mf', mother: 'mm' },
    ff: { father: 'x', mother: 'y' },
    fm: { father: 'x' },
    mf: { father: 'x', mother: 'y' },
  })
)

test('test_repeated_ancestors_come_with_their_path_count_most_paths_first', () => {
  assert.deepEqual(pedigreeCollapse(graph, 'me').repeatedAncestors, [
    { personId: 'x', pathCount: 3n },
    { personId: 'y', pathCount: 2n },
  ])
})

test('test_each_generation_compares_possible_and_filled_positions_with_distinct_persons', () => {
  assert.deepEqual(pedigreeCollapse(graph, 'me').generations, [
    { generation: 0, possiblePositions: 1n, filledPositions: 1n, distinctPersons: 1 },
    { generation: 1, possiblePositions: 2n, filledPositions: 2n, distinctPersons: 2 },
    { generation: 2, possiblePositions: 4n, filledPositions: 4n, distinctPersons: 4 },
    { generation: 3, possiblePositions: 8n, filledPositions: 5n, distinctPersons: 2 },
  ])
})

test('test_the_most_repeated_ancestor_is_the_first_of_the_list', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const tree = syntheticTree({ seed, personCount: 120, collapseRate: (seed % 5) / 10 })
    const treeGraph = buildTreeGraph(tree)
    const { repeatedAncestors } = pedigreeCollapse(treeGraph, tree.rootPersonId)
    const expected =
      repeatedAncestors.length === 0
        ? null
        : { ...repeatedAncestors[0], repeatedAncestors: repeatedAncestors.length }
    assert.deepEqual(mostRepeatedAncestor(treeGraph, tree.rootPersonId), expected)
  }
})
