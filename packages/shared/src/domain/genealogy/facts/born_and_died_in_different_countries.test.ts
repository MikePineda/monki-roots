import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent, smallPlaces } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { bornAndDiedInDifferentCountries } from './born_and_died_in_different_countries.ts'

/** One line of ancestors, each from the first country to the second. */
const factOf = (lives: [string, string][], living = false) => {
  const persons = Object.fromEntries(
    [['XA', 'XZ'] as const, ...lives].map(([from, to], index) => [
      `p${index}`,
      {
        father: `p${index + 1}`,
        born: smallEvent(null, from),
        died: smallEvent(null, to),
        living: living && index > 0,
      },
    ])
  )
  const places = smallPlaces('XA', 'XB', 'XC', 'XZ', 'XB?')
  return bornAndDiedInDifferentCountries(buildTreeGraph(smallTree(persons, { places })), 'p0')
}

test('test_the_most_frequent_pair_is_told_and_the_viewer_does_not_count', () => {
  const fact = factOf([
    ['XC', 'XA'],
    ['XA', 'XC'],
    ['XC', 'XA'],
    ['XB', 'XB'],
    ['XA', 'XB?'],
  ])
  assert.deepEqual(fact, {
    kind: 'born_and_died_in_different_countries',
    count: 3,
    mostFrequent: { bornIn: 'XC', diedIn: 'XA', count: 2 },
  })
})

test('test_among_equals_the_first_pair_in_alphabetical_order_wins', () => {
  const fact = factOf([
    ['XB', 'XA'],
    ['XA', 'XC'],
    ['XA', 'XB'],
  ])
  assert.deepEqual(fact?.mostFrequent, { bornIn: 'XA', diedIn: 'XB', count: 1 })
})

test('test_the_living_do_not_count', () => {
  assert.equal(factOf([['XA', 'XB']], true), null)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf([]), null)
  assert.equal(
    factOf([
      ['XA', 'XA'],
      ['XB?', 'XA'],
      ['XA', 'gone'],
    ]),
    null
  )
})

test('test_a_birth_or_a_death_out_of_its_time_moved_nobody', () => {
  const factIn = (birth: [string, string], death: [string, string]) =>
    bornAndDiedInDifferentCountries(
      buildTreeGraph(
        smallTree(
          {
            me: { father: 'old' },
            old: { born: smallEvent(...birth), died: smallEvent(...death) },
          },
          { places: smallPlaces('BR', 'IT') }
        )
      ),
      'me'
    )
  assert.equal(factIn(['+0500', 'BR'], ['+0550', 'IT']), null)
  assert.equal(factIn(['+0500', 'IT'], ['+0550', 'BR']), null)
  assert.equal(factIn(['+1500', 'IT'], ['+1550', 'BR'])?.count, 1)
})
