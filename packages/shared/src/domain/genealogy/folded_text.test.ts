import assert from 'node:assert/strict'
import { test } from 'node:test'
import { foldText } from './folded_text.ts'

test('test_case_accents_and_spaces_do_not_matter', () => {
  assert.equal(foldText('  DÚQUE \n de  Fizz '), 'duque de fizz')
  assert.equal(foldText('Du\u0301que'), foldText('dúque'))
})

test('test_vowel_signs_of_other_scripts_stay', () => {
  assert.notEqual(foldText('कि'), foldText('क'))
})
