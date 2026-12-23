import {
  ancestorGenerations,
  paternalSurname,
  redactLiving,
  surnameCarriers,
  surnameThread,
  type LivingPolicy,
  type Person,
  type TreeData,
  type TreeGraph,
} from '@monkiroots/shared'
import { catalogText } from '../../../testing/catalog-text'
import { CARD_YEARS, UNTIL_YEAR, cardsOf } from '../../../testing/every-card'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { withUnmistakableLiving } from '../../../testing/living-people'
import { firstGenerations, mixedFamily } from '../../../testing/mixed-family'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { layoutDrawing } from '../../shared/ui/share-card/share-card-drawing'
import { deceasedYear } from '../surnames/deceased_year'
import { annotateTree } from '../tree/annotated_tree'
import { CARD_SURNAME_LEVELS } from './card_surname_level'
import { sayCard, type ShareCard } from './share_card'

/** Families where a living person can be between two dead ones, and share their surname. */
const SEEDS = Array.from({ length: 24 }, (_, at) => at + 1)
const POLICIES: LivingPolicy[] = ['full', 'name_only', 'hidden']
/** The cards that say which places of the family are recorded, and nothing about who fills them. */
const OF_PLACES = ['fan', 'generations', 'known_ancestors_by_generation']

const engineOf = (tree: TreeData, policy: LivingPolicy = 'full') =>
  new TreeQueryEngine(fictionalSnapshot(redactLiving(tree, policy)))

/** Everything that arrives: the words, and every mark of the drawing. */
function sent(card: ShareCard | undefined) {
  if (card === undefined) return undefined
  const { drawing, ...words } = sayCard(card, (text) => catalogText(text, 'es'))
  const room = { width: 824, height: 700 }
  const placed =
    drawing && layoutDrawing(drawing, room, (text, { size }) => text.length * size * 0.5)
  return { words, drawing, marks: placed?.at(0, 0) }
}

function everythingSent(engine: TreeQueryEngine, tree: TreeData, viewerId: string) {
  const personIds = tree.persons.map(({ id }) => id)
  const cards = [...cardsOf(engine, viewerId, 'es', personIds)]
  return new Map(cards.map(([what, card]) => [what, sent(card)]))
}

/** What each card counts of ancestors and generations, without the years beside it. */
function countsOfPlaces(cards: ReturnType<typeof everythingSent>): Map<string, string[]> {
  const patterns: [RegExp, RegExp][] = [
    [/^(numbers|fan|known_ancestors_by_generation)$/, /\d[\d,]*/g],
    [/^(total line, |deepest_line_by_grandparent$)/, /\d[\d,]*(?= generaci)/g],
    [/^ancestors_reached_by_several_paths$/, /(?<=^Llego a )\d[\d,]*/g],
  ]
  const counts = new Map<string, string[]>()
  for (const [what, card] of cards) {
    if (card?.drawing?.kind === 'generations') {
      counts.set(
        what,
        card.drawing.rows.map(({ count }) => count)
      )
    }
    const pattern = patterns.find(([kind]) => kind.test(what))?.[1]
    if (pattern && card) counts.set(what, card.words.lines[0].match(pattern) ?? [])
  }
  return counts
}

/** The same tree with nobody alive in it. */
function allDead(tree: TreeData): TreeData {
  return { ...tree, persons: tree.persons.map((person) => ({ ...person, living: false })) }
}

/** How many died of the largest family of the line whose parents died, as its card says it. */
function largestDeadFamily(tree: TreeData, viewerId: string): string | undefined {
  const { graph } = annotateTree(tree)
  const { persons, fatherOf, motherOf } = graph
  const parentsOf = (row: number) => `${fatherOf[row]} ${motherOf[row]}`
  const line = new Set(
    [...ancestorGenerations(graph, viewerId).keys()].map((id) => graph.indexById.get(id)!)
  )
  const deadChildren = new Map<string, number>()
  for (const row of line) {
    const parents = [persons[fatherOf[row]], persons[motherOf[row]]].filter(Boolean)
    if (parents.length === 0 || parents.some(({ living }) => living)) continue
    const children = persons.filter(
      ({ living }, other) => !living && parentsOf(other) === parentsOf(row)
    )
    deadChildren.set(parentsOf(row), children.length)
  }
  const most = Math.max(0, ...deadChildren.values())
  return most < 2 ? undefined : String(most)
}

function personOf({ persons, indexById }: TreeGraph, id: string): Person {
  return persons[indexById.get(id)!]
}

