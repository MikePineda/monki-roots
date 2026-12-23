import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  aliveInYear,
  buildTreeGraph,
  lifeSpans,
  lineEnds,
  migrations,
  originsByCentury,
  originsByCountry,
} from '../index.ts'
import { CpuBudget } from './cpu_budget.ts'
import { syntheticTree } from './synthetic_tree.ts'

const tree = syntheticTree({
  ...{ personCount: 100_000, depth: 150, spineLength: 600, collapseRate: 0.3 },
})
const graph = buildTreeGraph(tree)
const viewer = tree.rootPersonId

/** What a view may take of the processor before its first paint, on a slow machine. */
const CPU_BUDGET_MS = 2000

test('test_the_timeline_of_100_000_persons_stays_within_its_budget', (t) => {
  const budget = new CpuBudget(CPU_BUDGET_MS)
  const rows = budget.measure('life spans', () => lifeSpans(graph, viewer, { untilYear: 2026 }))
  const alive = budget.measure('alive in a year', () => aliveInYear(rows, 1500))

  t.diagnostic(budget.report())
  assert.ok(rows.length > 50_000 && alive.length > 0)
  budget.assertKept()
})

test('test_the_origins_of_100_000_persons_stay_within_their_budget', (t) => {
  const budget = new CpuBudget(CPU_BUDGET_MS)
  const countries = budget.measure('by country', () => originsByCountry(graph, viewer))
  const centuries = budget.measure('by century', () => originsByCentury(graph, viewer))
  const edges = budget.measure('migrations', () => migrations(graph, viewer))

  t.diagnostic(budget.report())
  assert.ok(countries.length > 1 && centuries.length > 10 && edges.length > 1)
  budget.assertKept()
})

test('test_the_line_ends_of_100_000_persons_stay_within_their_budget', (t) => {
  const budget = new CpuBudget(CPU_BUDGET_MS)
  const { ends, halfOpen } = budget.measure('line ends', () => lineEnds(graph, viewer))

  t.diagnostic(budget.report())
  assert.ok(ends.length + halfOpen.length > 100)
  budget.assertKept()
})
