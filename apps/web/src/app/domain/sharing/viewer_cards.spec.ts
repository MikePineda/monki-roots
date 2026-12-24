import { redactLiving, type FeedFact, type LivingPolicy, type TreeData } from '@monkiroots/shared'
import {
  cpuMsInTurns,
  smallTree,
  syntheticTree,
  type SmallTreePerson,
} from '@monkiroots/shared/testing'
import { catalogText } from '../../../testing/catalog-text'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { bornInAll } from '../origins/origin_counts'
import { sayCard } from './share_card'
import { timelineShareCard } from './timeline_share_card'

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
    expect(engine.answer({ kind: 'cardSky', viewerId })).toBeNull()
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

  it('test_the_card_of_the_sky_has_a_star_for_everybody_recorded_alive_or_not', () => {
    const skyOf = (tree: TreeData) => engineOf(tree).answer({ kind: 'cardSky', viewerId })
    const tree = family()
    const sky = skyOf(tree)!

    expect(Array.from(sky.hangsFrom)).toEqual([-1, 0, 0, 1, 1, 3])
    // The same numbers as the card of the tree in numbers.
    const { ancestors, generations } = engineOf(tree).answer({ kind: 'cardNumbers', viewerId })!
    expect([sky.ancestors, sky.generations]).toEqual([ancestors, generations])
    const dead = family()
    for (const person of dead.persons) person.living = false
    expect(skyOf(dead)).toEqual(sky)
  })

  it('test_the_card_of_the_sky_does_not_say_who_is_a_legend_or_reached_twice', () => {
    const tree = (year: number) => family({ great: { born: year, died: year + 50 } })
    const [old, late] = [900, 1900].map((year) =>
      engineOf(tree(year)).answer({ kind: 'cardSky', viewerId })
    )
    expect(old).toEqual(late)
    expect(Object.keys(old!).sort()).toEqual(
      ['ancestors', 'generations', 'hangsFrom', 'magnitudes', 'x', 'y'].sort()
    )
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

  it('test_the_timeline_card_counts_somebody_alive_like_a_dead_one_without_dates', () => {
    const card = (herFather: SmallTreePerson, policy: LivingPolicy) => {
      const tree = smallTree({
        viewer: { father: 'dad', mother: 'mum', living: true },
        dad: { givenName: 'Quimbo', born: 1945, died: 2015 },
        mum: { father: 'gf', givenName: 'Alivio', born: 1950, died: 2010 },
        gf: herFather,
      })
      const asked = { viewerId, year: 1960, untilYear: 2026 }
      return engineOf(redactLiving(tree, policy)).answer({ kind: 'cardTimeline', ...asked })
    }
    for (const policy of ['full', 'name_only', 'hidden'] as const) {
      const unrecorded = card({}, policy)
      expect(unrecorded, policy).toMatchObject({ alive: 3, hasEstimates: true })
      expect(Math.max(...unrecorded!.periods.map(({ total }) => total))).toBe(3)
      expect(card({ living: true }, policy)).toEqual(unrecorded)
      // Not by their own year, which the page does use under `full`.
      expect(card({ living: true, born: 1955 }, policy)).toEqual(unrecorded)
    }
  })

  it('test_the_timeline_card_says_that_years_are_worked_out_only_when_one_is', () => {
    const linesWith = (gf: SmallTreePerson) => {
      const tree = smallTree({
        viewer: { father: 'dad' },
        dad: { father: 'gf', born: 1930, died: 2001 },
        gf,
      })
      const asked = { viewerId, year: 1940, untilYear: 2026 }
      const card = engineOf(tree).answer({ kind: 'cardTimeline', ...asked })!
      return sayCard(timelineShareCard(card, 'es'), (text) => catalogText(text, 'es')).lines
    }
    const alive = 'En 1940 vivían 2 de mis antepasados.'
    const estimates = 'Cuando falta una fecha, la calculo.'

    expect(linesWith({ born: 1900, died: 1970 })).toEqual([alive])
    expect(linesWith({ died: 1970 }), 'one birth is missing').toEqual([alive, estimates])
    expect(linesWith({ born: 1900 }), 'one death is missing').toEqual([alive, estimates])
  })

  it('test_a_timeline_card_needs_somebody_who_died', () => {
    const ask = (tree: TreeData) =>
      engineOf(tree).answer({ kind: 'cardTimeline', viewerId, year: 1970, untilYear: 2026 })

    expect(ask(family())).toMatchObject({ year: 1970, alive: 1 })
    const alone = { viewer: { father: 'dad', born: 1990, died: 2020 }, dad: { living: true } }
    expect(ask(smallTree(alone))).toBeNull()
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

    // Whoever is in the place tells it, or nobody: also with somebody dead farther up the line.
    expect(listed(2)).toEqual({ level: 2, surnames: [null, null, 'Skrindle', null] })
    expect(listed(1)).toBeNull()
    expect(listed(3)?.surnames.filter((one) => one !== null)).toEqual(['Ocultez'])
    expect(open('latente')).toBeNull()
    // The son and the grandson who are alive are steps of the line.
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
      // The line ends with the farthest one who died.
      expect(card(['d'], policy)).toMatchObject({
        ...{ generations: 3, earliestYear: { year: 1880 }, isLastDated: true },
      })
      expect(card(['a', 'b', 'c', 'd'], policy)).toBeNull()
    }
  })

  it('test_the_list_and_the_count_of_a_surname_together_do_not_tell_who_is_alive', () => {
    const vexley = { surname: 'Vexley', born: 1950, died: 2010 }
    /** Her father is at the end of the line, or in the middle of it. */
    const beyond = (gf: SmallTreePerson) => ({
      viewer: { father: 'dad', mother: 'mum', surname: 'Glim' },
      dad: { father: 'grandpa', surname: 'Glim', born: 1948, died: 2001 },
      grandpa: { surname: 'Glim', born: 1920, died: 1980 },
      mum: { ...vexley, father: 'gf' },
      gf,
    })
    const below = (mum: SmallTreePerson) => ({
      viewer: { mother: 'mum', surname: 'Glim' },
      mum: { ...mum, father: 'gf' },
      gf: { ...vexley, born: 1920 },
    })
    const between = (gf: SmallTreePerson) => ({
      ...beyond({ ...gf, father: 'far' }),
      far: { ...vexley, born: 1890, died: 1950 },
    })
    const cards = (persons: Record<string, SmallTreePerson>, policy: LivingPolicy) => {
      const engine = engineOf(redactLiving(smallTree(persons), policy))
      return {
        lists: ([1, 2, 3] as const).map((level) =>
          engine.answer({ kind: 'cardSurnames', viewerId, level })
        ),
        one: engine.answer({ kind: 'cardSurname', viewerId, key: 'vexley' }),
      }
    }
    for (const policy of ['full', 'name_only', 'hidden'] as const) {
      for (const [family, generations] of [
        [beyond, 1],
        [below, 2],
        [between, 3],
      ] as const) {
        const unsurnamed = cards(family({}), policy)
        expect(unsurnamed.one, family.name).toMatchObject({ generations })
        expect(cards(family({ surname: 'Vexley', living: true }), policy)).toEqual(unsurnamed)
      }
      // Another surname on record ends the line, as on the page.
      expect(cards(between({ surname: 'Morp' }), policy).one).toMatchObject({ generations: 1 })
    }
  })

  it('test_a_surname_card_never_uses_what_the_living_tell_of_a_field', () => {
    // Only her parents, who are alive, tell that her field holds two surnames.
    const tree = smallTree({
      viewer: { mother: 'mum', living: true },
      mum: { father: 'pa', mother: 'ma', surname: 'Vexley Ocultez', born: 1960, died: 2001 },
      pa: { surname: 'Vexley Skrindle', living: true },
      ma: { surname: 'Ocultez Morp', living: true },
    })
    for (const policy of ['full', 'name_only', 'hidden'] as const) {
      const engine = engineOf(redactLiving(tree, policy))
      expect(engine.answer({ kind: 'cardSurnames', viewerId, level: 1 })).toEqual({
        ...{ level: 1, surnames: [null, 'Vexley Ocultez'] },
      })
      const open = (key: string) => engine.answer({ kind: 'cardSurname', viewerId, key })
      expect(open('vexley ocultez'), policy).toMatchObject({ generations: 1 })
      // The page may open this one. Its card would say that a relative with no surname has it.
      expect(open('vexley'), policy).toBeNull()
    }
  })

  it('test_a_surname_on_a_card_is_written_as_its_farthest_carrier_who_died', () => {
    const tree = smallTree({
      viewer: { mother: 'mum' },
      mum: { father: 'pa', surname: 'VÉXLEY', living: true },
      pa: { father: 'far', surname: 'Véxley', born: 1920, died: 1990 },
      far: { father: 'older', surname: 'Vexley', born: 1890, died: 1950 },
      older: { surname: 'VEXLEY', living: true, born: 1860 },
    })
    // A living carrier gives neither the year, nor the spelling, nor a step beyond the last one.
    expect(engineOf(tree).answer({ kind: 'cardSurname', viewerId, key: 'vexley' })).toMatchObject({
      ...{ surname: 'Vexley', generations: 3, earliestYear: { year: 1890 }, isLastDated: true },
    })
  })

  it('test_only_the_carriers_of_a_surname_date_it_and_make_it_a_legend', () => {
    const vexley = { surname: 'Vexley' }
    const open = (between: number, farthest: SmallTreePerson) =>
      engineOf(
        smallTree({
          viewer: { father: 'a' },
          a: { ...vexley, father: 'b', born: 1900 },
          b: { father: 'c', born: between },
          c: { ...vexley, ...farthest },
        })
      ).answer({ kind: 'cardSurname', viewerId, key: 'vexley', legendCutoffYear: 1400 })

    expect(open(1870, {})).toMatchObject({
      ...{ generations: 3, earliestYear: { year: 1900 }, isLastDated: false, hasLegend: false },
    })
    expect(open(900, { born: 1840 })).toMatchObject({
      ...{ generations: 3, earliestYear: { year: 1840 }, isLastDated: true, hasLegend: false },
    })
  })

  it('test_of_two_equally_long_lines_of_a_surname_the_dated_one_is_told', () => {
    const surname = 'Vexley'
    const open = (nearest: SmallTreePerson, other: SmallTreePerson) =>
      engineOf(
        smallTree({
          viewer: { father: 'a', mother: 'm' },
          ...{ a: { surname, father: 'a2' }, a2: { father: 'a3', ...nearest }, a3: { surname } },
          ...{ m: { surname, father: 'm2' }, m2: { surname, father: 'm3' }, m3: other },
        })
      ).answer({ kind: 'cardSurname', viewerId, key: 'vexley' })

    const dated = { generations: 3, earliestYear: { year: 1850 } }
    expect(open({ surname }, { surname, born: 1850 })).toMatchObject(dated)
    // The year of a step without the surname is not one the card can tell.
    expect(open({ born: 1870 }, { surname, born: 1850 })).toMatchObject(dated)
  })

  it('test_the_cards_follow_another_legend_cutoff_of_the_same_tree', () => {
    const engine = engineOf(
      smallTree({ viewer: { father: 'a' }, a: { surname: 'Vexley', born: 950 } })
    )
    const isLegend = (legendCutoffYear: number) =>
      engine.answer({ kind: 'cardSurname', viewerId, key: 'vexley', legendCutoffYear })?.hasLegend
    expect([1400, 900, 1400].map(isLegend)).toEqual([true, false, true])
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
    const snapshot = fictionalSnapshot(tree)
    const { rows } = new TreeQueryEngine(snapshot).answer({
      ...{ kind: 'surnameRanking', viewerId, text: null, page: 0 },
    })
    // An engine remembers its answers, so each round has a new one. The cheapest round is
    // the cost of the code; the others also pay for what else the machine is doing.
    const times = cpuMsInTurns(5, () => {
      const engine = new TreeQueryEngine(snapshot)
      return {
        'every drawn card': () => {
          engine.answer({ kind: 'cardFan', viewerId })
          engine.answer({ kind: 'cardGenerations', viewerId })
          engine.answer({ kind: 'cardOrigins', viewerId })
          engine.answer({ kind: 'cardSurnames', viewerId, level: 4 })
          for (const { key } of rows) engine.answer({ kind: 'cardSurname', viewerId, key })
          for (const { id } of tree.persons.slice(0, 50)) {
            engine.answer({ kind: 'cardAncestor', viewerId, personId: id })
          }
        },
        'slide over 100 years': () => {
          for (let year = 1500; year < 1600; year++) {
            engine.answer({ kind: 'cardTimeline', viewerId, year, untilYear: 2026 })
          }
        },
      }
    })
    const report = Object.entries(times).map(([name, [ms]]) => `${name}: ${ms.toFixed(0)} ms`)
    console.info(`35,000 persons: ${report.join(', ')}`)
    const total = times['every drawn card'][0] + times['slide over 100 years'][0]
    expect(total, report.join(', ')).toBeLessThanOrEqual(4000)
  })
})