/** This person, their father and so on, up to the first one who is no step. */
function fathersWhile(graph: TreeGraph, id: string, isStep: (one: Person) => boolean): Person[] {
  const line: Person[] = []
  let person: Person | undefined = personOf(graph, id)
  while (person !== undefined && isStep(person)) {
    line.push(person)
    person = graph.persons[graph.fatherOf[graph.indexById.get(person.id)!]]
  }
  return line
}

describe('a living person anywhere in the family', () => {
  it('test_these_families_have_the_cases_that_give_somebody_away', () => {
    const found = {
      betweenTheDead: 0,
      livingParentOfADead: 0,
      sharedSurname: 0,
      splitByTheLiving: 0,
    }
    for (const seed of SEEDS) {
      const tree = mixedFamily(seed)
      const [{ graph }, dead] = [annotateTree(tree), annotateTree(redactLiving(tree, 'hidden'))]
      for (const [row, person] of graph.persons.entries()) {
        const father = graph.persons[graph.fatherOf[row]]
        const grandfather = father && graph.persons[graph.fatherOf[graph.fatherOf[row]]]
        if (person.living) continue
        const key = paternalSurname(graph, person.id)?.key
        if (key !== paternalSurname(dead.graph, person.id)?.key) found.splitByTheLiving++
        if (!father?.living) continue
        found.livingParentOfADead++
        if (key !== undefined && paternalSurname(graph, father.id)?.key === key) {
          found.sharedSurname++
        }
        if (grandfather && !grandfather.living) found.betweenTheDead++
      }
    }
    for (const [what, count] of Object.entries(found)) expect(count, what).toBeGreaterThan(20)
  })

  it.each(SEEDS)('test_no_count_of_places_tells_the_living_from_the_dead: tree %i', (seed) => {
    const tree = mixedFamily(seed)
    const dead = allDead(tree)
    const control = engineOf(dead)
    for (const viewerId of firstGenerations(tree)) {
      const all = everythingSent(control, dead, viewerId)
      const expected = countsOfPlaces(all)
      for (const what of ['numbers', 'fan', 'generations', 'total line, fathersFather']) {
        expect([...expected.keys()], 'control').toContain(what)
      }
      for (const policy of POLICIES) {
        const cards = everythingSent(engineOf(tree, policy), tree, viewerId)
        for (const what of OF_PLACES) expect(cards.get(what), what).toEqual(all.get(what))
        // Every count alike, so also the difference between those of any two cards.
        for (const [what, counts] of countsOfPlaces(cards)) {
          expect(counts, `${policy}: ${what}`).toEqual(expected.get(what))
        }
      }
    }
  })

  it.each(SEEDS)('test_no_card_tells_the_living_from_the_unrecorded: tree %i', (seed) => {
    const tree = mixedFamily(seed)
    const unrecorded = allDead(redactLiving(tree, 'hidden'))
    const control = engineOf(unrecorded)
    for (const viewerId of firstGenerations(tree)) {
      const expected = everythingSent(control, unrecorded, viewerId)
      for (const policy of POLICIES) {
        const cards = everythingSent(engineOf(tree, policy), tree, viewerId)
        for (const what of new Set([...cards.keys(), ...expected.keys()])) {
          // The next tests are about these.
          if (/^(surnames?[ ,]|timeline|largest_family)/.test(what)) continue
          expect(cards.get(what), `${policy}: ${what}`).toEqual(expected.get(what))
        }
      }
    }
  })

  it.each(SEEDS)('test_only_those_who_died_are_counted_in_a_year_or_a_family: tree %i', (seed) => {
    const tree = mixedFamily(seed)
    const unrecorded = allDead(redactLiving(tree, 'hidden'))
    const [engine, control] = [engineOf(tree), engineOf(unrecorded)]
    const isDead = new Map(tree.persons.map(({ id, living }) => [id, !living]))
    for (const viewerId of firstGenerations(tree)) {
      for (const year of CARD_YEARS) {
        const asked = { viewerId, year, untilYear: UNTIL_YEAR }
        let alive = 0
        for (let page = 0; ; page++) {
          const { rows } = control.answer({ kind: 'aliveInYear', ...asked, page })
          if (rows.length === 0) break
          alive += rows.filter(({ id }) => isDead.get(id)).length
        }
        expect(engine.answer({ kind: 'cardTimeline', ...asked })?.alive ?? 0, `${year}`).toBe(alive)
      }
      const card = cardsOf(engine, viewerId, 'es', []).get('largest_family')
      expect(card?.figure, viewerId).toBe(largestDeadFamily(tree, viewerId))
    }
  })

  it.each(SEEDS)('test_nobody_living_shortens_the_line_of_a_surname: tree %i', (seed) => {
    const tree = mixedFamily(seed)
    let withLiving = 0
    for (const policy of POLICIES) {
      const shown = redactLiving(tree, policy)
      const { graph } = annotateTree(shown)
      const engine = engineOf(shown)
      for (const viewerId of firstGenerations(tree)) {
        const { rows } = engine.answer({ kind: 'surnameRanking', viewerId, text: null, page: 0 })
        for (const { key } of rows) {
          const card = engine.answer({ kind: 'cardSurname', viewerId, key })
          if (card === null) continue
          const { carriers } = surnameCarriers(graph, viewerId, key, { limit: 1000 })!
          const dead = new Set(
            carriers.map(({ personId }) => personId).filter((id) => !personOf(graph, id).living)
          )
          const lines = [...ancestorGenerations(graph, viewerId).keys()]
            .filter((id) => id !== viewerId)
            .map((id) => fathersWhile(graph, id, (one) => one.living || dead.has(one.id)))
            .filter((line) => line.some(({ id }) => dead.has(id)))
          expect(card.generations, key).toBe(Math.max(...lines.map(({ length }) => length)))
          const longest = lines.filter(({ length }) => length === card.generations)
          if (longest.every((line) => line.some(({ living }) => living))) withLiving++
          if (card.earliestYear === null) continue
          // The year is that of somebody dead in one of them.
          const years = longest
            .flat()
            .flatMap((one) => (one.living ? [] : (deceasedYear(one) ?? [])))
          expect(years).toContainEqual(card.earliestYear)
        }
      }
    }
    expect(withLiving).toBeGreaterThan(0)
  })

  it.each(SEEDS)('test_what_is_recorded_of_the_living_changes_no_card: tree %i', (seed) => {
    const tree = mixedFamily(seed)
    // Other names, years and places for every one of them.
    const other = withUnmistakableLiving(tree).tree
    const [engine, changed] = [engineOf(tree), engineOf(other)]
    // The living may tell where the field of a dead relative splits: the next test is about those.
    const isOfSurnames = (what: string) => /^surnames?[ ,]/.test(what)
    for (const viewerId of firstGenerations(tree)) {
      const expected = everythingSent(changed, other, viewerId)
      for (const [what, card] of everythingSent(engine, tree, viewerId)) {
        if (!isOfSurnames(what)) expect(card, what).toEqual(expected.get(what))
        expected.delete(what)
      }
      expect([...expected.keys()].filter((what) => !isOfSurnames(what))).toEqual([])
    }
  })

  it.each(SEEDS)(
    'test_a_card_calls_a_surname_what_the_page_does_and_only_when_the_dead_tell_it: tree %i',
    (seed) => {
      for (const policy of POLICIES) {
        const tree = redactLiving(mixedFamily(seed), policy)
        const { graph } = annotateTree(tree)
        const engine = engineOf(tree)
        const deadOf = (personId: string) =>
          (surnameThread(graph, personId)?.steps ?? []).filter(
            (step) => !graph.persons[graph.indexById.get(step.personId)!].living
          )
        for (const viewerId of firstGenerations(tree)) {
          for (const level of CARD_SURNAME_LEVELS) {
            const page = engine.answer({ kind: 'surnameOrder', viewerId, level }).surnames
            const card = engine.answer({ kind: 'cardSurnames', viewerId, level })
            for (const [at, { person }] of page.entries()) {
              const told = person === null ? [] : deadOf(person.id)
              const surname = card?.surnames[at] ?? null
              expect(surname !== null, `${policy} ${level} ${at}`).toBe(told.length > 0)
              if (surname === null) continue
              expect(paternalSurname(graph, told[0].personId)?.surname).toBe(surname)
              expect(told[0].recorded.startsWith(surname)).toBe(true)
              expect(paternalSurname(graph, told[0].personId)?.key).toBe(
                paternalSurname(graph, person!.id)?.key
              )
            }
          }
          for (const page of [0, 1, 2]) {
            const { rows } = engine.answer({ kind: 'surnameRanking', viewerId, text: null, page })
            for (const { key } of rows) {
              const card = engine.answer({ kind: 'cardSurname', viewerId, key })
              const list = engine.answer({ kind: 'surnameCarriers', viewerId, key, page: 0 })!
              const dead = list.rows.filter(({ living }) => !living)
              if (list.total === list.rows.length && dead.length === 0) expect(card).toBeNull()
              if (card === null) {
                expect(dead.every(({ year }) => year === null)).toBe(true)
                continue
              }
              if (list.total === list.rows.length) {
                expect(dead.map(({ surname }) => surname)).toContain(card.surname)
              }
            }
          }
        }
      }
    }
  )
})
