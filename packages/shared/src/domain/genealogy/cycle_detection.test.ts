import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SeededRandom } from '../../testing/seeded_random.ts'
import { syntheticTree } from '../../testing/synthetic_tree.ts'
import { cutCycles } from './cycle_detection.ts'
import type { CycleCutOptions } from './cycle_detection.ts'
import { ancestorGenerations } from './generations.ts'
import { bestKnownYear } from './known_year.ts'
import { buildTreeGraph } from './tree_graph.ts'
import type { ParentLink, Person, TreeData } from './tree_graph.ts'

/** `links('a>b')`: b is a parent of a. */
function links(...pairs: string[]): ParentLink[] {
  return pairs.map((pair) => {
    const [childId, parentId] = pair.split('>')
    return { childId, parentId, role: 'unknown', lineage: 'unknown', preferred: true }
  })
}

/** Persons known only by a birth year. */
function bornIn(years: Record<string, number>): Person[] {
  return Object.entries(years).map(([id, year]) => ({
    id,
    givenName: id,
    surname: '',
    displayName: id,
    gender: 'unknown',
    living: false,
    birth: { year, formal: null, original: null, placeId: null },
    death: null,
    sourceCount: null,
  }))
}

const cuts = (parentLinks: ParentLink[], options?: CycleCutOptions) =>
  cutCycles(parentLinks, options).warnings.map(
    ({ cutLink, reason }) => `${cutLink.childId}>${cutLink.parentId} ${reason}`
  )

test('test_a_tree_without_cycles_keeps_every_link', () => {
  const all = links('a>b', 'a>c', 'b>d', 'c>d')
  assert.deepEqual(cutCycles(all), { links: all, warnings: [] })
})

test('test_a_cycle_of_two_is_cut_at_the_link_that_returns_to_its_start', () => {
  const all = links('b>a', 'a>b')
  assert.deepEqual(cutCycles(all), {
    links: [all[1]],
    warnings: [
      {
        kind: 'cycle_cut',
        reason: 'back_edge',
        cycleLength: 2,
        sampleIds: ['b', 'a'],
        cutLink: all[0],
      },
    ],
  })
})

test('test_a_cycle_of_five_is_cut_at_the_link_that_returns_to_its_start', () => {
  const all = links('d>e', 'e>b', 'b>c', 'c>a', 'a>d', 'x>d')
  const { warnings, links: kept } = cutCycles(all)
  assert.equal(kept.length, 5)
  assert.deepEqual(warnings, [
    {
      kind: 'cycle_cut',
      reason: 'back_edge',
      cycleLength: 5,
      sampleIds: ['c', 'a', 'd', 'e', 'b'],
      cutLink: all[3],
    },
  ])
})

test('test_the_search_starts_at_the_root', () => {
  assert.deepEqual(cuts(links('d>e', 'e>b', 'b>c', 'c>a', 'a>d', 'x>d'), { rootId: 'x' }), [
    'a>d back_edge',
  ])
})

test('test_fathers_are_visited_before_mothers', () => {
  // Both ways lead to the other parent, so the first one visited decides the cut.
  const all = links('me>a', 'me>b', 'a>b', 'b>a')
  all[0].role = 'mother'
  all[1].role = 'father'
  assert.deepEqual(cuts(all, { rootId: 'me' }), ['a>b back_edge'])
  all[0].role = 'father'
  all[1].role = 'mother'
  assert.deepEqual(cuts(all, { rootId: 'me' }), ['b>a back_edge'])
})

test('test_a_person_who_is_their_own_parent_is_a_cycle_of_one', () => {
  const { warnings } = cutCycles(links('a>a', 'a>b'))
  assert.deepEqual(
    warnings.map(({ cycleLength, sampleIds }) => ({ cycleLength, sampleIds })),
    [{ cycleLength: 1, sampleIds: ['a'] }]
  )
})

test('test_separate_cycles_are_all_cut', () => {
  assert.deepEqual(cuts(links('a>b', 'b>a', 'c>d', 'd>c')), ['b>a back_edge', 'd>c back_edge'])
})

test('test_the_chronologically_impossible_link_is_cut_instead_of_the_back_edge', () => {
  const all = links('me>dad', 'dad>gramps', 'gramps>dad')
  // From the root the back edge is gramps>dad; here dad>gramps is the false one.
  const persons = bornIn({ me: 1900, dad: 1810, gramps: 1840 })
  const { links: kept, warnings } = cutCycles(all, { rootId: 'me', persons })
  assert.deepEqual(kept, [all[0], all[2]])
  assert.deepEqual(warnings, [
    {
      kind: 'cycle_cut',
      reason: 'impossible_dates',
      cycleLength: 2,
      sampleIds: ['dad', 'gramps'],
      cutLink: all[1],
    },
  ])
})

test('test_the_most_impossible_link_of_a_cycle_is_cut', () => {
  const persons = bornIn({ a: 1700, b: 1710, c: 1780, d: 1650 })
  // a>b is off by 10, b>c by 70, d>a by 50.
  assert.deepEqual(cuts(links('a>b', 'b>c', 'c>d', 'd>a'), { persons }), ['b>c impossible_dates'])
})

