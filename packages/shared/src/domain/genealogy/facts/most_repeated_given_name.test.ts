import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { mostRepeatedGivenName } from './most_repeated_given_name.ts'

test('test_the_name_most_ancestors_share_wins', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'a', mother: 'b', givenName: 'Quimbo' },
      a: { father: 'c', mother: 'd', givenName: 'Zorvan' },
      b: { father: 'e', givenName: 'Ombria' },
      c: { givenName: ' ZORVAN ' },
      d: { givenName: 'ombria' },
      e: { father: 'f', givenName: 'Zorvan' },
      f: { givenName: 'Quimbo' },
      stranger: { givenName: 'Ombria' },
    })
  )
  const fact = mostRepeatedGivenName(graph, 'me')

  assert.equal(fact?.count, 3)
  assert.equal(fact?.givenName.toLowerCase(), 'zorvan')
})

test('test_among_equals_the_first_in_alphabetical_order_wins', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'a', mother: 'b' },
      a: { father: 'c', givenName: 'Zorvan' },
      b: { father: 'd', givenName: 'Brundel' },
      c: { givenName: 'Zorvan' },
      d: { givenName: 'Brundel' },
    })
  )

  assert.equal(mostRepeatedGivenName(graph, 'me')?.givenName, 'Brundel')
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'a', givenName: 'Zorvan' },
      a: { father: 'c', givenName: 'Zorvan' },
      c: { living: true, givenName: 'Zorvan' },
    })
  )

  assert.equal(mostRepeatedGivenName(graph, 'me'), null)
})
