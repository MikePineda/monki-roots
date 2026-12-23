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
import { CpuBudget } from './cpu_budget.ts'
import { syntheticTree } from './synthetic_tree.ts'

/**
 * About ten times what a laptop uses (see the diagnostics), so a slower processor
 * passes and a step that became quadratic does not.
 */
const CPU_BUDGET_MS = 10_000

test('test_a_tree_of_100_000_persons_is_indexed_and_measured_within_seconds', (t) => {
  const budget = new CpuBudget(CPU_BUDGET_MS)
  const tree = syntheticTree({
    personCount: 100_000,
    depth: 150,
    spineLength: 600,
    collapseRate: 0.3,
    cycles: 3,
  })
  const root = tree.rootPersonId
  const graph = budget.measure('index, three cycles cut', () => buildTreeGraph(tree))
  const lines = budget.measure('longest lines, total', () =>
    longestLines(graph, root, { limit: 20 })
  )
  budget.measure('longest lines, documented', () =>
    longestLines(graph, root, { limit: 20, ranking: 'documented' })
  )
  const counts = budget.measure('path counts', () => countAncestorPaths(graph, root))
  const stats = budget.measure('tree stats', () => treeStats(graph, root))
  const collapse = budget.measure('pedigree collapse', () => pedigreeCollapse(graph, root))
  budget.measure('completeness', () => completeness(graph, root))
  const lastId = lines.overall[0].personIds.at(-1)!
  const paths = budget.measure('example paths', () => exampleAncestorPaths(graph, root, lastId, 10))
  budget.measure('kinship', () => kinshipBetween(graph, root, tree.persons.at(-1)!.id))
  const snapshot = budget.measure('redact and encode', () =>
    encodeSnapshot(redactLiving(tree, 'name_only'), 'now')
  )
  budget.measure('decode', () => decodeSnapshot(snapshot))

  t.diagnostic(budget.report())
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
  budget.assertKept()
})
