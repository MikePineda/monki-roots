import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent, smallPlaces } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { countriesOfOrigin } from './countries_of_origin.ts'

/** The viewer and a line of ancestors born in these countries. */
const factOf = (countries: string[], living = false) => {
  const persons = Object.fromEntries(
    ['XZ', ...countries].map((country, index) => [
      `p${index}`,
      { father: `p${index + 1}`, born: smallEvent(null, country), living: living && index > 0 },
    ])
  )
  const places = smallPlaces('XA', 'XB', 'XC', 'XD', 'XZ', 'XE?')
  return countriesOfOrigin(buildTreeGraph(smallTree(persons, { places })), 'p0')
}

test('test_countries_are_counted_and_equals_go_in_alphabetical_order', () => {
  assert.deepEqual(factOf(['XD', 'XD', 'XC', 'XB', 'XA', 'XE?', 'gone']), {
    kind: 'countries_of_origin',
    countries: 4,
    top: [
      { countryCode: 'XD', ancestors: 2 },
      { countryCode: 'XA', ancestors: 1 },
      { countryCode: 'XB', ancestors: 1 },
    ],
  })
})

test('test_the_living_do_not_count', () => {
  assert.equal(factOf(['XA'], true), null)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf([]), null)
  assert.equal(factOf(['XE?', 'gone']), null)
})

test('test_a_birth_out_of_its_time_is_in_no_country_of_origin', () => {
  const born = (formal: string) => smallEvent(formal, 'BR')
  const graph = buildTreeGraph(
    smallTree(
      {
        me: { father: 'dad' },
        dad: { father: 'old', born: born('+1700') },
        old: { born: born('+0500') },
      },
      { places: smallPlaces('BR') }
    )
  )
  assert.deepEqual(countriesOfOrigin(graph, 'me')?.top, [{ countryCode: 'BR', ancestors: 1 }])
  assert.equal(countriesOfOrigin(graph, 'dad'), null)
})
