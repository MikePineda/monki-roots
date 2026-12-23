import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cutCycles } from './cycle_detection.ts'
import type { ParentLink } from './tree_graph.ts'

/** `links('a>b')`: b is a parent of a. */
function links(...pairs: string[]): ParentLink[] {
  return pairs.map((pair) => {
    const [childId, parentId] = pair.split('>')
    return { childId, parentId, role: 'unknown', lineage: 'unknown', preferred: true }
  })
}

const cutPairs = (parentLinks: ParentLink[]) =>
  cutCycles(parentLinks).warnings.map(({ cutLink }) => `${cutLink.childId}>${cutLink.parentId}`)

test('test_a_tree_without_cycles_keeps_every_link', () => {
  const all = links('a>b', 'a>c', 'b>d', 'c>d')
  assert.deepEqual(cutCycles(all), { links: all, warnings: [] })
})

test('test_a_cycle_of_two_is_cut_at_the_smallest_child_id', () => {
  const all = links('b>a', 'a>b')
  const { links: kept, warnings } = cutCycles(all)
  assert.deepEqual(kept, [all[0]])
  assert.deepEqual(warnings, [{ kind: 'cycle_cut', cycle: ['a', 'b'], cutLink: all[1] }])
})

test('test_a_cycle_of_five_is_cut_at_the_smallest_child_id', () => {
  const { warnings, links: kept } = cutCycles(links('d>e', 'e>b', 'b>c', 'c>a', 'a>d', 'x>d'))
  assert.equal(kept.length, 5)
  assert.equal(warnings.length, 1)
  assert.deepEqual(warnings[0].cycle, ['a', 'd', 'e', 'b', 'c'])
  assert.equal(warnings[0].cutLink.parentId, 'd')
})

test('test_a_person_who_is_their_own_parent_is_a_cycle_of_one', () => {
  const { warnings } = cutCycles(links('a>a', 'a>b'))
  assert.deepEqual(
    warnings.map(({ cycle }) => cycle),
    [['a']]
  )
})

test('test_separate_cycles_are_all_cut', () => {
  assert.deepEqual(cutPairs(links('a>b', 'b>a', 'c>d', 'd>c')), ['a>b', 'c>d'])
})

test('test_two_cycles_that_share_a_person_are_each_cut_at_their_smallest_child', () => {
  // m is in both; their smallest persons are a and b.
  assert.deepEqual(cutPairs(links('m>a', 'a>m', 'm>b', 'b>m')), ['a>m', 'b>m'])
})

test('test_the_cut_does_not_depend_on_the_order_of_the_links', () => {
  const all = links('a>b', 'b>c', 'c>a', 'b>d', 'd>b', 'c>d')
  assert.deepEqual(cutPairs(all), cutPairs([...all].reverse()))
})

test('test_a_cycle_of_fifty_thousand_does_not_overflow_the_stack', () => {
  const count = 50_000
  const id = (n: number) => `n${String(n % count).padStart(6, '0')}`
  const { warnings } = cutCycles(
    links(...Array.from({ length: count }, (_, n) => `${id(n)}>${id(n + 1)}`))
  )
  assert.equal(warnings.length, 1)
  assert.equal(warnings[0].cycle.length, count)
  assert.equal(warnings[0].cutLink.childId, id(0))
})
