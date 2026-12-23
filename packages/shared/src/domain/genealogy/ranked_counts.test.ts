import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countOne, rankedCounts } from './ranked_counts.ts'

test('test_the_largest_count_goes_first_and_ties_are_alphabetical', () => {
  const counts = new Map<string, number>()
  for (const key of ['b', 'c', 'a', 'c']) countOne(counts, key)
  assert.deepEqual(rankedCounts(counts), [
    ['c', 2],
    ['a', 1],
    ['b', 1],
  ])
})
