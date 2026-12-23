import type { FactPerson, FeedFact, GrandparentBranch, TreeData } from '@monkiroots/shared'
import { redactLiving } from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { catalogText } from '../../../testing/catalog-text'
import { FACTS, KINDS } from '../../../testing/facts-of-each-kind'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { withUnmistakableLiving } from '../../../testing/living-people'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { LANGUAGES, type Language } from '../language'
import type { CardCast } from './card_cast'
import { factPeople } from './fact_people'
import { factShareCard } from './fact_share_card'
import { linePeople, lineShareCard } from './line_share_card'
import { numbersShareCard } from './numbers_share_card'
import { originsShareCard } from './origins_share_card'
import { cardAlt, cardText, sayCard, type ShareCard } from './share_card'

const BRANCHES: GrandparentBranch[] = [
  'fathersFather',
  'fathersMother',
  'mothersFather',
  'mothersMother',
]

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

/** A family where the four nearest are alive, and one who is tied to them by a child only. */
const family = (): TreeData =>
  smallTree({
    viewer: {
      father: 'dad',
      mother: 'mum',
      living: true,
      givenName: 'Vivaldo',
      surname: 'Ocultez',
    },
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
const LIVING_NAMES = /Vivaldo|Ocultez|Alivio|Respira|Latente|Lozana|Perenne|Vigente|Eterno/
const LIVING = ['viewer', 'dad', 'mum', 'half', 'partner', 'grandpa']

function castOf(tree: TreeData, personIds: string[], viewerId = tree.rootPersonId): CardCast {
  return new TreeQueryEngine(fictionalSnapshot(tree)).answer({
    ...{ kind: 'cardCast', viewerId, personIds },
  })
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
        if (card === null) continue
        const words = everyWord(card, language)
        expect(words).not.toMatch(LIVING_NAMES)
        // Said by what they are, never by a blank or by a verb that does not agree.
        expect(words).toMatch(/\bmi\b|\bmy\b/)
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

  it.each([
    ['El árbol de Vivaldo', null],
    ['Árbol de VIVÁLDO y los suyos', null],
    ['Familia Ocultez', 'Familia Ocultez'],
    ['Los Tarnablix', 'Los Tarnablix'],
    ['tree.example.com', null],
    ['https://example', null],
    ['  ', null],
  ])('test_the_name_of_the_tree_names_no_living_person: %s', (name, expected) => {
    const tree = { ...family(), name }

    expect(castOf(tree, []).treeName).toBe(expected)
  })

  it('test_a_tree_that_hides_the_living_does_not_say_its_name', () => {
    const tree = redactLiving({ ...family(), name: 'El árbol de Vivaldo' }, 'hidden')

    expect(castOf(tree, []).treeName).toBeNull()
  })

  /** Every card this viewer could send. */
  function cardsOf(engine: TreeQueryEngine, viewerId: string, language: Language): ShareCard[] {
    const facts = engine.answer({ kind: 'feedFacts', viewerId })
    const cast = (personIds: string[]) => engine.answer({ kind: 'cardCast', viewerId, personIds })
    const factCast = cast(facts.flatMap(factPeople).map(({ id }) => id))
    const lines = (['total', 'documented'] as const).flatMap((ranking) => {
      const { byGrandparent } = engine.answer({ kind: 'longestLines', viewerId, ranking, limit: 1 })
      return BRANCHES.flatMap((branch) =>
        byGrandparent[branch].map((line) =>
          lineShareCard(line, { branch, ranking }, cast(linePeople(line)), language)
        )
      )
    })
    return [
      ...facts.map((fact) => factShareCard(fact, factCast, language)),
      ...lines,
      numbersShareCard(engine.answer({ kind: 'summary', viewerId }), factCast, language),
      originsShareCard({ countries: '3', sentence: '3' }, factCast),
    ].filter((card) => card !== null)
  }

  // One test for each tree, so that a slow machine has time for every one.
  it.each(Array.from({ length: 24 }, (_, at) => at + 1))(
    'test_a_card_never_names_a_living_person: any near viewer of tree %i',
    (seed) => {
      const { tree, names } = withUnmistakableLiving(
        syntheticTree({
          ...{ seed, personCount: 160, depth: 8, spineLength: seed % 3 === 0 ? 20 : 0 },
          ...{ livingGenerations: 1 + (seed % 5), titledRate: 0.2, occupationRate: 0.2 },
          collapseRate: 0.2,
        })
      )
      expect(names.length).toBeGreaterThan(0)
      const viewers = firstGenerations(tree)
      expect(viewers.length).toBeGreaterThan(3)
      const engine = new TreeQueryEngine(fictionalSnapshot(tree))
      const dead = tree.persons.filter(({ living }) => !living).map((one) => one.displayName)
      let checked = 0
      let withDeadNames = 0
      for (const viewerId of viewers) {
        for (const language of LANGUAGES) {
          for (const card of cardsOf(engine, viewerId, language)) {
            const words = everyWord(card, language)
            expect(names.filter((name) => words.includes(name))).toEqual([])
            checked++
            if (dead.some((name) => words.includes(name))) withDeadNames++
          }
        }
      }
      // The control: there were cards, and names on them.
      expect(checked).toBeGreaterThan(40)
      expect(withDeadNames).toBeGreaterThan(5)
    }
  )
})

/** The root, the parents and the grandparents. */
function firstGenerations({ rootPersonId, parentLinks }: TreeData): string[] {
  const parentsOf = (id: string) =>
    parentLinks.filter((link) => link.childId === id && link.preferred).map((link) => link.parentId)
  const parents = parentsOf(rootPersonId)
  return [...new Set([rootPersonId, ...parents, ...parents.flatMap(parentsOf)])]
}
