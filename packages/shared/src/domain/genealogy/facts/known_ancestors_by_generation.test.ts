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
    lastComplete: { generation: 1, known: 2, expected: 2 },
    firstSparse: { generation: 2, known: 1, expected: 4 },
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
    known: 4,
    expected: 4,
  })
})

test('test_the_scan_ends_at_generation_50', () => {
  // Everybody's parents are the next two, so every position is filled.
  const id = (n: number) => `n${n}`
  const chain = Array.from({ length: 200 }, (_, n) => [
    n === 0 ? 'me' : id(n),
    { father: id(n + 1), mother: id(n + 2) },
  ])
  assert.deepEqual(factOf(Object.fromEntries(chain)), {
    kind: 'known_ancestors_by_generation',
    lastComplete: { generation: 50, known: 2 ** 50, expected: 2 ** 50 },
    firstSparse: null,
  })
})

test('test_the_living_count_and_are_not_named', () => {
  const fact = factOf({ me: { father: 'Alive', mother: 'mum' }, Alive: { living: true } })
  assert.equal(fact?.lastComplete?.known, 2)
  assert.doesNotMatch(String(Object.values(fact!.lastComplete!)), /Alive/)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf({ me: {} }), null)
  assert.equal(factOf({ me: { father: 'dad' } }), null)
})
