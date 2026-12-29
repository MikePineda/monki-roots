import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isDescendantLine, lineCode, linesTo, readLineCode } from './descendant_line.ts'

test('test_a_line_is_written_with_a_letter_for_each_step_and_read_back', () => {
  assert.equal(lineCode(['mother', 'father']), 'mf')
  assert.deepEqual(readLineCode('mf'), ['mother', 'father'])
  assert.deepEqual(readLineCode('f'), ['father'])
  assert.deepEqual(readLineCode('fmm'), ['father', 'mother', 'mother'])
})

test('test_whatever_is_not_one_to_three_letters_m_and_f_is_no_line', () => {
  for (const code of ['', 'mfmf', 'x', 'MF', ' m', 'm f', 'mother', null, undefined, 7, ['m']]) {
    assert.equal(readLineCode(code), null)
  }
  assert.ok(isDescendantLine(['mother']))
  for (const line of [[], ['mother', 'aunt'], ['mother', 'father', 'mother', 'father'], 'mf']) {
    assert.ok(!isDescendantLine(line))
  }
})

test('test_the_lines_to_a_person_end_in_what_that_person_is', () => {
  assert.deepEqual(linesTo('female', 1), [['mother']])
  assert.deepEqual(linesTo('male', 2), [
    ['mother', 'father'],
    ['father', 'father'],
  ])
  assert.equal(linesTo('unknown', 3).length, 8)
})
