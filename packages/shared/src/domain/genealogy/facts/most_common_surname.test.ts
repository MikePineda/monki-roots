import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { mostCommonSurname } from './most_common_surname.ts'

/** The viewer and a line of ancestors with these surnames. */
const factOf = (surnames: string[], living = false) => {
  const persons = Object.fromEntries(
    ['Skrindle', ...surnames].map((surname, index) => [
      `p${index}`,
      { father: `p${index + 1}`, surname, living: living && index > 0 },
    ])
  )
  return mostCommonSurname(buildTreeGraph(smallTree(persons)), 'p0')
}

test('test_the_surname_most_ancestors_had', () => {
  assert.deepEqual(factOf(['Skrindle', 'Glimwórth', 'GLIMWORTH', 'Glimwórth', '', '', '', '']), {
    kind: 'most_common_surname',
    surname: 'Glimwórth',
    count: 3,
  })
})

test('test_among_equals_the_first_in_alphabetical_order_wins', () => {
  assert.equal(
    factOf(['Vexlantis', 'Morplington', 'Vexlantis', 'Morplington'])?.surname,
    'Morplington'
  )
})

test('test_the_living_do_not_count', () => {
  assert.equal(factOf(['Skrindle', 'Skrindle'], true), null)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf([]), null)
  assert.equal(factOf(['Skrindle', 'Glimworth']), null)
})
