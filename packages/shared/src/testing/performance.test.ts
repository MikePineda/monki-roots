import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildTreeGraph,
  completeness,
  countAncestorPaths,
  decodeSnapshot,
  encodeSnapshot,
  exampleAncestorPaths,
  kinshipBetween,
  longestLines,
  pedigreeCollapse,
  redactLiving,
  treeStats,
} from '../index.ts'
import { syntheticTree } from './synthetic_tree.ts'

/** Far above what a laptop needs (see the diagnostics), so a busy CI runner does not fail. */
const BUDGET_MS = 10_000

test('test_a_tree_of_100_000_persons_is_indexed_and_measured_within_seconds', (t) => {
  let total = 0
  const timed = <T>(name: string, work: () => T): T => {
    const start = performance.now()
    const result = work()
    const elapsed = performance.now() - start
    total += elapsed
    t.diagnostic(`${name}: ${elapsed.toFixed(0)} ms`)
    return result
  }

  const tree = syntheticTree({
    personCount: 100_000,
    depth: 150,
    spineLength: 600,
    collapseRate: 0.3,
    cycles: 3,
  })
  const root = tree.rootPersonId
  const graph = timed('index, three cycles cut', () => buildTreeGraph(tree))
  const lines = timed('longest lines, total', () => longestLines(graph, root, { limit: 20 }))
  timed('longest lines, documented', () =>
    longestLines(graph, root, { limit: 20, ranking: 'documented' })
  )
  const counts = timed('path counts', () => countAncestorPaths(graph, root))
  const stats = timed('tree stats', () => treeStats(graph, root))
  const collapse = timed('pedigree collapse', () => pedigreeCollapse(graph, root))
  timed('completeness', () => completeness(graph, root))
  const lastId = lines.overall[0].personIds.at(-1)!
  const paths = timed('example paths', () => exampleAncestorPaths(graph, root, lastId, 10))
  timed('kinship', () => kinshipBetween(graph, root, tree.persons.at(-1)!.id))
  const snapshot = timed('redact and encode', () =>
    encodeSnapshot(redactLiving(tree, 'name_only'), 'now')
  )
  timed('decode', () => decodeSnapshot(snapshot))

  let mostPaths = 0n
  for (const count of counts.values()) if (count > mostPaths) mostPaths = count
  t.diagnostic(
    `${stats.distinctAncestors} ancestors, ${stats.deepestGeneration} generations, ` +
      `${collapse.repeatedAncestors.length} repeated, most paths 2^${mostPaths.toString(2).length - 1}, ` +
      `${graph.cycleWarnings.length} links cut`
  )
  assert.equal(graph.persons.length, 100_000)
  assert.ok(stats.distinctAncestors > 50_000)
  assert.ok(lines.overall[0].generations >= 300)
  assert.ok(mostPaths > BigInt(Number.MAX_SAFE_INTEGER))
  assert.equal(paths.length, 10)
  assert.ok(total < BUDGET_MS, `took ${total.toFixed(0)} ms`)
})
