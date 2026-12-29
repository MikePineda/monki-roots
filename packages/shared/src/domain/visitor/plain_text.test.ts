import assert from 'node:assert/strict'
import { test } from 'node:test'
import { plainText } from './plain_text.ts'

test('test_what_was_typed_is_kept_without_the_space_around_it', () => {
  assert.equal(plainText('  Zelpha   Glimworth \t', 120), 'Zelpha Glimworth')
  assert.equal(
    plainText('Ñandú Fizzlemoor-Quimbo d\u2019Or', 120),
    'Ñandú Fizzlemoor-Quimbo d\u2019Or'
  )
  assert.equal(plainText('n\u0303', 120), '\u00F1')
  assert.equal(plainText('   ', 120), '')
  assert.equal(plainText('', 120), '')
})

test('test_no_markup_is_kept', () => {
  assert.equal(plainText('<b>Zelpha</b>', 120), 'bZelpha/b')
  assert.equal(plainText('<script>alert(1)</script>', 120), 'scriptalert(1)/script')
  assert.equal(plainText('<img src=x onerror=alert(1)>', 120), 'img src=x onerror=alert(1)')
  for (const text of ['<', '>', '<<>>', '< >']) assert.equal(plainText(text, 120), '')
  // Not markup once it is text, and whoever shows it writes it as text.
  assert.equal(plainText('Quimbo & Fizz "the elder"', 120), 'Quimbo & Fizz "the elder"')
})

test('test_no_control_character_is_kept_so_a_terminal_obeys_nothing', () => {
  assert.equal(plainText('Zel\u001B[31mpha\u001B[0m', 120), 'Zel[31mpha[0m')
  assert.equal(plainText('a\u0000b\u0007c\u007Fd\u009Be', 120), 'abcde')
  assert.equal(plainText('abc\u202Edef\u2066ghi', 120), 'abcdefghi')
})

test('test_one_line_stays_one_line_and_a_note_keeps_its_lines', () => {
  assert.equal(plainText('first\nsecond\r\nthird\rfourth', 120), 'first second third fourth')
  assert.equal(
    plainText(' first \r\n\r\n\n\n second\rthird \n', 120, true),
    'first\n\nsecond\nthird'
  )
})

test('test_a_text_longer_than_allowed_is_refused_and_never_cut', () => {
  assert.equal(plainText('x'.repeat(120), 120), 'x'.repeat(120))
  assert.equal(plainText('x'.repeat(121), 120), null)
  // Counted as a person counts them, and after the cleaning.
  assert.equal(plainText('\u{1F333}'.repeat(120), 120), '\u{1F333}'.repeat(120))
  assert.equal(plainText(`  ${'x'.repeat(120)}  `, 120), 'x'.repeat(120))
  assert.equal(plainText('x'.repeat(1_000_000), 120), null)
})

test('test_only_a_text_is_a_text', () => {
  for (const value of [undefined, null, 7, true, ['Zelpha'], { name: 'Zelpha' }]) {
    assert.equal(plainText(value, 120), null)
  }
})
