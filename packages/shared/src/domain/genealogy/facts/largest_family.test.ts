import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { largestFamily } from './largest_family.ts'

const factOf = (persons: Record<string, SmallTreePerson>) =>
  largestFamily(buildTreeGraph(smallTree(persons)), 'me')
const childrenOf = (count: number, parents: SmallTreePerson) =>
  Object.fromEntries(
    Array.from({ length: count }, (_, n) => [`${parents.father}${parents.mother}${n}`, parents])
  )

test('test_the_couple_with_the_most_children_wins', () => {
  const fact = factOf({
    me: { father: 'dad', mother: 'mum' },
    dad: { father: 'gramps', mother: 'gran' },
    ...childrenOf(1, { father: 'dad', mother: 'mum' }),
    ...childrenOf(3, { father: 'gramps', mother: 'gran' }),
    // Other couples: a second marriage, and strangers.
    ...childrenOf(9, { father: 'gramps', mother: 'second' }),
    ...childrenOf(9, { father: 'x', mother: 'y' }),
  })
  assert.deepEqual(fact, {
    kind: 'largest_family',
    father: { id: 'gramps', name: 'gramps' },
    mother: { id: 'gran', name: 'gran' },
    children: 4,
  })
})

test('test_a_single_parent_is_a_family_too', () => {
  const fact = factOf({ me: { mother: 'mum' }, ...childrenOf(2, { mother: 'mum' }) })
  assert.deepEqual([fact?.father, fact?.mother?.id, fact?.children], [null, 'mum', 3])
})

test('test_among_equals_the_smallest_father_then_mother_wins', () => {
  const fact = factOf({
    me: { father: 'b', mother: 'c' },
    c: { father: 'a', mother: 'z' },
    ...childrenOf(1, { father: 'b', mother: 'c' }),
    ...childrenOf(1, { father: 'a', mother: 'z' }),
  })
  assert.deepEqual([fact?.father?.id, fact?.children], ['a', 2])
})

test('test_a_family_with_a_living_parent_is_not_told', () => {
  const parents = { father: 'dad', mother: 'mum' }
  assert.equal(factOf({ me: parents, ...childrenOf(3, parents), mum: { living: true } }), null)
})

test('test_living_children_are_not_counted', () => {
  const parents = { father: 'dad', mother: 'mum' }
  const living = childrenOf(4, { ...parents, living: true })
  assert.equal(factOf({ me: { ...parents, living: true }, ...living }), null)
  const gone = { uncle: parents, aunt: parents }
  assert.equal(factOf({ me: { ...parents, living: true }, ...living, ...gone })?.children, 2)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf({ me: { father: 'dad' } }), null)
  assert.equal(factOf({ me: {} }), null)
  const nameless = { dad: { givenName: ' ' }, ...childrenOf(3, { father: 'dad' }) }
  assert.equal(factOf({ me: { father: 'dad' }, ...nameless }), null)
})
