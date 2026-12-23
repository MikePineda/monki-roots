import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildTreeGraph,
  decodeSnapshot,
  encodeCompactSnapshot,
  encodeSnapshot,
  treeStats,
} from '../index.ts'
import type { Person } from '../index.ts'
import { CpuBudget } from './cpu_budget.ts'
import { syntheticTree } from './synthetic_tree.ts'

const NOW = '2001-01-01T00:00:00.000Z'
const tree = syntheticTree({ realShape: true })
const { persons, places } = tree

/** About seven times what a laptop uses the first time, before anything is compiled. */
const DECODE_CPU_BUDGET_MS = 1000
const ENCODE_CPU_BUDGET_MS = 1500

function assertShare(count: number, share: number) {
  const found = count / persons.length
  assert.ok(Math.abs(found - share) < 0.02, `${found.toFixed(3)} is not ${share}`)
}

test('test_the_real_shape_has_the_proportions_of_a_large_import', () => {
  const having = (is: (person: Person) => boolean) => persons.filter(is).length
  assert.equal(persons.length, 23_285)
  assert.equal(new Set(persons.map(({ id }) => id)).size, persons.length)
  assertShare(
    having(({ titles }) => titles!.length > 0),
    0.26
  )
  assertShare(
    having(({ occupations }) => occupations!.length > 0),
    0.11
  )
  assertShare(
    having(({ otherNames }) => otherNames!.length > 0),
    0.44
  )
  assertShare(
    having(({ sourceCount }) => (sourceCount ?? 0) > 0),
    0.476
  )
  assert.equal(treeStats(buildTreeGraph(tree), tree.rootPersonId).deepestGeneration, 78)
})

test('test_the_real_shape_has_long_derived_place_ids_and_mostly_exact_dates', () => {
  const mean = (lengths: number[]) => lengths.reduce((sum, size) => sum + size, 0) / lengths.length
  assert.equal(places.length, 12_407)
  assert.equal(new Set(places.map(({ id }) => id)).size, places.length)
  assert.ok(Math.abs(mean(places.map(({ name }) => name.length)) - 42) < 5)
  assert.ok(Math.abs(mean(places.map(({ id }) => id.length)) - 88) < 10)
  assert.ok(places.filter(({ standardName }) => standardName !== null).length > places.length / 2)

  const events = persons.flatMap(({ birth, death }) => [birth, death]).filter((it) => it !== null)
  const about = events.filter(({ formal }) => formal?.startsWith('A')).length / events.length
  assert.ok(about > 0.07 && about < 0.15, String(about))
  // Every place is somebody's, as after an import.
  assert.ok(new Set(events.map(({ placeId }) => placeId)).size > places.length * 0.99)
})

test('test_the_real_shape_is_deterministic_and_changes_no_other_tree', () => {
  const options = { personCount: 300, placeCount: 100 }
  const shaped = syntheticTree({ ...options, realShape: true })
  assert.deepEqual(syntheticTree({ ...options, realShape: true }), shaped)
  assert.notDeepEqual(syntheticTree({ ...options, realShape: true, seed: 2 }), shaped)
  assert.deepEqual(syntheticTree({ ...options, realShape: false }), syntheticTree(options))
})

test('test_decoding_v2_stays_within_its_cpu_budget', (t) => {
  const text = JSON.stringify(encodeCompactSnapshot(tree, NOW))
  const budget = new CpuBudget(DECODE_CPU_BUDGET_MS)
  const snapshot = budget.measure('parse', () => JSON.parse(text))
  const decoded = budget.measure('decode', () => decodeSnapshot(snapshot))
  budget.measure('graph', () => buildTreeGraph(decoded))
  t.diagnostic(budget.report())
  budget.assertKept()
})

test('test_encoding_v2_stays_within_its_cpu_budget', (t) => {
  const budget = new CpuBudget(ENCODE_CPU_BUDGET_MS)
  budget.measure('encode', () => encodeCompactSnapshot(tree, NOW))
  t.diagnostic(budget.report())
  budget.assertKept()
})

test('test_the_json_of_v2_is_less_than_half_of_v1', () => {
  const sizeOf = (snapshot: unknown) => JSON.stringify(snapshot).length
  const [first, second] = [encodeSnapshot(tree, NOW), encodeCompactSnapshot(tree, NOW)]
  assert.ok(sizeOf(second) < sizeOf(first) / 2)
})
