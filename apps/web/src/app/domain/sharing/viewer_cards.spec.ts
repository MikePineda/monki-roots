import type { FeedFact, TreeData } from '@monkiroots/shared'
import {
  CpuBudget,
  smallTree,
  syntheticTree,
  type SmallTreePerson,
} from '@monkiroots/shared/testing'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { bornInAll } from '../origins/origin_counts'

const born = (year: number, placeId: string) => ({ year, formal: null, original: null, placeId })
const PLACES = [
  { id: 'here', name: 'Port Glimmer', lat: 10, lng: 20, countryCode: 'MX' },
  { id: 'there', name: 'Vexmouth', lat: 40, lng: -3, countryCode: 'ES' },
]
const viewerId = 'viewer'

/** Everything the server knows, as under the policy `full`: parents and one grandparent are alive. */
function family(changes: Record<string, SmallTreePerson> = {}): TreeData {
  const persons: Record<string, SmallTreePerson> = {
    viewer: { father: 'dad', mother: 'mum', living: true, born: born(1990, 'here') },
    dad: { father: 'grandpa', mother: 'grandma', living: true, born: born(1960, 'here') },
    mum: { living: true, born: born(1962, 'there') },
    grandpa: { father: 'great', living: true, born: born(1935, 'here') },
    grandma: { born: born(1937, 'there'), died: 2001 },
    great: { givenName: 'Quimbo', surname: 'Tarnablix' },
  }
  for (const [id, change] of Object.entries(changes)) persons[id] = { ...persons[id], ...change }
  return smallTree(persons, { places: PLACES })
}
const engineOf = (tree: TreeData) => new TreeQueryEngine(fictionalSnapshot(tree))
const factOf = <K extends FeedFact['kind']>(facts: FeedFact[], kind: K) =>
  facts.find((fact): fact is Extract<FeedFact, { kind: K }> => fact.kind === kind)

describe('a card is computed as if the living were absent', () => {
  it('test_the_farthest_birthplace_is_not_measured_from_a_living_viewer', () => {
    const kind = 'farthest_birthplace'
    const alive = engineOf(family())
    expect(factOf(alive.answer({ kind: 'feedFacts', viewerId }), kind)).toBeDefined()
    expect(factOf(alive.answer({ kind: 'cardFacts', viewerId }).facts, kind)).toBeUndefined()

    const dead = engineOf(family({ viewer: { living: false } }))
    expect(factOf(dead.answer({ kind: 'cardFacts', viewerId }).facts, kind)?.person.id).toBe(
      'grandma'
    )
  })

  it('test_a_line_takes_no_year_from_the_child_of_its_last_person', () => {
    const line = { branch: 'fathersFather', ranking: 'total' } as const
    const engine = engineOf(family())
    const page = engine.answer({ kind: 'longestLines', viewerId, ranking: 'total', limit: 1 })
    // The page does estimate it, from a child who is alive.
    expect(page.byGrandparent.fathersFather[0].persons.at(-1)!.year?.isEstimate).toBe(true)

    expect(engine.answer({ kind: 'cardLine', viewerId, ...line })).toEqual({
      ...{ through: null, end: 'Quimbo Tarnablix', endYear: null },
      ...{ generations: 3, hasLegend: false },
    })
    const dated = engineOf(family({ great: { born: 1905 } }))
    expect(dated.answer({ kind: 'cardLine', viewerId, ...line })?.endYear).toEqual({
      ...{ year: 1905, isEstimate: false },
    })
  })

  it('test_a_dead_child_does_not_date_the_last_person_of_a_line_either', () => {
    const engine = engineOf(family({ grandpa: { living: false } }))
    const line = engine.answer({
      ...{ kind: 'cardLine', viewerId, branch: 'fathersFather', ranking: 'total' },
    })
    expect(line?.endYear).toBeNull()
  })

  it('test_the_map_counts_the_dead_alone', () => {
    const engine = engineOf(family())
    const { whole, centuries } = engine.answer({ kind: 'origins', viewerId })
    expect([whole, ...centuries].map(({ countries }) => bornInAll(countries))).toEqual([4, 4])

    // The whole answer: whoever is alive is in no other count of it either.
    const countries = [
      { countryCode: 'ES', certain: 1, approximate: 0, earliestYear: 1937, latestYear: 1937 },
    ]
    expect(engine.answer({ kind: 'cardOrigins', viewerId })).toEqual([
      { century: null, countries },
      { century: 20, countries },
    ])
  })

  it('test_the_numbers_count_the_dead_alone', () => {
    const engine = engineOf(
      family({ dad: { surname: 'Ocultez' }, grandma: { surname: 'Skrindle' } })
    )
    expect(engine.answer({ kind: 'cardNumbers', viewerId })).toEqual({
      ...{ ancestors: 2, generations: 3, countries: 1, surnames: 2 },
      oldestYear: { year: 1937, isEstimate: false },
    })
    const alone = engineOf(smallTree({ viewer: { father: 'dad' }, dad: { living: true } }))
    expect(alone.answer({ kind: 'cardNumbers', viewerId }).ancestors).toBe(0)
  })

  it('test_ancestors_of_several_paths_are_counted_among_the_dead', () => {
    const cousins = (living: boolean): Record<string, SmallTreePerson> => ({
      viewer: { father: 'dad', mother: 'mum', living: true },
      dad: { father: 'shared', mother: 'granny', living: true },
      granny: { father: 'elder' },
      mum: { father: 'shared', living: true },
      shared: { father: 'elder', living, givenName: 'Alivio' },
      elder: { father: 'eldest', givenName: 'Quimbo' },
      eldest: { givenName: 'Zorvan' },
    })
    const count = (living: boolean) => {
      const engine = engineOf(smallTree(cousins(living)))
      const kind = 'ancestors_reached_by_several_paths'
      return factOf(engine.answer({ kind: 'cardFacts', viewerId }).facts, kind)?.count
    }
    expect(count(false)).toBe(3)
    expect(count(true)).toBe(2)
  })

  it('test_a_generation_with_somebody_living_is_not_told_as_known', () => {
    const kind = 'known_ancestors_by_generation'
    const told = (tree: TreeData) =>
      factOf(engineOf(tree).answer({ kind: 'cardFacts', viewerId }).facts, kind)
    const complete = (living: string[]) => {
      const ids = ['viewer', 'f', 'm', 'ff', 'fm', 'mf', 'mm', 'fff']
      const parents: Record<string, SmallTreePerson> = {
        viewer: { father: 'f', mother: 'm' },
        f: { father: 'ff', mother: 'fm' },
        m: { father: 'mf', mother: 'mm' },
        ff: { father: 'fff' },
      }
      return smallTree(
        Object.fromEntries(
          ids.map((id) => [id, { ...parents[id], living: living.includes(id) }] as const)
        )
      )
    }
    const sparse = { generation: 3, known: 1, expected: 8 }

    expect(told(complete(['viewer']))).toMatchObject({
      ...{ lastComplete: { generation: 2 }, firstSparse: sparse },
    })
    expect(told(complete(['viewer', 'm']))).toMatchObject({
      ...{ lastComplete: null, firstSparse: sparse },
    })
    expect(told(complete(['viewer', 'm', 'fff']))).toBeUndefined()
  })

  it('test_the_deepest_line_is_not_told_when_it_ends_with_somebody_living', () => {
    const kind = 'deepest_line_by_grandparent'
    const told = (living: boolean) =>
      factOf(
        engineOf(family({ great: { living } })).answer({ kind: 'cardFacts', viewerId }).facts,
        kind
      )
    expect(told(false)).toMatchObject({ generations: 3, grandparent: null })
    expect(told(true)).toBeUndefined()
  })
})

