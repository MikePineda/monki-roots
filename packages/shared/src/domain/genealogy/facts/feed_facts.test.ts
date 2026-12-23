import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CpuBudget } from '../../../testing/cpu_budget.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { syntheticTree } from '../../../testing/synthetic_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { feedFacts } from './feed_facts.ts'
import type { FeedFact } from './feed_facts.ts'
import { treeFacts } from './tree_facts.ts'

const RATES = { titledRate: 0.4, occupationRate: 0.15, otherNameRate: 0.3 }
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
    // The living share texts that nobody else has, and dates and places that would win.
    for (const person of tree.persons.filter(({ living, id }) => living && id !== viewerId)) {
      Object.assign(person, {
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
    for (const id of livingIds) assert.ok(!text.includes(id), `seed ${seed}`)
  }
  for (const kind of NEW_KINDS) assert.ok(told.has(kind), `${kind} was never told`)
})

test('test_an_empty_tree_tells_nothing_and_a_stranger_is_refused', () => {
  const graph = buildTreeGraph(smallTree({ me: {} }))

  assert.deepEqual(feedFacts(graph, 'me'), [])
  assert.throws(() => feedFacts(graph, 'nobody'), UnknownPersonError)
})

test('test_the_feed_of_100_000_persons_stays_within_its_budget', (t) => {
  const budget = new CpuBudget(2000)
  const tree = syntheticTree({
    ...{ personCount: 100_000, depth: 150, spineLength: 600, collapseRate: 0.3 },
    ...RATES,
  })
  const graph = buildTreeGraph(tree)

  const facts = budget.measure('feed facts', () => feedFacts(graph, tree.rootPersonId))

  t.diagnostic(budget.report())
  assert.ok(facts.length > 10)
  budget.assertKept()
})
