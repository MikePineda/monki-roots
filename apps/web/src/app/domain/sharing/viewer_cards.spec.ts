import { redactLiving, type FeedFact, type LivingPolicy, type TreeData } from '@monkiroots/shared'
import {
  CpuBudget,
  smallTree,
  syntheticTree,
  type SmallTreePerson,
} from '@monkiroots/shared/testing'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { bornInAll } from '../origins/origin_counts'
import type { TimelineSummary } from '../timeline/timeline_lives'
import { cardTimeline } from './card_timeline'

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
      ...{ end: 'Quimbo Tarnablix', endYear: null },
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

  it('test_the_numbers_count_every_recorded_ancestor_and_describe_the_dead_alone', () => {
    const engine = engineOf(
      family({ dad: { surname: 'Ocultez' }, grandma: { surname: 'Skrindle' } })
    )
    expect(engine.answer({ kind: 'cardNumbers', viewerId })).toEqual({
      ...{ ancestors: 5, generations: 3, countries: 1, surnames: 2 },
      oldestYear: { year: 1937, isEstimate: false },
    })
    const alone = engineOf(smallTree({ viewer: { father: 'dad' }, dad: { living: true } }))
    // Nothing but a count would say that all of them are alive.
    expect(alone.answer({ kind: 'cardNumbers', viewerId })).toBeNull()
  })

  it('test_nothing_is_counted_without_an_ancestor_who_died', () => {
    const nobodyDied = family({
      ...{ grandma: { living: true }, great: { living: true } },
      cousin: { surname: 'Vexley', born: 1920 },
    })
    const engine = engineOf(nobodyDied)
    expect(engine.answer({ kind: 'cardNumbers', viewerId })).toBeNull()
    expect(engine.answer({ kind: 'cardFan', viewerId })).toBeNull()
    expect(engine.answer({ kind: 'cardGenerations', viewerId })).toEqual([])
    expect(engine.answer({ kind: 'cardFacts', viewerId }).facts).toEqual([])
  })

  it('test_ancestors_of_several_paths_are_counted_alive_or_not', () => {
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
    expect(count(true)).toBe(3)
  })

  it('test_somebody_living_counts_among_the_known_of_a_generation', () => {
    const kind = 'known_ancestors_by_generation'
    const told = (living: string[]) => {
      const tree = smallTree({
        viewer: { father: 'f', mother: 'm' },
        f: { father: 'ff', mother: 'fm' },
        m: { father: 'mf', mother: 'mm' },
        ff: { father: 'fff' },
        ...{ fm: {}, mf: {}, mm: {}, fff: {} },
      })
      for (const person of tree.persons) person.living = living.includes(person.id)
      return factOf(engineOf(tree).answer({ kind: 'cardFacts', viewerId }).facts, kind)
    }
    const all = { kind, lastComplete: { generation: 2 } }

    expect(told([])).toMatchObject({ ...all, firstSparse: { known: 1, expected: 8 } })
    // Leaving a generation out would say that somebody in it is alive.
    for (const living of [['viewer'], ['m'], ['m', 'fff'], ['f', 'm', 'ff']]) {
      expect(told(living), living.join()).toEqual(told([]))
    }
  })

  it('test_the_deepest_line_is_as_long_when_it_ends_with_somebody_living', () => {
    const kind = 'deepest_line_by_grandparent'
    const told = (living: boolean) =>
      factOf(
        engineOf(family({ great: { living } })).answer({ kind: 'cardFacts', viewerId }).facts,
        kind
      )
    expect(told(false)).toMatchObject({ generations: 3, grandparent: null })
    expect(told(true)).toEqual(told(false))
  })
})

