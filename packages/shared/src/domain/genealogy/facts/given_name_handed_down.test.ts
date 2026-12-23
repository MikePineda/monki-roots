import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { givenNameHandedDown } from './given_name_handed_down.ts'

const factOf = (persons: Record<string, SmallTreePerson>) =>
  givenNameHandedDown(buildTreeGraph(smallTree(persons)), 'me')
/** `a1` is the father of `me`, `a2` his father, and so on. */
const line = (names: string[], livingAt = -1): Record<string, SmallTreePerson> => ({
  me: { father: 'a1', givenName: names[0] },
  ...Object.fromEntries(
    names.map((givenName, index) => [
      `a${index + 1}`,
      { givenName, father: `a${index + 2}`, living: index === livingAt },
    ])
  ),
})

test('test_the_longest_run_of_one_name_is_told', () => {
  assert.deepEqual(factOf(line(['Quimbo', 'Zorvan', 'ZÓRVAN', ' Zórvan ', 'Quimbo'])), {
    kind: 'given_name_handed_down',
    givenName: 'Zórvan',
    generations: 3,
    first: { id: 'a4', name: 'Zórvan' },
    last: { id: 'a2', name: 'Zorvan' },
  })
})

test('test_the_viewer_is_not_part_of_the_run', () => {
  assert.equal(factOf(line(['Zorvan', 'Zorvan', 'Quimbo'])), null)
})

test('test_among_equals_the_smallest_ids_win', () => {
  const names = (givenName: string) => ({ givenName })
  const fact = factOf({
    me: { father: 'f1', mother: 'm1' },
    f1: { father: 'f2', ...names('Zorvan') },
    f2: { father: 'z', ...names('Zorvan') },
    z: names('Zorvan'),
    m1: { mother: 'm2', ...names('Zelpha') },
    m2: { mother: 'b', ...names('Zelpha') },
    // Two lines of the same length come down from the first.
    k1: { mother: 'm2', ...names('Zelpha') },
    m1b: names('x'),
    b: names('Zelpha'),
  })
  assert.deepEqual([fact?.first.id, fact?.last.id], ['b', 'm1'])

  const twoEnds = factOf({
    me: { father: 'e', mother: 'd' },
    e: { father: 'top', ...names('Zorvan') },
    d: { father: 'top', ...names('Zorvan') },
    top: { father: 'older', ...names('Zorvan') },
    older: names('Zorvan'),
  })
  assert.deepEqual([twoEnds?.first.id, twoEnds?.last.id], ['older', 'd'])
})

test('test_a_living_person_breaks_the_run', () => {
  const names = ['Zorvan', 'Zorvan', 'Zorvan', 'Zorvan', 'Quimbo']
  assert.equal(factOf(line(names))?.generations, 4)
  assert.equal(factOf(line(names, 1)), null)
  assert.equal(factOf(line(names, 0))?.last.id, 'a2')
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  assert.equal(factOf(line(['Zorvan', 'Zorvan', 'Quimbo', 'Zorvan', 'Quimbo'])), null)
  assert.equal(factOf(line(['', '', '', ''])), null)
})