describe('cards with a drawing are computed as if the living were absent', () => {
  it('test_the_fan_card_counts_only_what_the_dead_make_known', () => {
    const fanOf = (tree: TreeData) => engineOf(tree).answer({ kind: 'cardFan', viewerId })

    // Only the grandmother (5) and the great-grandfather (8) are dead.
    expect(fanOf(family())).toEqual({ generations: 5, known: [5, 8] })
    expect(fanOf(family({ mum: { living: false } }))?.known).toEqual([3, 5, 8])
    expect(fanOf(smallTree({ viewer: { father: 'dad' }, dad: { living: true } }))).toBeNull()
  })

  it('test_the_fan_card_has_as_many_rings_as_it_needs', () => {
    const line = (length: number) =>
      smallTree(
        Object.fromEntries(
          Array.from({ length: length + 1 }, (_, at) => [
            at === 0 ? viewerId : `p${at}`,
            at < length ? { father: `p${at + 1}` } : {},
          ])
        )
      )
    const rings = (length: number) =>
      engineOf(line(length)).answer({ kind: 'cardFan', viewerId })?.generations

    expect([1, 5, 6, 7, 20].map(rings)).toEqual([5, 5, 6, 7, 7])
  })

  it('test_a_generation_with_somebody_living_is_not_on_the_card', () => {
    expect(engineOf(family()).answer({ kind: 'cardGenerations', viewerId })).toEqual([
      { generation: 3, known: 1, expected: 8 },
    ])
    const dead = family({ grandpa: { living: false } })
    expect(engineOf(dead).answer({ kind: 'cardGenerations', viewerId })).toEqual([
      { generation: 2, known: 2, expected: 4 },
      { generation: 3, known: 1, expected: 8 },
    ])
  })

  it('test_the_timeline_card_counts_the_dead_alone', () => {
    const ask = (year: number) =>
      engineOf(family()).answer({ kind: 'cardTimeline', viewerId, year, untilYear: 2026 })

    // The page counts the parents and the grandfather too.
    expect(ask(1970)).toMatchObject({ year: 1970, alive: 1, isRecent: true })
    expect(ask(2010)).toBeNull()
    expect(ask(1200)).toBeNull()
  })

  it('test_a_surname_known_only_through_the_living_is_not_on_the_card', () => {
    const tree = family({
      dad: { surname: 'Ocultez' },
      mum: { surname: 'Latente' },
      grandpa: { surname: 'Ocultez' },
      grandma: { surname: 'Skrindle' },
      great: { surname: 'Ocultez' },
    })
    const engine = engineOf(tree)
    const listed = (level: 1 | 2 | 3) => engine.answer({ kind: 'cardSurnames', viewerId, level })
    const open = (key: string) => engine.answer({ kind: 'cardSurname', viewerId, key })

    // The father of the living grandfather would tell his surname, and it is still left out.
    expect(listed(2)).toEqual({ level: 2, surnames: [null, null, 'Skrindle', null] })
    expect(listed(1)).toBeNull()
    expect(listed(3)?.surnames.filter((one) => one !== null)).toEqual(['Ocultez'])
    expect(open('latente')).toBeNull()
    // One person without a year is nothing to tell.
    expect(open('ocultez')).toBeNull()
    expect(open('skrindle')).toMatchObject({ generations: 1, earliestYear: { year: 1937 } })
  })

  it('test_an_open_surname_counts_its_longest_line_among_the_dead', () => {
    const on = (year: number) => ({ year, formal: `+${year}`, original: null, placeId: null })
    const persons = (oldest: SmallTreePerson): Record<string, SmallTreePerson> => ({
      viewer: { father: 'a', living: true, surname: 'Vexley' },
      a: { father: 'b', living: true, surname: 'Vexley' },
      b: { father: 'c', surname: 'Vexley', born: on(1900) },
      c: { father: 'd', surname: 'Vexley', born: on(1870) },
      d: { surname: 'Vexley', ...oldest },
    })
    const open = (oldest: SmallTreePerson) =>
      engineOf(smallTree(persons(oldest))).answer({ kind: 'cardSurname', viewerId, key: 'vexley' })

    const base = { surname: 'Vexley', generations: 3 }
    const born = { isEstimate: false, event: 'birth' }
    expect(open({ born: on(1840) })).toEqual({
      ...{ ...base, earliestYear: { ...born, year: 1840 }, isLastDated: true },
    })
    expect(open({})).toEqual({
      ...{ ...base, earliestYear: { ...born, year: 1870 }, isLastDated: false },
    })
  })

  it('test_an_ancestor_card_is_not_offered_for_a_living_person', () => {
    const engine = engineOf(
      family({ aunt: { father: 'great', givenName: 'Ombria' }, grandma: { givenName: 'Yortu' } })
    )
    const card = (personId: string) => engine.answer({ kind: 'cardAncestor', viewerId, personId })

    for (const id of ['viewer', 'dad', 'mum', 'grandpa', 'aunt']) expect(card(id), id).toBeNull()
    expect(card('grandma')).toMatchObject({
      ...{ name: 'Yortu', generations: 2, countryCode: 'ES', paths: 1n },
      ...{ birth: { year: 1937, isEstimate: false }, death: { year: 2001, isEstimate: false } },
    })
    // The page works a year out from a son who is alive, and the card has none.
    expect(engine.answer({ kind: 'person', viewerId, personId: 'great' }).year).not.toBeNull()
    expect(card('great')).toMatchObject({ birth: null, death: null, year: null })
    expect(() => card('nobody')).toThrow()
  })

  it('test_an_ancestor_card_never_places_somebody_for_certain_when_it_is_a_guess', () => {
    const [here] = PLACES
    const tree = family()
    tree.places.push({
      ...{ ...here, id: 'near', standardName: null, precision: 'country', approximate: true },
    } as TreeData['places'][number])
    const great = tree.persons.find(({ id }) => id === 'great')!
    great.birth = born(1905, 'near')
    const card = engineOf(tree).answer({ kind: 'cardAncestor', viewerId, personId: 'great' })

    expect(card).toMatchObject({ birth: { year: 1905 }, countryCode: null })
  })

  it('test_the_answers_for_cards_stay_within_their_budget', () => {
    const tree = syntheticTree({
      ...{ seed: 3, personCount: 35_000, realShape: true, depth: 60, spineLength: 120 },
      twoSurnames: true,
    })
    const viewerId = tree.rootPersonId
    const engine = engineOf(tree)
    const { rows } = engine.answer({ kind: 'surnameRanking', viewerId, text: null, page: 0 })
    const budget = new CpuBudget(4000)

    budget.measure('every drawn card', () => {
      engine.answer({ kind: 'cardFan', viewerId })
      engine.answer({ kind: 'cardGenerations', viewerId })
      engine.answer({ kind: 'cardOrigins', viewerId })
      engine.answer({ kind: 'cardSurnames', viewerId, level: 4 })
      for (const { key } of rows) engine.answer({ kind: 'cardSurname', viewerId, key })
      for (const { id } of tree.persons.slice(0, 50)) {
        engine.answer({ kind: 'cardAncestor', viewerId, personId: id })
      }
    })
    budget.measure('slide over 100 years', () => {
      for (let year = 1500; year < 1600; year++) {
        engine.answer({ kind: 'cardTimeline', viewerId, year, untilYear: 2026 })
      }
    })
    console.info(`35,000 persons: ${budget.report()}`)
    budget.assertKept()
  })
})