describe('cards with a drawing are computed as if the living were absent', () => {
  it('test_the_fan_card_fills_every_recorded_place_alive_or_not', () => {
    const fanOf = (tree: TreeData) => engineOf(tree).answer({ kind: 'cardFan', viewerId })

    // A hole at 2 with 4 filled beyond it would say that the father is alive.
    expect(fanOf(family())).toEqual({ generations: 5, known: [2, 3, 4, 5, 8] })
    const alone = smallTree({ viewer: { father: 'dad' }, dad: { living: true } })
    expect(fanOf(alone)).toBeNull()
    expect(fanOf(smallTree({ viewer: {} }))).toBeNull()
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

  it('test_no_generation_is_left_out_because_somebody_in_it_is_alive', () => {
    expect(engineOf(family()).answer({ kind: 'cardGenerations', viewerId })).toEqual([
      { generation: 1, known: 2, expected: 2 },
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

  it('test_a_timeline_card_says_when_any_of_its_periods_leaves_the_living_out', () => {
    const persons: Record<string, SmallTreePerson> = { viewer: { father: 'p1', living: true } }
    for (let at = 1; at <= 10; at++) {
      persons[`p${at}`] = { father: `p${at + 1}`, born: 1990 - 30 * at, died: 2060 - 30 * at }
    }
    persons['p11'] = {}
    for (const id of ['p1', 'p2']) persons[id] = { ...persons[id], died: undefined, living: true }
    const engine = engineOf(smallTree(persons))
    const asked = { viewerId, untilYear: 2026 }
    const page = engine.answer({ ...asked, kind: 'timeline' })
    const totalOf = (from: number) => page.periods.find((one) => one.from === from)!.total
    const card = engine.answer({ ...asked, kind: 'cardTimeline', year: 1890 })!

    const counts = card.periods.map(({ from, total }) => [total, totalOf(from)])
    // That year nobody living was there, and the last bars still say less than the page.
    expect(counts.some(([told, shown]) => told < shown)).toBe(true)
    expect(card.isRecent).toBe(true)
  })

  it('test_a_period_is_recent_while_anybody_born_in_it_can_be_alive', () => {
    const isRecent = (to: number) => {
      const periods = [{ from: 1700, to, total: 1 }]
      const summary = { periods, periodYears: 50, range: null, undated: 0 }
      const asked = { year: 1700, alive: 1, untilYear: 2026 }
      return cardTimeline(summary as unknown as TimelineSummary, asked)?.isRecent
    }
    // Somebody of 96 was a child in 1930, and nobody who was alive in 1900 still is.
    expect([1900, 1930, 1965, 2020].map(isRecent)).toEqual([false, true, true, true])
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

    // Somebody dead farther up the line carries it: it is as known as any other.
    expect(listed(2)).toEqual({ level: 2, surnames: ['Ocultez', null, 'Skrindle', null] })
    expect(listed(1)).toEqual({ level: 1, surnames: ['Ocultez', null] })
    expect(listed(3)?.surnames.filter((one) => one !== null)).toEqual(['Ocultez'])
    expect(open('latente')).toBeNull()
    // The son and the grandson who are alive are steps of the line, as if they were dead.
    expect(open('ocultez')).toMatchObject({ generations: 3, earliestYear: null })
    expect(open('skrindle')).toMatchObject({ generations: 1, earliestYear: { year: 1937 } })
  })

  it('test_an_open_surname_counts_its_longest_line_and_the_dead_date_it', () => {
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

    const base = { surname: 'Vexley', generations: 4, hasLegend: false }
    const born = { isEstimate: false, event: 'birth' }
    expect(open({ born: on(1840) })).toEqual({
      ...{ ...base, earliestYear: { ...born, year: 1840 }, isLastDated: true },
    })
    expect(open({})).toEqual({
      ...{ ...base, earliestYear: { ...born, year: 1870 }, isLastDated: false },
    })
  })

  it('test_a_surname_has_as_many_generations_whoever_is_alive', () => {
    const on = (year: number) => ({ year, formal: `+${year}`, original: null, placeId: null })
    const surname = 'Vexley'
    const card = (living: string[], policy: LivingPolicy) => {
      const tree = smallTree({
        viewer: { father: 'a', surname, living: true },
        a: { father: 'b', surname, born: on(1930) },
        b: { father: 'c', surname, born: on(1905) },
        c: { father: 'd', surname, born: on(1880) },
        d: { surname, born: on(1850) },
      })
      for (const person of tree.persons) person.living ||= living.includes(person.id)
      const engine = engineOf(redactLiving(tree, policy))
      return engine.answer({ kind: 'cardSurname', viewerId, key: 'vexley' })
    }
    for (const policy of ['full', 'name_only', 'hidden'] as const) {
      const dead = card([], policy)
      expect(dead).toMatchObject({ generations: 4, earliestYear: { year: 1850 } })
      for (const living of [['a'], ['b'], ['c'], ['a', 'b'], ['a', 'c'], ['a', 'b', 'c']]) {
        expect(card(living, policy), `${policy} ${living}`).toEqual(dead)
      }
      // Their year is not told, as that of somebody whom nobody dated.
      expect(card(['d'], policy)).toMatchObject({
        ...{ generations: 4, earliestYear: { year: 1880 }, isLastDated: false },
      })
      expect(card(['a', 'b', 'c', 'd'], policy)).toBeNull()
    }
  })

  it('test_a_card_splits_a_surname_field_where_the_page_does', () => {
    const on = (year: number) => ({ year, formal: `+${year}`, original: null, placeId: null })
    // Only her parents, who are alive, tell that her field holds two surnames.
    const tree = smallTree({
      viewer: { mother: 'mum', living: true },
      mum: { father: 'pa', mother: 'ma', surname: 'Vexley Ocultez', born: on(1960), died: 2001 },
      pa: { surname: 'Vexley Skrindle', living: true },
      ma: { surname: 'Ocultez Morp', living: true },
    })
    for (const policy of ['full', 'name_only', 'hidden'] as const) {
      const engine = engineOf(redactLiving(tree, policy))
      const page = engine.answer({ kind: 'surnameOrder', viewerId, level: 1 })
      const [, own] = page.surnames
      expect(own.surname).toBe(policy === 'hidden' ? 'Vexley Ocultez' : 'Vexley')
      expect(engine.answer({ kind: 'cardSurnames', viewerId, level: 1 })).toEqual({
        ...{ level: 1, surnames: [null, own.surname] },
      })
      const open = (key: string) => engine.answer({ kind: 'cardSurname', viewerId, key })
      const [key, other] =
        policy === 'hidden' ? ['vexley ocultez', 'vexley'] : ['vexley', 'vexley ocultez']
      expect(open(key), policy).toMatchObject({ surname: own.surname, generations: 2 })
      expect(open(other), policy).toBeNull()
      // Her mother is alive, and that nobody dead carries it as theirs is all a card needs.
      expect(open('ocultez'), policy).toBeNull()
    }
  })

  it('test_a_surname_on_a_card_is_written_as_somebody_dead_wrote_it', () => {
    const tree = smallTree({
      viewer: { mother: 'mum' },
      mum: { father: 'pa', surname: 'VÉXLEY', living: true },
      pa: { surname: 'Vexley', born: 1920, died: 1990 },
    })
    const engine = engineOf(tree)
    expect(engine.answer({ kind: 'cardSurnames', viewerId, level: 1 })?.surnames).toEqual([
      ...[null, 'Vexley'],
    ])
    expect(engine.answer({ kind: 'cardSurname', viewerId, key: 'vexley' })?.surname).toBe('Vexley')
  })

  it('test_a_surname_that_reaches_the_legend_says_so', () => {
    const tree = smallTree({
      viewer: { father: 'a', surname: 'Vexley' },
      a: { father: 'b', surname: 'Vexley', born: 1450 },
      b: { surname: 'Vexley', born: 950 },
    })
    const open = (legendCutoffYear: number) =>
      engineOf(tree).answer({ kind: 'cardSurname', viewerId, key: 'vexley', legendCutoffYear })
    expect(open(1400)).toMatchObject({ earliestYear: { year: 950 }, hasLegend: true })
    expect(open(900)).toMatchObject({ earliestYear: { year: 950 }, hasLegend: false })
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

  it('test_a_name_on_a_card_cannot_turn_the_words_around_it', () => {
    // An override of the direction, an isolate that nobody closes and a space without width.
    const engine = engineOf(
      family({ great: { givenName: '\u202eQuimbo\u2066', surname: 'Tarna\u200bblix' } })
    )
    const line = { branch: 'fathersFather', ranking: 'total' } as const

    expect(engine.answer({ kind: 'cardAncestor', viewerId, personId: 'great' })?.name).toBe(
      'Quimbo Tarnablix'
    )
    expect(engine.answer({ kind: 'cardLine', viewerId, ...line })?.end).toBe('Quimbo Tarnablix')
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
