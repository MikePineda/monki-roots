import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LeadingCount } from './leading_count.ts'

const leaderOf = (...added: [text: string, more: number][]) => {
  const counts = new LeadingCount()
  for (const [text, more] of added) counts.add(text, more)
  return [counts.leader, counts.count]
}

test('test_the_largest_total_leads_whatever_the_order', () => {
  assert.deepEqual(leaderOf(['a', 2], ['b', 1], ['b', 2]), ['b', 3])
  assert.deepEqual(leaderOf(['b', 1], ['a', 2], ['b', 2]), ['b', 3])
})

test('test_among_equals_the_first_in_alphabetical_order_leads', () => {
  assert.deepEqual(leaderOf(['b', 2], ['a', 1], ['c', 2], ['a', 1]), ['a', 2])
  assert.deepEqual(leaderOf(['a', 2], ['b', 2]), ['a', 2])
})

test('test_nothing_leads_an_empty_count', () => {
  assert.deepEqual(leaderOf(), [null, 0])
})
