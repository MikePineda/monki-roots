import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import {
  ancestorBranches,
  countAncestorPaths,
  exampleAncestorPaths,
  GRANDPARENT_BRANCH,
} from './ancestor_paths.ts'
import { buildTreeGraph } from './tree_graph.ts'

/** All four grandparents are children of the same x. */
const fourPaths = buildTreeGraph(
  smallTree({
    me: { father: 'dad', mother: 'mum' },
    dad: { father: 'ff', mother: 'fm' },
    mum: { father: 'mf', mother: 'mm' },
    ff: { father: 'x' },
    fm: { father: 'x' },
    mf: { father: 'x' },
    mm: { father: 'x' },
  })
)

/** Two brothers and sisters marry in every generation: paths double each time. */
function doublingTree(generations: number) {
  const described: Record<string, SmallTreePerson> = {}
  for (let at = 0; at < generations; at++) {
    const parents = { father: `m${at + 1}`, mother: `w${at + 1}` }
    if (at === 0) described.me = parents
    else {
      described[`m${at}`] = parents
      described[`w${at}`] = parents
    }
  }
  return buildTreeGraph(smallTree(described))
}

test('test_an_ancestor_reached_by_four_paths_is_counted_once_with_four_paths', () => {
  const counts = countAncestorPaths(fourPaths, 'me')
  assert.equal(counts.size, 8)
  assert.equal(counts.get('x'), 4n)
  assert.equal(counts.get('dad'), 1n)
})

test('test_the_root_has_one_path_to_itself', () => {
  assert.equal(countAncestorPaths(fourPaths, 'me').get('me'), 1n)
})

test('test_path_counts_beyond_a_double_stay_exact', () => {
  assert.equal(countAncestorPaths(doublingTree(200), 'me').get('m200'), 2n ** 199n)
})

test('test_example_paths_come_shortest_first', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'dad', mother: 'mum' },
      dad: { mother: 'gran' },
      gran: { father: 'x' },
      mum: { father: 'x' },
    })
  )
  assert.deepEqual(exampleAncestorPaths(graph, 'me', 'x', 5), [
    ['me', 'mum', 'x'],
    ['me', 'dad', 'gran', 'x'],
  ])
})

test('test_example_paths_are_capped_even_when_there_are_astronomically_many', () => {
  const paths = exampleAncestorPaths(doublingTree(200), 'me', 'm200', 3)
  assert.equal(paths.length, 3)
  assert.equal(new Set(paths.map((path) => path.join())).size, 3)
  for (const path of paths) assert.equal(path.length, 201)
})

test('test_example_paths_to_somebody_who_is_not_an_ancestor_are_empty', () => {
  const graph = buildTreeGraph(smallTree({ me: { father: 'dad' }, sis: { father: 'dad' } }))
  assert.deepEqual(exampleAncestorPaths(graph, 'me', 'sis', 3), [])
  assert.deepEqual(exampleAncestorPaths(graph, 'me', 'dad', 0), [])
})

test('test_each_ancestor_knows_the_grandparents_it_descends_through', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'dad', mother: 'mum' },
      dad: { father: 'ff', mother: 'fm' },
      mum: { father: 'mf', mother: 'mm' },
      ff: { father: 'only' },
      fm: { father: 'shared' },
      mm: { father: 'shared' },
    })
  )
  const branches = ancestorBranches(graph, 'me')
  assert.equal(branches.get('ff'), GRANDPARENT_BRANCH.fathersFather)
  assert.equal(branches.get('fm'), GRANDPARENT_BRANCH.fathersMother)
  assert.equal(branches.get('mf'), GRANDPARENT_BRANCH.mothersFather)
  assert.equal(branches.get('mm'), GRANDPARENT_BRANCH.mothersMother)
  assert.equal(branches.get('only'), GRANDPARENT_BRANCH.fathersFather)
  assert.equal(
    branches.get('shared'),
    GRANDPARENT_BRANCH.fathersMother | GRANDPARENT_BRANCH.mothersMother
  )
})

test('test_the_root_and_the_parents_belong_to_no_grandparent_branch', () => {
  const branches = ancestorBranches(fourPaths, 'me')
  assert.equal(branches.get('me'), 0)
  assert.equal(branches.get('dad'), 0)
})
