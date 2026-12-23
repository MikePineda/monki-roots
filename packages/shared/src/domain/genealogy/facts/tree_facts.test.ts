import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { syntheticTree } from '../../../testing/synthetic_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { treeFacts } from './tree_facts.ts'

test('test_a_full_tree_tells_every_kind_of_fact', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'dad', mother: 'mum', living: true },
      dad: { father: 'grandpa', givenName: 'Zorvan' },
      mum: { father: 'x' },
      grandpa: { father: 'x', givenName: 'Zorvan' },
      x: { born: 1700, died: 1790 },
    })
  )

  assert.deepEqual(
    treeFacts(graph, 'me').map(({ kind }) => kind),
    [
      'oldest_ancestor',
      'longest_lived_ancestor',
      'most_repeated_given_name',
      'ancestors_reached_by_several_paths',
      'deepest_line_by_grandparent',
    ]
  )
})

test('test_no_fact_names_a_living_person', () => {
  let told = 0
  for (let seed = 1; seed <= 60; seed++) {
    const tree = syntheticTree({
      seed,
      personCount: 80,
      collapseRate: 0.4,
      livingGenerations: seed % 6,
    })
    // Every living person gets a name nobody else has, and old dates that would win.
    for (const person of tree.persons.filter(({ living }) => living)) {
      person.givenName = `Alive ${person.id}`
      person.displayName = `Alive ${person.id}`
      person.birth = { year: -900, formal: null, original: null, placeId: null }
      person.death = { year: -800, formal: null, original: null, placeId: null }
    }
    const facts = treeFacts(buildTreeGraph(tree), tree.rootPersonId)
    told += facts.length
    const text = JSON.stringify(facts, (_, value) =>
      typeof value === 'bigint' ? value.toString() : value
    )
    assert.doesNotMatch(text, /Alive/, `seed ${seed}`)
  }
  assert.ok(told > 100)
})

test('test_a_name_only_the_living_share_is_not_told', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'a', mother: 'b' },
      a: { father: 'c', givenName: 'Quimbo', living: true },
      b: { givenName: 'Quimbo', living: true },
      c: { givenName: 'Quimbo' },
    })
  )

  assert.deepEqual(
    treeFacts(graph, 'me').filter(({ kind }) => kind === 'most_repeated_given_name'),
    []
  )
})

test('test_an_empty_tree_tells_nothing_and_a_stranger_is_refused', () => {
  const graph = buildTreeGraph(smallTree({ me: {} }))

  assert.deepEqual(treeFacts(graph, 'me'), [])
  assert.throws(() => treeFacts(graph, 'nobody'), UnknownPersonError)
})
