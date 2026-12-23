import {
  paternalSurname,
  redactLiving,
  surnameThread,
  type LivingPolicy,
  type TreeData,
} from '@monkiroots/shared'
import { catalogText } from '../../../testing/catalog-text'
import { cardsOf } from '../../../testing/every-card'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { withUnmistakableLiving } from '../../../testing/living-people'
import { firstGenerations, mixedFamily } from '../../../testing/mixed-family'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { layoutDrawing } from '../../shared/ui/share-card/share-card-drawing'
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

  it.each(SEEDS)('test_no_place_tells_the_living_from_the_dead: tree %i', (seed) => {
    const tree = mixedFamily(seed)
    const dead = structuredClone(tree)
    for (const person of dead.persons) person.living = false
    const control = engineOf(dead)
    for (const viewerId of firstGenerations(tree)) {
      const expected = everythingSent(control, dead, viewerId)
      for (const policy of POLICIES) {
        const cards = everythingSent(engineOf(tree, policy), tree, viewerId)
        for (const what of OF_PLACES) expect(cards.get(what), what).toEqual(expected.get(what))
      }
    }
    expect(control.answer({ kind: 'cardFan', viewerId: tree.rootPersonId })).not.toBeNull()
  })

  it.each(SEEDS)('test_no_two_cards_together_tell_how_many_are_alive: tree %i', (seed) => {
    const tree = mixedFamily(seed)
    const dead = structuredClone(tree)
    for (const person of dead.persons) person.living = false
    const control = engineOf(dead)
    for (const viewerId of firstGenerations(tree)) {
      const expected = countsOfPlaces(everythingSent(control, dead, viewerId))
      for (const what of ['numbers', 'fan', 'generations', 'total line, fathersFather']) {
        expect([...expected.keys()], 'control').toContain(what)
      }
      for (const policy of POLICIES) {
        const counts = countsOfPlaces(everythingSent(engineOf(tree, policy), tree, viewerId))
        // Every count alike, so also the difference between any two of them.
        for (const [what, numbers] of counts) expect(numbers, what).toEqual(expected.get(what))
        for (const what of expected.keys()) {
          // This one names somebody, so it is missing when they are alive.
          if (what !== 'ancestors_reached_by_several_paths')
            expect([...counts.keys()]).toContain(what)
        }
      }
    }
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
                expect(card.generations).toBeLessThanOrEqual(dead.length)
              }
            }
          }
        }
      }
    }
  )
})
