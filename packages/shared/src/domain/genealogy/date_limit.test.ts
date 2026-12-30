import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dateLimit } from './date_limit.ts'

const limitOf = (
  formal: string | null,
  original: string | null = null,
  year: number | null = 1700
) => dateLimit({ year, formal, original, placeId: null })

test('test_a_formal_date_with_an_open_side_is_a_limit', () => {
  assert.deepEqual(
    ['/+1700', 'A/+1700', ' /-0050 '].map((formal) => limitOf(formal)),
    [...['before', 'before', 'before']]
  )
  assert.deepEqual(
    ['+1700/', 'A+1700/'].map((formal) => limitOf(formal)),
    ['after', 'after']
  )
})

test('test_a_date_an_about_and_a_range_are_no_limit', () => {
  for (const formal of ['+1700', 'A+1700', '-0050', '+1700/+1710', '+1700-03-04']) {
    assert.equal(limitOf(formal, 'before 1700'), null, formal)
  }
  assert.equal(limitOf('/+1700', null, null), null)
})

test('test_without_a_formal_date_the_text_tells_the_limit', () => {
  const texts = ['Before 1700', 'antes de 1700', 'aft. 1700', 'después de 1700', 'abt 1700']
  assert.deepEqual(
    texts.map((text) => limitOf(null, text)),
    ['before', 'before', 'after', 'after', null]
  )
  assert.equal(limitOf('', 'bef 1700'), 'before')
  // An era, not a limit.
  assert.equal(limitOf(null, '50 antes de Cristo', -50), null)
})
