import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shownText } from './shown_text.ts'

test('test_a_text_is_shown_composed_with_single_spaces_and_nothing_invisible', () => {
  assert.equal(shownText(' Tarna\u0301blix \n  Fizz '), 'Tarnáblix Fizz')
  assert.equal(shownText('Gl\u0000im\u202Ewo\u0007rth\u2069'), 'Glimworth')
  assert.equal(shownText('Glim\ud800'), 'Glim\ufffd')
  assert.equal(shownText('\u0000\u0007'), '')
})

test('test_a_long_text_is_cut_at_120_code_points_and_never_inside_a_character', () => {
  assert.equal(shownText('x'.repeat(5_000_000)), 'x'.repeat(120))
  assert.equal(shownText('x'.repeat(120)), 'x'.repeat(120))
  assert.equal(shownText('x'.repeat(119) + 'q\u0308\u0323'), 'x'.repeat(119))
})
