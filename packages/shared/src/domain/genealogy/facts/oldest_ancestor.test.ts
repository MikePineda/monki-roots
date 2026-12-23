import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { oldestAncestor } from './oldest_ancestor.ts'

const about = { year: -50, formal: 'A-0050', original: null, placeId: null }

test('test_the_oldest_ancestor_has_the_earliest_date', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'dad', mother: 'mum', born: 1900 },
      dad: { father: 'gramps', born: 1870 },
      mum: { born: 1840 },
      gramps: { born: about, givenName: 'Zorvan' },
      stranger: { born: -900 },
    })
  )

  assert.deepEqual(oldestAncestor(graph, 'me'), {
    kind: 'oldest_ancestor',
    person: { id: 'gramps', name: 'Zorvan' },
    year: { year: -50, isEstimate: true },
  })
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  const graph = buildTreeGraph(
    smallTree({ me: { father: 'dad', mother: 'mum', born: 1500 }, mum: { living: true, born: 1 } })
  )

  assert.equal(oldestAncestor(graph, 'me'), null)
})
