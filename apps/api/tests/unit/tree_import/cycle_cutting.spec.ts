import { test } from '@japa/runner'
import { buildTreeGraph } from '@monkiroots/shared'
import type { ParentLink, TreeData } from '@monkiroots/shared'
import { CpuBudget, SeededRandom, smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { buildImport } from '#domain/tree_import/build_import'
import { cutCyclesOnce } from '#domain/tree_import/cycle_cutter'
import { followedParentLinks } from '#domain/tree_import/followed_parent_links'
import { TreeOperationError } from '#domain/tree_operation_error'

const id = (n: number) => `n${String(n).padStart(6, '0')}`

/**
 * A line of fathers in which everybody's mother is the person it starts from: one
 * cycle for each person, as long as the way back down.
 */
const hubTree = (count: number) =>
  smallTree(
    Object.fromEntries(
      Array.from({ length: count }, (_, n) => [
        id(n),
        { mother: id(0), ...(n + 1 < count && { father: id(n + 1) }) },
      ])
    )
  )

/** Pairs who are each other's father, beside the root. */
const pairsTree = (count: number) =>
  smallTree({
    root: {},
    ...Object.fromEntries(
      Array.from({ length: count * 2 }, (_, n) => [id(n), { father: id(n ^ 1) }])
    ),
  })

/** Preferred fathers of one person, each their own child and born later: one cycle at a time. */
const suitorsTree = (count: number) =>
  smallTree(
    {
      me: { born: 1700 },
      ...Object.fromEntries(
        Array.from({ length: count }, (_, n) => [id(n), { father: 'me', born: 1800 + n }])
      ),
    },
    {
      links: Array.from({ length: count }, (_, n): ParentLink => ({
        ...{ childId: 'me', parentId: id(n), role: 'father' },
        ...{ lineage: 'unknown', preferred: true },
      })),
    }
  )

const build = (tree: TreeData) =>
  buildImport(tree, { treeName: '', rootPersonId: tree.rootPersonId })

function codeOf(work: () => unknown): string {
  try {
    work()
  } catch (error) {
    if (error instanceof TreeOperationError) return error.code
    throw error
  }
  return 'none'
}

test.group('Cycle cutting', () => {
  test('test_an_import_cuts_the_same_links_as_the_genealogy_core', ({ assert }) => {
    let cuts = 0
    let impossible = 0
    for (let seed = 1; seed <= 300; seed++) {
      const tree = syntheticTree({
        ...{ seed, personCount: 20 + (seed % 60), depth: 6 },
        ...{ collapseRate: 0.3, undatedRate: (seed % 4) / 3, alternateParentsRate: 0.3 },
      })
      const random = new SeededRandom(seed)
      const anybody = () => tree.persons[Math.floor(random.next() * tree.persons.length)].id
      for (let extra = seed % 31; extra > 0; extra--) {
        tree.parentLinks.push({
          childId: anybody(),
          parentId: anybody(),
          role: (['father', 'mother', 'unknown'] as const)[extra % 3],
          lineage: 'unknown',
          preferred: random.next() < 0.8,
        })
      }
      // A gender that contradicts the role moves a parent and never the choice.
      for (const person of tree.persons) {
        if (random.next() < 0.2) person.gender = random.pick(['male', 'female', 'unknown'])
      }

      const expected = buildTreeGraph(tree).cycleWarnings
      const found = cutCyclesOnce(followedParentLinks(tree), tree, Infinity)

      assert.deepEqual(found, [...expected], `seed ${seed}`)
      cuts += found.length
      impossible += found.filter(({ reason }) => reason === 'impossible_dates').length
    }
    // It would pass for free without cycles of both kinds.
    assert.isAbove(impossible, 100)
    assert.isAbove(cuts - impossible, 100)
  }).timeout(30_000)

  // `REPORT_IMPORT=1` prints the times: at most a quarter of each budget on a laptop.
  test('test_cycles_are_cut_or_refused_in_time_that_grows_with_the_tree: {shape} {count}')
    .with([
      { shape: 'hub', count: 2000, budgetMs: 500, code: 'E_TREE_TOO_DEEP' },
      { shape: 'hub', count: 20_000, budgetMs: 2500, code: 'E_TREE_TOO_DEEP' },
      { shape: 'hub', count: 200_000, budgetMs: 15_000, code: 'E_TOO_MANY_CYCLES' },
      { shape: 'pairs', count: 2000, budgetMs: 500, code: 'none' },
      { shape: 'pairs', count: 20_000, budgetMs: 2500, code: 'none' },
      { shape: 'pairs', count: 200_000, budgetMs: 15_000, code: 'E_TOO_MANY_CYCLES' },
      { shape: 'suitors', count: 2000, budgetMs: 500, code: 'E_TOO_MANY_CYCLES' },
      { shape: 'suitors', count: 20_000, budgetMs: 5000, code: 'E_TOO_MANY_CYCLES' },
      { shape: 'suitors', count: 200_000, budgetMs: 50_000, code: 'E_TOO_MANY_CYCLES' },
    ] as const)
    .run(({ assert }, { shape, count, budgetMs, code }) => {
      const tree = { hub: hubTree, pairs: pairsTree, suitors: suitorsTree }[shape](count)

      const budget = new CpuBudget(budgetMs)
      assert.equal(
        budget.measure('import', () => codeOf(() => build(tree))),
        code
      )

      if (process.env.REPORT_IMPORT) console.log(shape, count, budget.report())
      budget.assertKept()
    })
    .timeout(120_000)

  test('test_twenty_thousand_cuts_are_the_most_an_import_makes', ({ assert }) => {
    assert.lengthOf(build(pairsTree(20_000)).warnings, 20_000)
    assert.throws(() => build(pairsTree(20_001)), /more than 20,000 links that close a cycle/)
  }).timeout(30_000)

  test('test_ten_rounds_of_cuts_are_the_most_an_import_makes', ({ assert }) => {
    assert.lengthOf(build(suitorsTree(10)).warnings, 10)
    assert.equal(
      codeOf(() => build(suitorsTree(11))),
      'E_TOO_MANY_CYCLES'
    )
  })
})
