import { annotateTree, foldName } from '@monkiroots/shared'
import { cpuMsInTurns, syntheticTree } from '@monkiroots/shared/testing'
import { whoMayBe } from './name_candidates'
import { parentsMayBe } from './parent_suggestions'
import { treeSides } from './tree_sides'
import { LAST_PAGE_ASKED } from './typed_name'
import { VisitorFamily } from './visitor_family'

const TODAY = 2026
/** The first page, as the store asks for it. */
const PAGE = { limit: 8, page: 0 }
const NOW = { thisYear: TODAY, except: null }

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
      who: () => whoMayBe(family, { name: typed, side: 'paternal', ...PAGE }),
      parents: () => parentsMayBe(family, { name: typed, side: 'paternal', ...PAGE, ...NOW }),
      // A name that is all surnames: as many readings as a name of its length can have.
      manyReadings: () =>
        parentsMayBe(family, { name: `${typed} ${typed}`, side: 'unknown', ...PAGE, ...NOW }),
    }))
    const rounds = (all: number[]) => `rounds of ${all.map((ms) => ms.toFixed(1)).join(', ')} ms`

    expect(living.length).toBeGreaterThan(19_000)
    expect(whoMayBe(family, { name: typed, side: 'paternal', ...PAGE }).total).toBeGreaterThan(0)
    expect(
      parentsMayBe(family, { name: typed, side: 'paternal', ...PAGE, ...NOW }).total
    ).toBeGreaterThan(0)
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
  })

  it('test_a_family_where_everybody_alive_shares_two_surnames_stays_within_the_budget', () => {
    const data = syntheticTree({
      ...{ personCount: 100_000, depth: 150, spineLength: 600, collapseRate: 0.3 },
      twoSurnames: true,
    })
    for (const [row, person] of data.persons.entries()) {
      if (row % 5 !== 0) continue
      person.living = true
      person.surname = 'Glimworth Skrindle'
      person.displayName = `${person.givenName} Glimworth Skrindle`
    }
    const tree = annotateTree(data)
    const rootId = data.rootPersonId
    const family = new VisitorFamily(tree, rootId)
    family.possibleParents(TODAY)
    const given = data.persons.find(({ id }) => id === rootId)!.givenName
    // Every surname of the name is everybody's: as many parents and couples as a name can find.
    const [typed, couples] = [`${given} Glimworth Skrindle`, `${given} Glimworth Glimworth`]
    const turns = cpuMsInTurns(BUDGET_ROUNDS, () => ({
      who: () => whoMayBe(family, { name: typed, side: 'paternal', ...PAGE }),
      parents: () => parentsMayBe(family, { name: typed, side: 'paternal', ...PAGE, ...NOW }),
      couples: () => parentsMayBe(family, { name: couples, side: 'paternal', ...PAGE, ...NOW }),
      // A plain pass over the same data: what reading every name once costs on this machine.
      plain: () =>
        data.persons.reduce((sum, person) => sum + foldName(person.displayName).length, 0),
    }))
    const rounds = (all: number[]) => `rounds of ${all.map((ms) => ms.toFixed(1)).join(', ')} ms`

    expect(whoMayBe(family, { name: typed, side: 'paternal', ...PAGE }).total).toBeGreaterThan(10)
    expect(
      parentsMayBe(family, { name: typed, side: 'paternal', ...PAGE, ...NOW }).total
    ).toBeGreaterThan(5_000)
    expect(
      parentsMayBe(family, { name: couples, side: 'paternal', ...PAGE, ...NOW }).total
    ).toBeGreaterThan(1_000)
    for (const name of ['who', 'parents', 'couples'] as const) {
      expect(turns[name][0], `${name}: ${rounds(turns[name])}`).toBeLessThan(NAME_BUDGET_MS)
    }
    // Twenty thousand found and a page shown: less than reading every name of the tree once.
    const middle = (all: number[]) => all[Math.floor(all.length / 2)]
    const dearest = Math.max(middle(turns.who), middle(turns.parents), middle(turns.couples))
    expect(dearest, rounds(turns.plain)).toBeLessThan(middle(turns.plain))
  })

  it('test_the_last_page_of_thousands_stays_within_the_budget_as_the_first_one_does', () => {
    const data = syntheticTree({
      ...{ personCount: 100_000, depth: 150, spineLength: 600, collapseRate: 0.3 },
      twoSurnames: true,
    })
    const given = data.persons.find(({ id }) => id === data.rootPersonId)!.givenName
    // Everybody alive shares two surnames, and one of ten the whole name of the root:
    // two thousand namesakes to tell apart, and twenty thousand who may be a parent.
    for (const [row, person] of data.persons.entries()) {
      if (row % 5 !== 0) continue
      person.living = true
      person.surname = 'Glimworth Skrindle'
      if (row % 50 === 0) person.givenName = given
      person.displayName = `${person.givenName} Glimworth Skrindle`
    }
    const family = new VisitorFamily(annotateTree(data), data.rootPersonId)
    family.possibleParents(TODAY)
    const typed = { name: `${given} Glimworth Skrindle`, side: 'paternal' } as const
    const who = (page: number) => whoMayBe(family, { ...typed, limit: 8, page })
    const parents = (page: number) => parentsMayBe(family, { ...typed, limit: 8, page, ...NOW })
    const last = (total: number) => Math.ceil(total / 8) - 1
    const [lastWho, lastParents] = [last(who(0).total), last(parents(0).total)]
    const turns = cpuMsInTurns(BUDGET_ROUNDS, () => ({
      whoFirst: () => who(0),
      whoDeep: () => who(25),
      whoLast: () => who(lastWho),
      parentsFirst: () => parents(0),
      parentsLast: () => parents(lastParents),
      // A page that no answer has: nothing is put in order for it.
      pastTheEnd: () => [who(LAST_PAGE_ASKED), parents(LAST_PAGE_ASKED)],
      // A plain pass over the same data: what reading every name once costs on this machine.
      plain: () =>
        data.persons.reduce((sum, person) => sum + foldName(person.displayName).length, 0),
    }))
    const rounds = (all: number[]) => `rounds of ${all.map((ms) => ms.toFixed(1)).join(', ')} ms`
    const middle = (all: number[]) => all[Math.floor(all.length / 2)]

    const namesakes = who(0).total - 1
    expect(namesakes).toBeGreaterThan(2000)
    expect(lastWho).toBeGreaterThan(250)
    expect(who(lastWho).candidates.length).toBeGreaterThan(0)
    // Of the whole answer, on its last page as on its first.
    for (const page of [0, lastWho]) {
      expect(who(page).candidates.every((one) => one.namesakes === namesakes)).toBe(true)
    }
    expect(parents(0).total).toBeGreaterThan(10_000)
    expect(parents(lastParents).suggestions.length).toBeGreaterThan(0)
    expect([who(LAST_PAGE_ASKED).candidates, parents(LAST_PAGE_ASKED).suggestions]).toEqual([
      [],
      [],
    ])
    const pages = ['whoFirst', 'whoDeep', 'whoLast', 'parentsFirst', 'parentsLast'] as const
    for (const name of [...pages, 'pastTheEnd'] as const) {
      expect(turns[name][0], `${name}: ${rounds(turns[name])}`).toBeLessThan(NAME_BUDGET_MS)
      // And whatever the machine: no page costs what reading every name of the tree once does.
      expect(middle(turns[name]), `${name}: ${rounds(turns[name])}`).toBeLessThan(
        middle(turns.plain)
      )
    }
  })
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
/**
 * A typed name: 0.7 ms for who it may be, 1.3 ms for whose child. Where everybody alive
 * shares its two surnames: 1.6 ms, and 3.1 to 4.8 ms for whose child, with 20,000 found.
 * With 3,000 living namesakes besides: 2.6 ms for the first page of who it may be, 2.0 ms
 * for page 25 and 1.7 ms for the last one; 6.3 ms for the first and for the last page of
 * whose child, of 11,000: the family of each namesake is looked at (`own_family.ts`). That
 * one is three times under the limit, and no family has a tenth of those namesakes.
 */
const NAME_BUDGET_MS = 20
