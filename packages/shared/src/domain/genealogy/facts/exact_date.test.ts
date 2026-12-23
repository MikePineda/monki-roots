import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent } from '../../../testing/small_event.ts'
import { exactDate, yearsOfAge } from './exact_date.ts'

const exact = (formal: string) => exactDate(smallEvent(formal))!

test('test_estimates_ranges_and_typed_dates_are_not_exact', () => {
  assert.deepEqual(exact('+1700-03-04'), { year: 1700, month: 3, day: 4 })
  assert.deepEqual(exact('+1700'), { year: 1700, month: null, day: null })
  for (const formal of ['A+1700', '+1700/+1710', '/+1710', 'x', '']) {
    assert.equal(exactDate(smallEvent(formal)), null, formal)
  }
  const typed = { year: 1700, formal: null, original: '1700', placeId: null }
  assert.equal(exactDate(typed), null)
  assert.equal(exactDate(null), null)
})

test('test_an_age_counts_birthdays_when_the_dates_tell_them', () => {
  const ages = [
    ['+1700-06-15', '+1720-06-14', 19],
    ['+1700-06-15', '+1720-06-15', 20],
    ['+1700-06-15', '+1720-05', 19],
    ['+1700-06-15', '+1720-06', 20],
    ['+1700-06-15', '+1720', 20],
    ['-0010', '+0010', 19],
  ] as const
  for (const [birth, on, age] of ages) assert.equal(yearsOfAge(exact(birth), exact(on)), age, on)
})
