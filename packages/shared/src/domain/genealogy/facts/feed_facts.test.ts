import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cpuMsInTurns } from '../../../testing/cpu_ms_in_turns.ts'
import { smallEvent } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { syntheticTree } from '../../../testing/synthetic_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { feedFacts } from './feed_facts.ts'
import type { Person, Place, TreeGraph } from '../tree_graph.ts'
import type { FeedFact } from './feed_facts.ts'
import { treeFacts } from './tree_facts.ts'

const RATES = { titledRate: 0.3, occupationRate: 0.14, otherNameRate: 0.38 }
/** In the order of the feed. */
const NEW_KINDS: FeedFact['kind'][] = [
  'youngest_parent',
  'oldest_parent',
  'largest_family',
  'given_name_handed_down',
  'born_on_the_viewers_day',
  'born_and_died_in_different_countries',
  'century_with_most_ancestors',
  'parent_age_by_century',
  'known_ancestors_by_generation',
  'titled_ancestors',
  'most_common_occupation',
  'countries_of_origin',
  'farthest_birthplace',
  'most_common_surname',
]

/** At the two ends of the Earth, in countries where nobody else was. */
const BAIT_PLACES: Place[] = [
  { id: 'XY', countryCode: 'XY', lat: 89, lng: 0 },
  { id: 'XZ', countryCode: 'XZ', lat: -89, lng: 0 },
].map((place) => ({
  ...{ name: place.id, standardName: null, precision: 'point', approximate: false },
  ...place,
}))

function blank(person: Person): Person {
  return {
    ...person,
    ...{ givenName: '', surname: '', displayName: '', birth: null, death: null },
    ...{ titles: [], occupations: [], otherNames: [] },
  }
}

test('test_the_facts_of_the_cover_go_first_and_the_new_ones_keep_their_order', () => {
  const tree = syntheticTree({
    // A seed whose tree has something to say for each of them.
    ...{ seed: 21, personCount: 5000, depth: 12, spineLength: 30, livingGenerations: 1 },
    ...RATES,
  })
  const graph = buildTreeGraph(tree)
  const facts = feedFacts(graph, tree.rootPersonId)
  const cover = treeFacts(graph, tree.rootPersonId)

  assert.equal(cover.length, 5)
  assert.deepEqual(facts.slice(0, 5), cover)
  assert.deepEqual(
    facts.slice(5).map(({ kind }) => kind),
    NEW_KINDS
  )
})

test('test_feed_facts_never_name_a_living_person', () => {
  const told = new Set<string>()
  for (let seed = 1; seed <= 80; seed++) {
    const tree = syntheticTree({
      ...{ seed, personCount: 150, collapseRate: 0.3, livingGenerations: seed % 6 },
      ...RATES,
    })
    const viewerId = tree.rootPersonId
    tree.places.push(...BAIT_PLACES)
    // The living share texts that nobody else has, and dates and places that would win.
    for (const [at, person] of tree.persons
      .filter(({ living, id }) => living && id !== viewerId)
      .entries()) {
      const birthYear = [900, 1100, 1180][at % 3]
      Object.assign(person, {
        birth: smallEvent(`+${String(birthYear).padStart(4, '0')}-06-15`, 'XY'),
        death: smallEvent(`+${birthYear + 110}-06-15`, 'XZ'),
        givenName: 'Alive',
        surname: 'Alive',
        displayName: `Alive ${person.id}`,
        titles: ['Alive'],
        occupations: ['Alive'],
        otherNames: ['Alive'],
      })
    }
    const livingIds = tree.persons
      .filter(({ living, id }) => living && id !== viewerId)
      .map(({ id }) => id)
    const facts = feedFacts(buildTreeGraph(tree), viewerId)
    for (const { kind } of facts) told.add(kind)
    const text = JSON.stringify(facts, (_, value) =>
      typeof value === 'bigint' ? value.toString() : value
    )
    assert.doesNotMatch(text, /Alive/, `seed ${seed}`)
    assert.doesNotMatch(text, /X[YZ]/, `seed ${seed}`)
    for (const id of livingIds) assert.ok(!text.includes(id), `seed ${seed}`)

    // Not even a number depends on what is recorded about them.
    const living = new Set(livingIds)
    const persons = tree.persons.map((person) => (living.has(person.id) ? blank(person) : person))
    assert.deepEqual(facts, feedFacts(buildTreeGraph({ ...tree, persons }), viewerId))
  }
  for (const kind of NEW_KINDS) assert.ok(told.has(kind), `${kind} was never told`)
})

