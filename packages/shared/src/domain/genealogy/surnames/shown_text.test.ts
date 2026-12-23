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

test('test_zero_width_and_direction_characters_are_never_shown', () => {
  for (const code of [0xad, 0x34f, 0x61c, 0x200b, 0x200c, 0x200d, 0x200e, 0x200f, 0x2060, 0xfeff]) {
    const mark = String.fromCodePoint(code)
    assert.equal(shownText(`${mark}Gl${mark}im${mark} ${mark} Tarn${mark}`), 'Glim Tarn')
  }
  // Persian and the scripts of India spell with these two.
  assert.equal(shownText('\u0645\u06cc\u200c\u0631'), '\u0645\u06cc\u200c\u0631')
  assert.equal(shownText('\u0915\u094d\u200d\u0937'), '\u0915\u094d\u200d\u0937')
})
