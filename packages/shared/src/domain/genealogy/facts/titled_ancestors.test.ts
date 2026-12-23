import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { titledAncestors } from './titled_ancestors.ts'

/** The viewer, a duke, and a line of ancestors with these titles. */
const factOf = (lists: string[][], living = false) => {
  const persons = Object.fromEntries(
    [['Duke of Fizz'], ...lists].map((titles, index) => [
      `p${index}`,
      { father: `p${index + 1}`, titles, living: living && index > 0 },
    ])
  )
  return titledAncestors(buildTreeGraph(smallTree(persons)), 'p0')
}

test('test_titled_ancestors_are_counted_with_the_title_most_of_them_share', () => {
  assert.deepEqual(factOf([['Count of Tarn', 'Duke of Fizz'], ['COUNT OF TÁRN'], [], ['Baron']]), {
    kind: 'titled_ancestors',
    count: 3,
    mostFrequent: { title: 'COUNT OF TÁRN', count: 2 },
  })
})

test('test_among_equals_the_first_title_in_alphabetical_order_wins', () => {
  assert.equal(
    factOf([
      ['Duke', 'Baron'],
      ['Baron', 'Duke'],
    ])?.mostFrequent?.title,
    'Baron'
  )
})

test('test_titles_nobody_shares_have_no_most_frequent_one', () => {
  assert.deepEqual(factOf([['Duke'], ['Baron']]), {
    kind: 'titled_ancestors',
    count: 2,
    mostFrequent: null,
  })
})

test('test_the_living_do_not_count', () => {
  assert.equal(factOf([['Duke']], true), null)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf([]), null)
  assert.equal(factOf([[]]), null)
  // Built by somebody who does not know about titles.
  const tree = smallTree({ me: { father: 'dad' } })
  const persons = tree.persons.map(({ titles, ...person }) => person)
  assert.equal(titledAncestors(buildTreeGraph({ ...tree, persons }), 'me'), null)
})
