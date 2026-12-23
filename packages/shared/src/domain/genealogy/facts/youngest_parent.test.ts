import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { youngestParent } from './youngest_parent.ts'

const factOf = (persons: Record<string, SmallTreePerson>) =>
  youngestParent(buildTreeGraph(smallTree(persons)), 'me')
const born = (formal: string) => ({ born: smallEvent(formal) })

test('test_the_youngest_parent_is_named_with_the_child', () => {
  const fact = factOf({
    me: { father: 'dad', mother: 'mum', ...born('+1800') },
    dad: born('+1750'),
    mum: born('+1782'),
  })
  assert.deepEqual(fact, {
    kind: 'youngest_parent',
    parent: { id: 'mum', name: 'mum' },
    child: { id: 'me', name: 'me' },
    age: 18,
    year: 1800,
  })
})

test('test_among_equals_the_smallest_ids_win', () => {
  const fact = factOf({
    me: { father: 'b', mother: 'a', ...born('+1800') },
    brother: { father: 'b', mother: 'a', ...born('+1800') },
    b: born('+1770'),
    a: born('+1770'),
  })
  assert.deepEqual([fact?.parent.id, fact?.child.id], ['a', 'brother'])
})

test('test_a_living_parent_is_not_named', () => {
  assert.equal(
    factOf({ me: { father: 'dad', ...born('+1800') }, dad: { living: true, ...born('+1770') } }),
    null
  )
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf({ me: { father: 'dad', ...born('+1800') }, dad: born('A+1770') }), null)
  assert.equal(factOf({ me: born('+1800') }), null)
})