test('test_feed_facts_survive_structured_clone', () => {
  const tree = syntheticTree({ seed: 21, personCount: 5000, depth: 12, spineLength: 30, ...RATES })
  const facts = feedFacts(buildTreeGraph(tree), tree.rootPersonId)

  assert.deepEqual(structuredClone(facts), facts)
  const bigints = facts.flatMap((fact) =>
    Object.entries(fact).flatMap(([field, value]) =>
      typeof value === 'bigint' ? [`${fact.kind}.${field}`] : []
    )
  )
  assert.deepEqual(bigints, ['ancestors_reached_by_several_paths.pathCount'])
  // Nothing but that one stops JSON, at any depth.
  assert.doesNotThrow(() =>
    JSON.stringify(facts.filter(({ kind }) => kind !== 'ancestors_reached_by_several_paths'))
  )
})

test('test_an_empty_tree_tells_nothing_and_a_stranger_is_refused', () => {
  const graph = buildTreeGraph(smallTree({ me: {} }))

  assert.deepEqual(feedFacts(graph, 'me'), [])
  assert.throws(() => feedFacts(graph, 'nobody'), UnknownPersonError)
})

/** For a tree of 100,000 persons, in milliseconds of the processor. */
const FEED_BUDGET_MS = 2000

/**
 * The feed of a graph, and every round of working it out. The cheapest is the cost of the
 * code; the others also pay for what else the machine is doing.
 */
function timedFeed(graph: TreeGraph, viewerId: string) {
  let facts: FeedFact[] = []
  const { feed } = cpuMsInTurns(5, () => {
    // A graph of its own each time, or the facts would remember the answers.
    const fresh = { ...graph }
    return { feed: () => (facts = feedFacts(fresh, viewerId)) }
  })
  return { facts, cheapest: feed[0], report: `rounds of ${feed.map(Math.round).join(', ')} ms` }
}

test('test_the_feed_of_100_000_persons_stays_within_its_budget', (t) => {
  const tree = syntheticTree({
    ...{ personCount: 100_000, depth: 150, spineLength: 600, collapseRate: 0.3 },
    ...RATES,
  })
  const graph = buildTreeGraph(tree)

  const { facts, cheapest, report } = timedFeed(graph, tree.rootPersonId)

  t.diagnostic(report)
  assert.ok(facts.length > 10)
  assert.ok(cheapest <= FEED_BUDGET_MS, report)
})

test('test_the_feed_of_a_collapsed_chain_of_100_000_persons_stays_within_its_budget', (t) => {
  // Everybody's parents are the next two: the paths to the last have 20,000 digits.
  const count = 100_000
  const id = (n: number) => `n${n}`
  const persons = Object.fromEntries(
    Array.from({ length: count }, (_, n) => [
      id(n),
      {
        ...(n + 1 < count && { father: id(n + 1) }),
        ...(n + 2 < count && { mother: id(n + 2) }),
      },
    ])
  )
  const graph = buildTreeGraph(smallTree(persons))

  const { facts, cheapest, report } = timedFeed(graph, id(0))

  t.diagnostic(report)
  assert.ok(facts.some(({ kind }) => kind === 'known_ancestors_by_generation'))
  assert.ok(cheapest <= FEED_BUDGET_MS, report)
})

/**
 * Twice what a laptop needs, which is 81 to 91 passes. It was 470 to 590 when each
 * generator walked the tree on its own. A slower processor is slower at both, so
 * unlike the budgets in milliseconds it says little about the machine.
 */
const MOST_PASSES = 180

test('test_the_feed_costs_no_more_than_a_few_passes_over_the_tree', (t) => {
  const tree = syntheticTree({
    ...{ personCount: 100_000, depth: 150, spineLength: 600, collapseRate: 0.3 },
    ...RATES,
  })
  const graph = buildTreeGraph(tree)
  let years = 0
  // One pass is too short to measure.
  const passes = 20
  // A pass and the feed take turns, so a busy machine slows both down alike. The middle
  // round of each: the engine runs some passes twice as fast, and the bound is for the others.
  const { passes: passTimes, feed: feedTimes } = cpuMsInTurns(9, () => {
    // A graph of its own each time, or the facts would remember the answers.
    const fresh = { ...graph }
    return {
      passes: () => {
        for (let pass = 0; pass < passes; pass++) {
          for (const { birth } of tree.persons) years += birth?.year ?? 0
        }
      },
      feed: () => feedFacts(fresh, tree.rootPersonId),
    }
  })
  const [passMs, feedMs] = [passTimes[4] / passes, feedTimes[4]]

  const report = `${(feedMs / passMs).toFixed(0)} passes: ${feedMs.toFixed(0)} ms of ${passMs.toFixed(2)} ms each`
  t.diagnostic(report)
  assert.notEqual(years, 0)
  assert.ok(feedMs <= passMs * MOST_PASSES, report)
})
