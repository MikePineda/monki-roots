import {
  greatCircleDistance,
  redactLiving,
  type FactPerson,
  type FeedFact,
  type GrandparentBranch,
  type TreeData,
} from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { catalogText } from '../../../testing/catalog-text'
import { FACTS, KINDS } from '../../../testing/facts-of-each-kind'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { withUnmistakableLiving, type UnmistakableLiving } from '../../../testing/living-people'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { roundedDistance } from '../facts/rounded_distance'
import { LANGUAGES, type Language } from '../language'
import { bornInAll } from '../origins/origin_counts'
import { ViewerPerspective } from '../tree/viewer_perspective'
import type { WorldMap } from '../origins/world_map'
import { ancestorShareCard } from './ancestor_share_card'
import { cardCast, type CardCast } from './card_cast'
import { CARD_SURNAME_LEVELS } from './card_surname_level'
import { factPeople } from './fact_people'
import { factShareCard, factShareCards } from './fact_share_card'
import { fanShareCard } from './fan_share_card'
import { generationsShareCard } from './generations_share_card'
import { lineShareCard } from './line_share_card'
import { numbersShareCard } from './numbers_share_card'
import { originsShareCard } from './origins_share_card'
import { cardAlt, cardText, sayCard, type ShareCard } from './share_card'
import { surnameShareCard } from './surname_share_card'
import { surnamesShareCard } from './surnames_share_card'
import { timelineShareCard } from './timeline_share_card'
import { treeForCards } from './viewer_cards'

const BRANCHES: GrandparentBranch[] = [
  'fathersFather',
  'fathersMother',
  'mothersFather',
  'mothersMother',
]

const WORLD: WorldMap = {
  ...{ width: 8, height: 4, outline: 'M', graticule: 'M', land: 'M', countries: [] },
}
const UNTIL_YEAR = 2026
/** Around all of them the living of these trees were alive too. */
const YEARS_ASKED = [1800, 1900, 1950, 1980, 2010, UNTIL_YEAR]
/** What a calendar gives by itself: the year asked, and where half a century begins and ends. */
const isOfTheCalendar = (year: number) => YEARS_ASKED.includes(year) || year % 50 < 2

/** Everything a card holds before and after it has words: model, alt text and copied text. */
function everyWord(card: ShareCard, language: Language): string {
  const said = sayCard(card, (text) => catalogText(text, language))
  return [JSON.stringify(card), JSON.stringify(said), cardAlt(said), cardText(said)].join('\n')
}

/** `kind.slot` for every place of a fact that holds a person. */
const SLOTS = KINDS.flatMap((kind) =>
  Object.entries(FACTS[kind])
    .filter(([, value]) => typeof (value as Partial<FactPerson> | null)?.name === 'string')
    .map(([slot]) => [kind, slot] as const)
)
/** `father` is `null` in the sample. */
const PERSON_SLOTS = [...SLOTS, ['largest_family', 'father'] as const]

/** A family where the nearest are alive: by blood, by marriage and by a child only. */
const family = (): TreeData =>
  smallTree({
    viewer: {
      father: 'dad',
      mother: 'mum',
      living: true,
      givenName: 'Vivaldo',
      surname: 'Ocultez',
    },
    wife: {
      ...{ mother: 'inLaw', living: true, gender: 'female' },
      ...{ givenName: 'Presenta', surname: 'Actuel' },
    },
    child: {
      ...{ father: 'viewer', mother: 'wife', living: true, gender: 'female' },
      ...{ givenName: 'Novela', surname: 'Ocultez' },
    },
    inLaw: { living: true, gender: 'female', givenName: 'Durama', surname: 'Actuel' },
    dad: { father: 'grandpa', living: true, givenName: 'Alivio', surname: 'Ocultez' },
    mum: { living: true, givenName: 'Respira', surname: 'Latente' },
    half: {
      father: 'dad',
      mother: 'partner',
      living: true,
      givenName: 'Lozana',
      surname: 'Ocultez',
    },
    partner: { living: true, gender: 'female', givenName: 'Perenne', surname: 'Vigente' },
    grandpa: { father: 'a', mother: 'b', living: true, givenName: 'Eterno', surname: 'Ocultez' },
    a: { givenName: 'Quimbo', surname: 'Tarnablix' },
    b: { givenName: 'Yortu', surname: 'Vexley' },
  })