test('test_equally_impossible_links_are_cut_at_the_smallest_child_id', () => {
  const persons = bornIn({ a: 1700, b: 1650, c: 1700, d: 1650 })
  assert.deepEqual(cuts(links('a>b', 'b>c', 'c>d', 'd>a'), { persons }), ['b>c impossible_dates'])
})

test('test_a_parent_born_in_the_same_year_as_the_child_is_impossible', () => {
  const persons = bornIn({ a: 1700, b: 1700 })
  assert.deepEqual(cuts(links('a>b', 'b>a'), { persons }), ['a>b impossible_dates'])
})

test('test_an_impossible_back_edge_says_so', () => {
  const persons = bornIn({ a: 1900, b: 1870 })
  assert.deepEqual(cuts(links('a>b', 'b>a'), { persons }), ['b>a impossible_dates'])
})

test('test_links_with_an_unknown_year_are_never_called_impossible', () => {
  assert.deepEqual(cuts(links('a>b', 'b>a'), { persons: bornIn({ a: 1700 }) }), ['b>a back_edge'])
})

test('test_impossible_links_outside_a_cycle_are_kept', () => {
  assert.deepEqual(cuts(links('a>b'), { persons: bornIn({ a: 1700, b: 1900 }) }), [])
})

test('test_links_that_are_not_preferred_are_neither_followed_nor_cut', () => {
  const all = links('a>b', 'b>a')
  all[1].preferred = false
  assert.deepEqual(cutCycles(all), { links: all, warnings: [] })
})

/** Shuffled and with ids that say nothing about age, as in a real export. */
function scattered(tree: TreeData, seed: number): TreeData {
  const random = new SeededRandom(seed)
  const newId = new Map(tree.persons.map(({ id }) => [id, `${random.next()}`.slice(2) + id]))
  const rename = (id: string) => newId.get(id)!
  return {
    ...tree,
    rootPersonId: rename(tree.rootPersonId),
    persons: tree.persons.map((person) => ({ ...person, id: rename(person.id) })),
    parentLinks: tree.parentLinks.map((link) => ({
      ...link,
      childId: rename(link.childId),
      parentId: rename(link.parentId),
    })),
    couples: [],
  }
}

test('test_one_false_link_in_a_collapsed_tree_costs_exactly_one_cut', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const tree = scattered(
      syntheticTree({ seed, personCount: 20_000, depth: 40, collapseRate: 0.3 }),
      seed
    )
    const spans = ancestorGenerations(buildTreeGraph(tree), tree.rootPersonId)
    const dated = tree.persons.filter((person) => bestKnownYear(person) !== null)
    // Somebody near the root becomes the parent of somebody at the far end.
    const parent = dated.find(({ id }) => spans.get(id)?.min === 2)!
    const child = dated.find(({ id }) => (spans.get(id)?.min ?? 0) >= 30)!
    const falseLink: ParentLink = {
      childId: child.id,
      parentId: parent.id,
      role: 'father',
      lineage: 'unknown',
      preferred: true,
    }
    const { links: kept, warnings } = cutCycles([falseLink, ...tree.parentLinks], {
      rootId: tree.rootPersonId,
      persons: tree.persons,
    })
    assert.deepEqual(
      warnings.map(({ cutLink, reason }) => ({ cutLink, reason })),
      [{ cutLink: falseLink, reason: 'impossible_dates' }],
      `seed ${seed}`
    )
    assert.deepEqual(kept, tree.parentLinks)
  }
})

test('test_cuts_are_identical_for_any_input_order', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const random = new SeededRandom(seed)
    const all = links(
      ...Array.from({ length: 14 }, () => `p${random.between(1, 8)}>p${random.between(1, 8)}`)
    )
    for (const link of all) link.role = random.pick(['father', 'mother', 'unknown'])
    const persons = bornIn({ p1: 1700, p2: 1720, p4: 1650, p5: 1700, p7: 1800 })
    const shuffled = all
      .map((link) => ({ link, at: random.next() }))
      .sort((a, b) => a.at - b.at)
      .map(({ link }) => link)
    assert.deepEqual(
      cutCycles(shuffled, { persons: [...persons].reverse() }).warnings,
      cutCycles(all, { persons }).warnings,
      `seed ${seed}`
    )
  }
})

test('test_a_cycle_of_fifty_thousand_does_not_overflow_the_stack', () => {
  const count = 50_000
  const id = (n: number) => `n${String(n % count).padStart(6, '0')}`
  const { warnings } = cutCycles(
    links(...Array.from({ length: count }, (_, n) => `${id(n)}>${id(n + 1)}`))
  )
  assert.equal(warnings.length, 1)
  assert.equal(warnings[0].cycleLength, count)
  // Enough to look at; the whole cycle would make every warning as long as the tree.
  const { childId } = warnings[0].cutLink
  assert.deepEqual(warnings[0].sampleIds, [childId, ...[0, 1, 2, 3, 4, 5, 6].map(id)])
  assert.equal(warnings[0].cutLink.parentId, id(0))
})
