import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recordedSurname } from './recorded_surname.ts'
import { surnameKey } from './surname_key.ts'

test('test_a_joiner_is_shown_and_makes_no_other_surname', () => {
  const [joined, plain] = ['\u0645\u06cc\u200c\u0631', '\u0645\u06cc\u0631']

  assert.equal(surnameKey(joined), surnameKey(plain))
  assert.equal(surnameKey('GLÍM'), 'glim')
  assert.deepEqual(recordedSurname(joined)?.keys, recordedSurname(plain)?.keys)
  assert.deepEqual(recordedSurname(joined)?.words, [joined])
})