const LIVING_NAMES =
  /Vivaldo|Ocultez|Alivio|Respira|Latente|Lozana|Perenne|Vigente|Eterno|Presenta|Actuel|Novela|Durama/
const LIVING_ANCESTORS = ['dad', 'mum', 'grandpa']
const LIVING = ['viewer', 'half', 'partner', 'wife', 'child', 'inLaw', ...LIVING_ANCESTORS]

function castOf(tree: TreeData, personIds: string[], viewerId = tree.rootPersonId): CardCast {
  const { graph } = treeForCards(tree)
  return cardCast(graph, new ViewerPerspective(graph, viewerId), personIds)
}

describe('living people on a card', () => {
  it('test_every_slot_of_a_person_is_in_the_table', () => {
    // Told apart from the shape of the facts, so that a slot nobody listed is noticed.
    for (const kind of KINDS) {
      const slots = SLOTS.filter(([one]) => one === kind).map(([, slot]) => slot)
      const listed = factPeople(FACTS[kind]).map(({ id }) => id)
      expect(slots, kind).toHaveLength(listed.length)
    }
  })

  it.each(PERSON_SLOTS.flatMap(([kind, slot]) => LIVING.map((id) => [kind, slot, id] as const)))(
    'test_a_card_never_names_a_living_person: %s, %s is %s',
    (kind, slot, id) => {
      const tree = family()
      const name = tree.persons.find((person) => person.id === id)!.displayName
      const fact = { ...FACTS[kind], [slot]: { id, name } } as FeedFact
      const cast = castOf(tree, ['a', 'b', ...LIVING])
      for (const language of LANGUAGES) {
        const card = factShareCard(fact, cast, language)
        // Only an ancestor has a word. This one fact says the grandparent without the person.
        if (!LIVING_ANCESTORS.includes(id) && kind !== 'deepest_line_by_grandparent') {
          expect(card).toBeNull()
        }
        if (card === null) continue
        const words = everyWord(card, language)
        expect(words).not.toMatch(LIVING_NAMES)
        // Said by what they are, never by a blank or by a verb that does not agree.
        expect(words).toMatch(/\b(mi|my) (padre|madre|abuel|\d|father|mother|grand|great)/)
        expect(words).not.toMatch(/undefined|null,"name"|\{\{/)
      }
      // The control: the same fact about the dead does name them.
      const dead = family()
      for (const person of dead.persons) person.living = false
      const named = factShareCard(fact, castOf(dead, ['a', 'b', ...LIVING]), 'es')
      expect(named && everyWord(named, 'es'), 'control').toContain(name)
    }
  )

  it('test_a_living_person_is_called_by_what_they_are_to_the_viewer', () => {
    const cast = castOf(family(), ['a', 'b', ...LIVING])
    const said = (fact: FeedFact, language: Language = 'es') => {
      const card = factShareCard(fact, cast, language)
      return card && catalogText(card.lines[0][0], language)
    }
    const dad = { id: 'dad', name: 'Alivio Ocultez' }
    const mum = { id: 'mum', name: 'Respira Latente' }

    const parents = { ...FACTS.largest_family, father: dad, mother: mum }
    expect(said(parents)).toContain('hijos de mi padre y mi madre')
    expect(said(parents, 'en')).toContain('my father and my mother')
    expect(said({ ...FACTS.ancestors_reached_by_several_paths, person: dad })).toContain(
      'A mi padre llego por'
    )
    expect(said({ ...FACTS.deepest_line_by_grandparent, grandparent: dad })).toBe(
      'Por mi abuelo materno, mi árbol llega más lejos: 21 generaciones.'
    )
  })

  it('test_a_card_that_would_date_or_place_a_living_person_is_not_offered', () => {
    const cast = castOf(family(), ['a', 'b', ...LIVING])
    const dad = { id: 'dad', name: 'Alivio Ocultez' }
    const refused = PERSON_SLOTS.filter(
      ([kind, slot]) =>
        factShareCard({ ...FACTS[kind], [slot]: dad } as FeedFact, cast, 'es') === null
    ).map(([kind]) => kind)

    expect(new Set(refused)).toEqual(
      new Set([
        'oldest_ancestor',
        'longest_lived_ancestor',
        'youngest_parent',
        'oldest_parent',
        'given_name_handed_down',
        'born_on_the_viewers_day',
        'farthest_birthplace',
      ])
    )
    // Nobody living is in it, but its day is the birthday of the reader.
    expect(factShareCard(FACTS.born_on_the_viewers_day, cast, 'es')).toBeNull()
    // Its distance is measured from where the reader was born.
    expect(factShareCard(FACTS.farthest_birthplace, cast, 'es')).toBeNull()
    for (const kind of ['born_on_the_viewers_day', 'farthest_birthplace'] as const) {
      const dead = { ...cast, viewerIsLiving: false }
      expect(factShareCard(FACTS[kind], dead, 'es'), `control: ${kind}`).not.toBeNull()
    }
  })

  it('test_somebody_the_cast_does_not_know_is_never_named', () => {
    const nobody = castOf(family(), [])
    for (const kind of KINDS) {
      const card = factShareCard(FACTS[kind], nobody, 'es')
      const names = factPeople(FACTS[kind]).map(({ name }) => name)
      const words = card === null ? '' : everyWord(card, 'es')
      for (const name of names) expect(words, kind).not.toContain(name)
    }
  })

  /** Every card this viewer could send, by what it tells. */
  function cardsOf(
    engine: TreeQueryEngine,
    viewerId: string,
    language: Language,
    personIds: readonly string[]
  ) {
    const cards = new Map<string, ShareCard>(
      factShareCards(engine.answer({ kind: 'cardFacts', viewerId }), language)
    )
    for (const ranking of ['total', 'documented'] as const) {
      for (const branch of BRANCHES) {
        const line = engine.answer({ kind: 'cardLine', viewerId, branch, ranking })
        if (line) {
          const card = lineShareCard(line, { branch, ranking }, language)
          cards.set(`${ranking} line, ${branch}`, card)
        }
      }
    }
    const numbers = numbersShareCard(engine.answer({ kind: 'cardNumbers', viewerId }), language)
    if (numbers) cards.set('numbers', numbers)
    for (const { century, countries } of engine.answer({ kind: 'cardOrigins', viewerId })) {
      const params = { count: String(bornInAll(countries)), countries: String(countries.length) }
      const sentence = catalogText({ key: 'card.map.born.other', params }, language)
      const map = { world: WORLD, origins: countries }
      const card = originsShareCard({ countries: params.countries, sentence, map })
      if (countries.length > 0) cards.set(`map, century ${century}`, card)
    }
    const fan = engine.answer({ kind: 'cardFan', viewerId })
    if (fan) cards.set('fan', fanShareCard(fan, language))
    const known = engine.answer({ kind: 'cardGenerations', viewerId })
    const generations = generationsShareCard(known, language)
    if (generations) cards.set('generations', generations)
    for (const year of YEARS_ASKED) {
      const timeline = engine.answer({
        ...{ kind: 'cardTimeline', viewerId, year, untilYear: UNTIL_YEAR },
      })
      if (timeline) cards.set(`timeline, ${year}`, timelineShareCard(timeline, language))
    }
    for (const level of CARD_SURNAME_LEVELS) {
      const surnames = engine.answer({ kind: 'cardSurnames', viewerId, level })
      if (surnames) cards.set(`surnames, level ${level}`, surnamesShareCard(surnames, language))
    }
    for (const page of [0, 1]) {
      const { rows } = engine.answer({ kind: 'surnameRanking', viewerId, text: null, page })
      for (const { key } of rows) {
        const surname = engine.answer({ kind: 'cardSurname', viewerId, key })
        if (surname) cards.set(`surname ${key}`, surnameShareCard(surname, language))
      }
    }
    for (const personId of personIds) {
      const ancestor = engine.answer({ kind: 'cardAncestor', viewerId, personId })
      if (ancestor) cards.set(`ancestor ${personId}`, ancestorShareCard(ancestor, language))
    }
    return cards
  }

  // One test for each tree, so that a slow machine has time for every one.
  const SEEDS = Array.from({ length: 24 }, (_, at) => at + 1)
  const treeOf = (seed: number) =>
    withUnmistakableLiving(
      syntheticTree({
        ...{ seed, personCount: 160, depth: 8, spineLength: seed % 3 === 0 ? 20 : 0 },
        ...{ livingGenerations: 1 + (seed % 5), titledRate: 0.2, occupationRate: 0.2 },
        ...{ collapseRate: 0.2, undatedRate: 0.3 },
      })
    )

  // The tree carries everything about the living, as under the policy `full`.
  it.each(SEEDS)(
    'test_a_card_tells_nothing_of_a_living_person: any near viewer of tree %i',
    (seed) => {
      const living = treeOf(seed)
      const { tree, words } = living
      const personIds = tree.persons.map(({ id }) => id)
      expect(words.length).toBeGreaterThan(0)
      const viewers = firstGenerations(tree)
      expect(viewers.length).toBeGreaterThan(3)
      const engine = new TreeQueryEngine(fictionalSnapshot(tree))
      const numbers = numbersOf(living)
      const dead = tree.persons.filter(({ living }) => !living).map((one) => one.displayName)
      const kinds = new Set<string>()
      let checked = 0
      let withDeadNames = 0
      for (const viewerId of viewers) {
        for (const language of LANGUAGES) {
          for (const [what, card] of cardsOf(engine, viewerId, language, personIds)) {
            const said = everyWord(card, language)
            expect(
              words.filter((word) => said.includes(word)),
              what
            ).toEqual([])
            const tokens = numbersIn(said)
            const years = what.startsWith('timeline')
              ? [...numbers.years].filter((year) => !isOfTheCalendar(year))
              : numbers.years
            // These say no distance, and a round one can be a year or a place of the fan.
            const isWithoutDistance = /^(?:fan|timeline|ancestor|surname)/.test(what)
            const distances = isWithoutDistance ? [] : numbers.distances
            expect(
              [...years, ...distances].filter((number) => tokens.has(number)),
              what
            ).toEqual([])
            // The sentence of an age; anywhere else 40 is a count, and an average can be any number.
            if (/^(longest_lived|youngest|oldest_parent)/.test(what)) {
              expect(
                [...numbers.ages].filter((age) => tokens.has(age)),
                what
              ).toEqual([])
            }
            checked++
            kinds.add(what.split(/[ ,]/)[0])
            if (dead.some((name) => said.includes(name))) withDeadNames++
          }
        }
      }
      // The control: there were cards, and names on them.
      expect(checked).toBeGreaterThan(40)
      for (const kind of ['fan', 'timeline', 'surname', 'surnames', 'ancestor', 'map']) {
        expect([...kinds]).toContain(kind)
      }
      expect(withDeadNames).toBeGreaterThan(5)
    }
  )

  it('test_the_search_for_the_living_finds_them_on_a_page', () => {
    // The control of the test above: what the pages say under `full` does tell of them.
    const found = { years: 0, distances: 0 }
    for (const seed of SEEDS) {
      const living = treeOf(seed)
      const numbers = numbersOf(living)
      const engine = new TreeQueryEngine(fictionalSnapshot(living.tree))
      for (const viewerId of firstGenerations(living.tree)) {
        const [far] = engine
          .answer({ kind: 'feedFacts', viewerId })
          .filter((fact) => fact.kind === 'farthest_birthplace')
        if (far && numbers.distances.has(roundedDistance(far.kilometres))) found.distances++
        const { birth } = engine.answer({ kind: 'person', viewerId, personId: viewerId })
        const tokens = numbersIn(JSON.stringify(birth))
        if ([...numbers.years].some((year) => tokens.has(year))) found.years++
      }
    }
    expect(found.distances).toBeGreaterThan(10)
    expect(found.years).toBeGreaterThan(10)
  })

  it.each(SEEDS)(
    'test_a_card_is_the_same_whatever_the_tree_shows_of_the_living: tree %i',
    (seed) => {
      const { tree } = treeOf(seed)
      const personIds = tree.persons.map(({ id }) => id)
      const cards = (['full', 'name_only', 'hidden'] as const).map((policy) => {
        const engine = new TreeQueryEngine(fictionalSnapshot(redactLiving(tree, policy)))
        return firstGenerations(tree).map((viewerId) => cardsOf(engine, viewerId, 'es', personIds))
      })
      expect(cards[0]).toEqual(cards[2])
      expect(cards[1]).toEqual(cards[2])
    }
  )
})

/** Numbers as whole tokens, without the commas of the thousands. */
function numbersIn(text: string): Set<number> {
  return new Set((text.match(/\d[\d,]*/g) ?? []).map((token) => Number(token.replaceAll(',', ''))))
}

/** What a card could give away in digits, without what the dead account for by themselves. */
function numbersOf({ tree, years }: UnmistakableLiving) {
  const personOf = new Map(tree.persons.map((person) => [person.id, person]))
  const places = new Map(tree.places.map((place) => [place.id, place]))
  const born = tree.persons.filter(({ birth }) => birth?.year != null)
  const ages = { living: new Set<number>(), dead: new Set<number>() }
  // One less while the birthday of that year was still to come.
  const addAge = (side: 'living' | 'dead', age: number) => ages[side].add(age).add(age - 1)
  for (const { living, birth, death } of born) {
    const last = living ? 2026 : death?.year
    if (last != null) addAge(living ? 'living' : 'dead', last - birth!.year!)
  }
  for (const { childId, parentId } of tree.parentLinks) {
    const [child, parent] = [personOf.get(childId)!, personOf.get(parentId)!]
    if (child.birth?.year == null || parent.birth?.year == null) continue
    addAge(child.living || parent.living ? 'living' : 'dead', child.birth.year - parent.birth.year)
  }
  const distances = { living: new Set<number>(), dead: new Set<number>() }
  const spots = born.flatMap(({ living, birth }) => {
    const place = places.get(birth!.placeId ?? '')
    return place?.lat == null || place.lng == null
      ? []
      : [{ living, at: { lat: place.lat, lng: place.lng } }]
  })
  for (const from of spots) {
    for (const to of spots) {
      const kilometres = roundedDistance(greatCircleDistance(from.at, to.at))
      if (kilometres > 0) {
        distances[from.living || to.living ? 'living' : 'dead'].add(kilometres)
      }
    }
  }
  return {
    years: new Set(years),
    ages: without(ages.living, ages.dead),
    distances: without(distances.living, distances.dead),
  }
}

function without(some: ReadonlySet<number>, others: ReadonlySet<number>): Set<number> {
  return new Set([...some].filter((one) => !others.has(one)))
}

/** The root, the parents and the grandparents. */
function firstGenerations({ rootPersonId, parentLinks }: TreeData): string[] {
  const parentsOf = (id: string) =>
    parentLinks.filter((link) => link.childId === id && link.preferred).map((link) => link.parentId)
  const parents = parentsOf(rootPersonId)
  return [...new Set([rootPersonId, ...parents, ...parents.flatMap(parentsOf)])]
}
