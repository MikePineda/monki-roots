import assert from 'node:assert/strict'
import { test } from 'node:test'
import { centuryOf } from './century.ts'

test('test_a_century_ends_with_its_hundredth_year', () => {
  assert.deepEqual([1, 100, 101, 1900, 1901].map(centuryOf), [1, 1, 2, 19, 20])
})

test('test_centuries_before_the_common_era_are_negative_and_none_is_zero', () => {
  assert.deepEqual([-1, -100, -101].map(centuryOf), [-1, -1, -2])
})
