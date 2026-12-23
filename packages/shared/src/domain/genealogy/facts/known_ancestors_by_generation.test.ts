import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { knownAncestorsByGeneration } from './known_ancestors_by_generation.ts'

const factOf = (persons: Record<string, SmallTreePerson>) =>
  knownAncestorsByGeneration(buildTreeGraph(smallTree(persons)), 'me')
const parents = { me: { father: 'dad', mother: 'mum' } }

test('test_the_last_complete_and_the_first_sparse_generation_are_told', () => {
  const fact = factOf({ ...parents, dad: { father: 'a' }, a: { father: 'b' } })
  assert.deepEqual(fact, {
    kind: 'known_ancestors_by_generation',
    lastComplete: { generation: 1, known: 2n, expected: 2n },
    firstSparse: { generation: 2, known: 1n, expected: 4n },
  })
})

test('test_exactly_half_is_not_sparse', () => {
  const fact = factOf({ ...parents, dad: { father: 'a', mother: 'b' } })
  assert.deepEqual([fact?.lastComplete?.generation, fact?.firstSparse], [1, null])
})

test('test_somebody_reached_by_two_paths_fills_two_positions', () => {
  const both = { father: 'a', mother: 'b' }
  assert.deepEqual(factOf({ ...parents, dad: both, mum: both })?.lastComplete, {
    generation: 2,
    known: 4n,
    expected: 4n,
  })
})

test('test_the_living_count_and_are_not_named', () => {
  const fact = factOf({ me: { father: 'Alive', mother: 'mum' }, Alive: { living: true } })
  assert.equal(fact?.lastComplete?.known, 2n)
  assert.doesNotMatch(String(Object.values(fact!.lastComplete!)), /Alive/)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf({ me: {} }), null)
  assert.equal(factOf({ me: { father: 'dad' } }), null)
})
