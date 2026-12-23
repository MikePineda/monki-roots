import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { parentAges } from './parent_ages.ts'

const agesOf = (persons: Record<string, SmallTreePerson>) =>
  parentAges(buildTreeGraph(smallTree(persons)), 'me').map(
    ({ parent, child, age }) => `${parent.id} ${child.id} ${age}`
  )
const born = (formal: string) => ({ born: smallEvent(formal) })

test('test_every_child_of_an_ancestor_counts', () => {
  const ages = agesOf({
    me: { father: 'dad', ...born('+1800') },
    dad: { father: 'gramps', ...born('+1770') },
    aunt: { father: 'gramps', ...born('+1760') },
    gramps: born('+1730'),
    stranger: { father: 'other', ...born('+1800') },
    other: born('+1770'),
  })
  assert.deepEqual(ages.sort(), ['dad me 30', 'gramps aunt 30', 'gramps dad 40'])
})

test('test_each_viewer_gets_their_own_answer', () => {
  const persons = {
    me: { father: 'dad', ...born('+1800') },
    dad: { father: 'gramps', ...born('+1770') },
    gramps: born('+1730'),
  }
  const graph = buildTreeGraph(smallTree(persons))
  const count = (viewerId: string) => parentAges(graph, viewerId).length
  assert.deepEqual([count('me'), count('dad'), count('me')], [2, 1, 2])
})

test('test_estimates_and_impossible_ages_are_ignored', () => {
  const ages = agesOf({
    me: { father: 'dad', ...born('+1800') },
    a: { father: 'dad', ...born('A+1801') },
    b: { father: 'dad', ...born('+1783') },
    c: { father: 'dad', ...born('+1784') },
    d: { father: 'dad', ...born('+1850') },
    e: { father: 'dad', ...born('+1851') },
    f: { father: 'dad', ...born('+1700') },
    dad: born('+1770'),
  })
  assert.deepEqual(ages.sort(), ['dad c 14', 'dad d 80', 'dad me 30'])
})

test('test_a_parent_younger_than_14_is_ignored_as_a_data_error', () => {
  const agesAt = (birth: string) =>
    agesOf({ me: { father: 'dad', ...born(birth) }, dad: born('+1770-06-15') })
  assert.deepEqual(agesAt('+1784-06-14'), [])
  assert.deepEqual(agesAt('+1784-06-15'), ['dad me 14'])
})

test('test_the_birth_of_a_living_child_or_parent_is_never_told', () => {
  const family = (dad: boolean, me: boolean) => ({
    me: { father: 'dad', living: me, ...born('+1800') },
    dad: { living: dad, ...born('+1770') },
  })
  assert.deepEqual(agesOf(family(false, true)), [])
  assert.deepEqual(agesOf(family(true, false)), [])
})
