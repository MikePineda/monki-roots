import { annotateTree, foldName } from '@monkiroots/shared'
import { cpuMsInTurns, syntheticTree } from '@monkiroots/shared/testing'
import { whoMayBe } from './name_candidates'
import { parentsMayBe } from './parent_suggestions'
import { treeSides } from './tree_sides'
import { VisitorFamily } from './visitor_family'

const TODAY = 2026

describe('the first visit to a tree of 100,000 persons', () => {
  it('test_every_question_of_the_first_visit_stays_within_its_budget', () => {
    const data = syntheticTree({
      ...{ personCount: 100_000, depth: 150, spineLength: 600, collapseRate: 0.3 },
      twoSurnames: true,
    })
    // A family where one of five is alive: far more names to compare than any real tree has.
    for (const [row, person] of data.persons.entries()) if (row % 5 === 0) person.living = true
    const tree = annotateTree(data)
    const rootId = data.rootPersonId
    const living = data.persons.filter((person) => person.living)
    // Somebody alive with the names of the root: one of the tree, or a sibling it does not have.
    const typed = data.persons.find(({ id }) => id === rootId)!.displayName
    let family!: VisitorFamily
    const { index, plain } = cpuMsInTurns(INDEX_ROUNDS, () => ({
      // What the worker does once for a tree, at the first question of a visit.
      index: () => (family = new VisitorFamily(tree, rootId)).possibleParents(TODAY),
      // A plain pass over the same data: what reading every name once costs on this machine.
      plain: () =>
        data.persons.reduce((sum, person) => sum + foldName(person.displayName).length, 0),
    }))
    const turns = cpuMsInTurns(BUDGET_ROUNDS, () => ({
      sides: () => treeSides(tree.graph, rootId),
      who: () => whoMayBe(family, typed, 'paternal', 8),
      parents: () => parentsMayBe(family, typed, 'paternal', TODAY, 8),
      // A name that is all surnames: as many readings as a name of its length can have.
      manyReadings: () => parentsMayBe(family, `${typed} ${typed}`, 'unknown', TODAY, 8),
    }))
    const rounds = (all: number[]) => `rounds of ${all.map((ms) => ms.toFixed(1)).join(', ')} ms`

    expect(living.length).toBeGreaterThan(19_000)
    expect(whoMayBe(family, typed, 'paternal', 8).total).toBeGreaterThan(0)
    expect(parentsMayBe(family, typed, 'paternal', TODAY, 8).total).toBeGreaterThan(0)
    expect(index[0], rounds(index)).toBeLessThan(INDEX_BUDGET_MS)
    expect(turns.sides[0], rounds(turns.sides)).toBeLessThan(SIDES_BUDGET_MS)
    for (const name of ['who', 'parents', 'manyReadings'] as const) {
      expect(turns[name][0], `${name}: ${rounds(turns[name])}`).toBeLessThan(NAME_BUDGET_MS)
    }
    // And whatever the machine, by the middle round of each. The index reads each name a
    // few times, and no more.
    const middle = (all: number[]) => all[Math.floor(all.length / 2)]
    expect(middle(index), rounds(index)).toBeLessThan(middle(plain) * INDEX_TIMES_A_PLAIN_PASS)
    // A typed name is answered from the index: far from reading the tree again.
    const dearest = Math.max(middle(turns.who), middle(turns.parents), middle(turns.manyReadings))
    expect(dearest).toBeLessThan(middle(index) / 8)
  }, 60_000)
})

/** The index is built once for a tree: a few rounds say what it costs. */
const INDEX_ROUNDS = 5
/** The cheapest counts: on a busy machine a few rounds can all fall on a slow core. */
const BUDGET_ROUNDS = 9
/**
 * Processor time in the worker for 100,000 persons of whom 20,000 are alive, measured on
 * a laptop; each limit is four times its measure at least, because a shared runner is
 * three times slower (`docs/LESSONS.md`, 2026-12-23 and 2026-12-29). The index: 106 ms,
 * and 143 ms in the middle round against 44 ms for the plain pass.
 */
const INDEX_BUDGET_MS = 600
const INDEX_TIMES_A_PLAIN_PASS = 13
/** The sides of the root: 0.02 ms. */
const SIDES_BUDGET_MS = 2
/** A typed name: 2.6 ms for who it may be, 0.14 to 0.23 ms for whose child. */
const NAME_BUDGET_MS = 20
