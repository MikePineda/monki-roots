import {
  ancestorGenerations,
  paternalSurname,
  redactLiving,
  type LivingPolicy,
  type TreeData,
} from '@monkiroots/shared'
import { SeededRandom } from '@monkiroots/shared/testing'
import { catalogText } from '../../../testing/catalog-text'
import { cardsOf } from '../../../testing/every-card'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { withUnmistakableLiving } from '../../../testing/living-people'
import { firstGenerations, mixedFamily } from '../../../testing/mixed-family'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { layoutDrawing } from '../../shared/ui/share-card/share-card-drawing'
import { LANGUAGES } from '../language'
import { annotateTree } from '../tree/annotated_tree'
import { CARD_SURNAME_LEVELS } from './card_surname_level'
import { cardText, sayCard, type ShareCard } from './share_card'

/** Families where a living person can be between two dead ones, and share their surname. */
const SEEDS = Array.from({ length: 24 }, (_, at) => at + 1)
const POLICIES: LivingPolicy[] = ['full', 'name_only', 'hidden']
/** The cards that say which places of the family are recorded, and nothing about who fills them. */
const OF_PLACES = ['fan', 'sky', 'generations', 'known_ancestors_by_generation']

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
    [/^(numbers|fan|sky|known_ancestors_by_generation)$/, /\d[\d,]*/g],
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

/** The same tree where nobody wrote the surname of some of them. */
function withoutSomeSurnames(tree: TreeData, seed: number): TreeData {
  const random = new SeededRandom(seed)
  return {
    ...tree,
    persons: tree.persons.map((one) => (random.next() < 0.35 ? { ...one, surname: '' } : one)),
  }
}

/** Of every surname that the page of this tree can open. */
function keysOf(engine: TreeQueryEngine, viewerId: string): string[] {
  const keys: string[] = []
  for (let page = 0; ; page++) {
    const { rows } = engine.answer({ kind: 'surnameRanking', viewerId, text: null, page })
    if (rows.length === 0) return keys
    keys.push(...rows.map(({ key }) => key))
  }
}

describe('a living person anywhere in the family', () => {
  /** What the tree of a seed sends. Three rules read the same cards, and none changes them. */
  const known = new Map<string, ReturnType<typeof everythingSent>>()
  function sentOf(seed: number, tree: TreeData, policy: LivingPolicy, viewerId: string) {
    const key = `${seed} ${policy} ${viewerId}`
    const cards = known.get(key) ?? everythingSent(engineOf(tree, policy), tree, viewerId)
    known.set(key, cards)
    return cards
  }
  afterAll(() => known.clear())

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
      for (const what of ['numbers', 'fan', 'sky', 'generations', 'total line, fathersFather']) {
        expect([...expected.keys()], 'control').toContain(what)
      }
      for (const policy of POLICIES) {
        const cards = sentOf(seed, tree, policy, viewerId)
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
        const cards = sentOf(seed, tree, policy, viewerId)
        for (const what of new Set([...cards.keys(), ...expected.keys()])) {
          // The next tests are about these.
          if (/^(surnames?[ ,]|largest_family)/.test(what)) continue
          expect(cards.get(what), `${policy}: ${what}`).toEqual(expected.get(what))
        }
      }
    }
  })

  // The one count without a reference tree: it is made as if the living were unrecorded.
  it.each(SEEDS)('test_the_largest_family_counts_those_who_died: tree %i', (seed) => {
    const tree = mixedFamily(seed)
    const engine = engineOf(tree)
    for (const viewerId of firstGenerations(tree)) {
      const card = cardsOf(engine, viewerId, 'es', []).get('largest_family')
      expect(card?.figure, viewerId).toBe(largestDeadFamily(tree, viewerId))
    }
  })

  it('test_no_other_card_counts_the_children_of_anybody', () => {
    const ofChildren = {
      es: /\d+ (hij[oa]s?|herman[oa]s?|parejas?|matrimonios?)\b/i,
      en: /\d+ (child|children|siblings?|brothers?|sisters?|couples?|marriages?)\b/i,
    }
    const kinds = new Set<string>()
    for (const seed of SEEDS) {
      const tree = mixedFamily(seed)
      const engine = engineOf(tree)
      const personIds = tree.persons.map(({ id }) => id)
      for (const viewerId of firstGenerations(tree)) {
        for (const language of LANGUAGES) {
          for (const [what, card] of cardsOf(engine, viewerId, language, personIds)) {
            const text = cardText(sayCard(card, (one) => catalogText(one, language)))
            if (ofChildren[language].test(text)) kinds.add(what)
          }
        }
      }
    }
    expect([...kinds]).toEqual(['largest_family'])
  })

  it('test_these_lines_have_living_people_and_dead_ones_without_a_surname', () => {
    const between = { living: 0, unsurnamed: 0 }
    for (const seed of SEEDS) {
      const { graph } = annotateTree(withoutSomeSurnames(mixedFamily(seed), seed))
      for (const [row, person] of graph.persons.entries()) {
        const father = graph.persons[graph.fatherOf[row]]
        const grandfather = father && graph.persons[graph.fatherOf[graph.fatherOf[row]]]
        if (!grandfather || person.living || grandfather.living) continue
        const isSame = person.surname !== '' && person.surname === grandfather.surname
        if (!isSame) continue
        if (father.living) between.living++
        else if (father.surname === '') between.unsurnamed++
      }
    }
    expect(between.living).toBeGreaterThan(5)
    expect(between.unsurnamed).toBeGreaterThan(5)
  })

  it.each(SEEDS)(
    'test_the_cards_of_surnames_are_those_of_a_tree_with_nobody_alive: tree %i',
    (seed) => {
      const tree = withoutSomeSurnames(mixedFamily(seed), seed)
      const reference = engineOf(allDead(redactLiving(tree, 'hidden')))
      let checked = 0
      for (const viewerId of firstGenerations(tree)) {
        for (const policy of POLICIES) {
          const engine = engineOf(tree, policy)
          const lists = (one: TreeQueryEngine) =>
            CARD_SURNAME_LEVELS.map((level) =>
              one.answer({ kind: 'cardSurnames', viewerId, level })
            )
          const keys = [engine, reference].flatMap((one) => keysOf(one, viewerId))
          const counts = (one: TreeQueryEngine) =>
            new Map(keys.map((key) => [key, one.answer({ kind: 'cardSurname', viewerId, key })]))
          // Together: a gap in one and a line through it in the other would say who is alive.
          const expected = { lists: lists(reference), counts: counts(reference) }
          expect({ lists: lists(engine), counts: counts(engine) }, policy).toEqual(expected)
          checked += [...expected.counts.values()].filter((card) => card !== null).length
        }
      }
      expect(checked).toBeGreaterThan(20)
    }
  )

  it.each(SEEDS)('test_what_is_recorded_of_the_living_changes_no_card: tree %i', (seed) => {
    const tree = mixedFamily(seed)
    // Other names, years and places for every one of them.
    const other = withUnmistakableLiving(tree).tree
    const changed = engineOf(other)
    // The page of each tree opens other surnames, so these are not the same ones.
    const isOfSurnames = (what: string) => what.startsWith('surname ')
    for (const viewerId of firstGenerations(tree)) {
      const expected = everythingSent(changed, other, viewerId)
      for (const [what, card] of sentOf(seed, tree, 'full', viewerId)) {
        if (!isOfSurnames(what)) expect(card, what).toEqual(expected.get(what))
        expected.delete(what)
      }
      expect([...expected.keys()].filter((what) => !isOfSurnames(what))).toEqual([])
    }
  })
})
