import { feedFacts } from '@monkiroots/shared'
import {
  cpuMsInTurns,
  smallTree,
  syntheticTree,
  type SmallTreePerson,
} from '@monkiroots/shared/testing'
import { fictionalFamily } from '../../../testing/fictional-family'
import { annotateTree, withLegendCutoff } from '../tree/annotated_tree'
import { LineEndLists } from './line_end_lists'
import { LINE_ENDS_PAGE } from './line_ends_address'

const lists = (tree = fictionalFamily(), viewerId = 'root') =>
  new LineEndLists(annotateTree(tree), viewerId)
const ids = (rows: readonly { id: string }[]) => rows.map(({ id }) => id)

/** `count` fathers' mothers in a row: each generation of the line has one end. */
function manyEnds(count: number) {
  const persons: Record<string, SmallTreePerson> = {}
  for (let at = 0; at < count; at++) {
    persons[`p${at}`] = { father: `p${at + 1}`, mother: `m${at + 1}` }
  }
  return smallTree(persons)
}

describe('LineEndLists', () => {
  it('test_line_ends_are_listed_nearest_first', () => {
    const { rows } = lists().page('ends', null, 0)

    expect(rows.map(({ id, generation }) => [id, generation])).toEqual([
      ['grandma', 2],
      ['myth', 5],
    ])
    const tree = syntheticTree({ seed: 3, personCount: 400 })
    const large = lists(tree, tree.rootPersonId)
    const generations = large.page('ends', null, 0).rows.map(({ generation }) => generation)
    expect(generations.length).toBeGreaterThan(10)
    expect(generations).toEqual([...generations].sort((a, b) => a - b))
  })

  it('test_half_open_ends_are_listed_apart', () => {
    const { rows, total } = lists().page('halfOpen', null, 0)

    expect(total).toBe(5)
    expect(rows.map(({ id, missing }) => [id, missing])).toEqual([
      ['mum', 'mother'],
      ...['grandpa', 'mumsDad', 'founder', 'undated'].map((id) => [id, 'mother']),
    ])
    expect(lists().page('ends', null, 0).rows[0].missing).toBeNull()
  })

  it('test_the_list_can_be_filtered_by_grandparent', () => {
    const through = (branch: Parameters<LineEndLists['page']>[1]) =>
      ids(lists().page('ends', branch, 0).rows)

    expect(through('fathersFather')).toEqual(['myth'])
    expect(through('fathersMother')).toEqual(['grandma'])
    expect(through('mothersFather')).toEqual(['myth'])
    expect(through('mothersMother')).toEqual([])
    // `myth` is reached through two grandparents, `grandma` is one.
    expect(
      lists()
        .page('ends', null, 0)
        .rows.map(({ branch }) => branch)
    ).toEqual(['fathersMother', null])
  })

  it('test_the_engine_pages_the_ends', () => {
    const line = lists(manyEnds(120), 'p0')
    const pages = [0, 1, 2, 3].map((page) => line.page('ends', null, page))

    expect(pages.map(({ rows }) => rows.length)).toEqual([LINE_ENDS_PAGE, LINE_ENDS_PAGE, 21, 0])
    expect(new Set(pages.flatMap(({ rows }) => ids(rows))).size).toBe(121)
    expect(new Set(pages.map(({ total }) => total))).toEqual(new Set([121]))
  })

  it('test_each_grandparent_says_how_many_lines_end_there_and_how_near', () => {
    expect(lists().summary()).toMatchObject({ ends: 2, halfOpen: 5 })
    expect(
      lists()
        .summary()
        .grandparents.map(({ branch, known, givenName, ends, nearestGeneration }) => [
          ...[branch, known, givenName, ends, nearestGeneration],
        ])
    ).toEqual([
      ['fathersFather', true, 'Íñigo', 1, 5],
      ['fathersMother', true, 'Brisella', 1, 2],
      ['mothersFather', true, 'Yortu', 1, 5],
      ['mothersMother', false, '', 0, null],
    ])
  })

  it('test_a_row_says_who_when_where_and_how_far_to_trust_it', () => {
    const tree = fictionalFamily()
    const person = (id: string) => tree.persons.find((one) => one.id === id)!
    person('grandma').sourceCount = 0
    person('grandma').birth = { ...person('grandma').birth!, formal: 'A+1922', placeId: 'P1' }
    const row = () => lists(tree).page('ends', 'fathersMother', 0).rows[0]

    expect(row()).toEqual({
      ...{ id: 'grandma', name: 'Brisella Skrindle', gender: 'female', living: false },
      ...{ generation: 2, kinship: { es: 'abuela', en: 'grandmother' } },
      year: { year: 1922, isEstimate: true },
      country: { countryCode: 'XA', approximate: false },
      ...{ trust: 'unsourced', branch: 'fathersMother', missing: null },
    })
    person('grandma').sourceCount = null
    expect(row().trust).toBe('uncounted')
    person('grandma').sourceCount = 2
    expect(row().trust).toBe('documented')
    const strict = withLegendCutoff(annotateTree(tree), 1950)
    expect(new LineEndLists(strict, 'root').page('ends', 'fathersMother', 0).rows[0].trust).toBe(
      'legendary'
    )
  })

  it('test_nothing_is_estimated_about_a_living_person', () => {
    const tree = fictionalFamily()
    const grandma = tree.persons.find(({ id }) => id === 'grandma')!
    Object.assign(grandma, { living: true, birth: null })

    expect(lists(tree).page('ends', 'fathersMother', 0).rows[0]).toMatchObject({
      ...{ id: 'grandma', living: true, year: null },
    })
  })

  it('test_known_of_expected_is_counted_for_twelve_generations', () => {
    const { generations } = lists().summary()

    expect(generations).toHaveLength(12)
    expect(generations.map(({ known }) => known)).toEqual([2, 3, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0])
    expect(generations.at(-1)).toEqual({ generation: 12, known: 0, expected: 4096 })
  })

  it('test_the_lists_of_100_000_persons_stay_within_their_budget', () => {
    const tree = syntheticTree({
      ...{ seed: 5, personCount: 100_000, depth: 40, collapseRate: 0.2 },
    })
    const annotated = annotateTree(tree)

    // A graph of its own each round, or it would remember the answers. The cheapest round is
    // the cost of the code; the others also pay for what else the machine is doing.
    const { lists: times } = cpuMsInTurns(5, () => {
      const fresh = { ...annotated, graph: { ...annotated.graph } }
      return {
        lists: () => {
          const line = new LineEndLists(fresh, tree.rootPersonId)
          line.summary()
          line.page('ends', null, 0)
          line.page('halfOpen', 'fathersFather', 3)
        },
      }
    })
    const report = `lists and two pages, rounds of ${times.map(Math.round).join(', ')} ms`
    console.info(report)

    expect(times[0], report).toBeLessThanOrEqual(1500)
  })

  it('test_the_generations_agree_with_the_fact_of_the_feed', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const tree = syntheticTree({ seed, personCount: 300, collapseRate: 0.3 })
      const { generations } = lists(tree, tree.rootPersonId).summary()
      const fact = feedFacts(annotateTree(tree).graph, tree.rootPersonId).find(
        ({ kind }) => kind === 'known_ancestors_by_generation'
      )
      if (fact?.kind !== 'known_ancestors_by_generation') continue
      for (const layer of [fact.lastComplete, fact.firstSparse]) {
        if (layer && layer.generation <= 12) expect(generations).toContainEqual(layer)
      }
    }
  })
})
