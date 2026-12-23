import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collapsedChain } from '../../../testing/collapsed_chain.ts'
import { CpuBudget } from '../../../testing/cpu_budget.ts'
import { syntheticTree } from '../../../testing/synthetic_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import type { TreeData } from '../tree_graph.ts'
import { ancestorSurnames } from './ancestor_surnames.ts'
import { findSurname } from './find_surname.ts'
import { matchingSurnames } from './matching_surnames.ts'
import { surnameCarriers } from './surname_carriers.ts'
import { surnamesByGeneration } from './surnames_by_generation.ts'
import { unsharedSurnames } from './unshared_surnames.ts'

const COUNT = 100_000
/**
 * A laptop uses 50 to 320 ms alone and up to 830 ms while the whole gate shares its
 * cores. A walk that became quadratic takes far longer than this.
 */
const CPU_BUDGET_MS = 4000

const TREES: [name: string, make: () => TreeData][] = [
  [
    'a wide tree',
    () =>
      syntheticTree({
        ...{ personCount: COUNT, depth: 150, spineLength: 600, collapseRate: 0.3 },
        twoSurnames: true,
      }),
  ],
  ['a collapsed chain, one surname', () => collapsedChain(COUNT, () => ({ surname: 'Glim' }))],
  [
    'a collapsed chain, a surname for each',
    () => collapsedChain(COUNT, (n) => ({ surname: `Glim${n} Tarnáblix` })),
  ],
]

for (const [name, make] of TREES) {
  // A graph of its own each time, or the second would find the answers of the first.
  const graph = buildTreeGraph(make())
  const viewerId = graph.tree.rootPersonId

  test(`test_the_ranking_of_100_000_persons_stays_within_its_budget (${name})`, (t) => {
    const budget = new CpuBudget(CPU_BUDGET_MS)
    const fresh = { ...graph }
    const { totals } = budget.measure('ranking', () => ancestorSurnames(fresh, viewerId))
    budget.measure('next page', () => ancestorSurnames(fresh, viewerId, { offset: 50 }))
    budget.measure('search', () => findSurname(fresh, viewerId, 'glim'))
    t.diagnostic(`${budget.report()}; ${JSON.stringify(totals)}`)
    assert.ok(totals.ancestors > COUNT / 2)
    budget.assertKept()
  })

  test(`test_the_generations_of_100_000_persons_stay_within_their_budget (${name})`, (t) => {
    const budget = new CpuBudget(CPU_BUDGET_MS)
    const fresh = { ...graph }
    const generations = budget.measure('by generation', () => surnamesByGeneration(fresh, viewerId))
    t.diagnostic(budget.report())
    assert.ok(generations.length > 100)
    budget.assertKept()
  })

  test(`test_the_carriers_of_a_surname_of_100_000_persons_stay_within_their_budget (${name})`, (t) => {
    const budget = new CpuBudget(CPU_BUDGET_MS)
    const fresh = { ...graph }
    const found = budget.measure('matching', () => matchingSurnames(fresh, viewerId, 'glim'))
    const [{ key, ancestors }] = found.surnames
    const last = Math.max(0, ancestors - 50)
    const page = budget.measure('carriers', () => surnameCarriers(fresh, viewerId, key))
    budget.measure('last page', () => surnameCarriers(fresh, viewerId, key, { offset: last }))
    const unshared = budget.measure('unshared', () => unsharedSurnames(fresh, viewerId))
    t.diagnostic(budget.report())
    assert.equal(page!.total, ancestors)
    assert.ok(unshared.length > 100)
    budget.assertKept()
  })
}
