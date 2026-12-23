import type { FeedFact, TreeData } from '@monkiroots/shared'
import { smallTree, type SmallTreePerson } from '@monkiroots/shared/testing'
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
