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

test('test_no_character_that_nobody_sees_is_kept', () => {
  // Zero width, the marks of a direction, joiners, the soft hyphen, the byte order mark.
  const unseen = [
    ...['\u200B', '\u200C', '\u200D', '\u2060', '\uFEFF', '\u00AD', '\u034F', '\u180E'],
    ...['\u200E', '\u200F', '\u061C', '\u202A', '\u202E', '\u2066', '\u2069'],
    // The anchors of a note between the lines, which no list of what to ignore has.
    ...['\uFFF9', '\uFFFA', '\uFFFB'],
    // Letters and symbols that draw nothing, and the selectors of a variation.
    ...['\u3164', '\uFFA0', '\u115F', '\u1160', '\u2800', '\uFE0F', '\u{E0100}', '\u{1D159}'],
    // Tag characters spell a text that no screen shows.
    ...['\u{E0001}', '\u{E0041}', '\u{E007F}'],
    // Private use, a surrogate without its pair, a code point that is no character.
    ...['\uE000', '\u{F0000}', '\uD800', '\uDFFF', '\uFFFE', '\u{1FFFF}'],
  ]
  for (const character of unseen) {
    const code = character.codePointAt(0)?.toString(16)
    assert.equal(plainText(`Zel${character}pha`, 120), 'Zelpha', code)
    assert.equal(plainText(`Zel${character}pha`, 120, true), 'Zelpha', code)
  }
  assert.equal(
    plainText('Zelpha\u{E0020}\u{E0061}\u{E0064}\u{E006D}\u{E0069}\u{E006E}', 120),
    'Zelpha'
  )
  // What is left is put together as if the unseen had never been between.
  assert.equal(plainText('n\u200B\u0303', 120), '\u00F1')
})

test('test_a_text_with_nothing_to_see_is_empty', () => {
  const nothing = [
    ...['\u200B', '\u200B\u200B \u200B', '\u3164', '\u2800 \u2800', '\uFEFF', '\u{E0041}'],
    ...[
      '\u0301',
      ' \u0301\u0302 ',
      '\u2028',
      '\u2029\u2028',
      '\u3000',
      '\u2003\u200A',
      '\n\u200B\n',
    ],
  ]
  for (const text of nothing) {
    assert.equal(plainText(text, 120), '', JSON.stringify(text))
    assert.equal(plainText(text, 120, true), '', JSON.stringify(text))
  }
})

test('test_every_kind_of_space_is_one_space_and_every_end_of_line_one_end', () => {
  const spaces = '\u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A'
  assert.equal(plainText(`Zelpha${spaces}\u202F\u205F\u3000Glimworth`, 120), 'Zelpha Glimworth')
  assert.equal(plainText('\u3000Zelpha\u2003', 120), 'Zelpha')
  // The separators of lines and of paragraphs, the next line, the form feed, the tab down.
  for (const end of ['\u2028', '\u2029', '\u0085', '\u000C', '\u000B']) {
    assert.equal(plainText(`first${end}second`, 120), 'first second', JSON.stringify(end))
    assert.equal(plainText(`first${end}second`, 120, true), 'first\nsecond', JSON.stringify(end))
  }
  assert.equal(plainText('first\u2028\u2029\u2028\u2028second', 120, true), 'first\n\nsecond')
})

test('test_a_character_carries_four_marks_at_most', () => {
  const marks = '\u0301\u0302\u0303\u0304'
  assert.equal(plainText(`a${marks}`, 120), `a${marks}`.normalize('NFC'))
  // A pile of them climbs over the lines above: the rest is left out.
  const piled = plainText(`Z${'\u0301'.repeat(50)}e${'\u0336'.repeat(50)}l`, 120)
  assert.equal(piled, `Z${'\u0301'.repeat(4)}e${'\u0336'.repeat(4)}l`.normalize('NFC'))
  assert.equal([...(piled ?? '')].filter((character) => /\p{M}/u.test(character)).length <= 8, true)
  // Nothing between them starts the count again.
  const hidden = plainText(`a${'\u0301\u200B\u034F'.repeat(40)}`, 120)
  assert.equal(
    [...(hidden ?? '')].filter((character) => /\p{M}/u.test(character)).length <= 4,
    true
  )
  // What a language writes stays as it is.
  for (const word of [
    'Nguy\u1EC5n',
    'vi\u1EC7t',
    '\u05E9\u05B8\u05C1\u05DC\u05D5\u05B9\u05DD',
    '\u0E01\u0E49\u0E33',
  ]) {
    assert.equal(plainText(word, 120), word.normalize('NFC'))
  }
})

test('test_a_text_once_clean_stays_as_it_is', () => {
  const typed = [
    'Zelpha  Glimworth',
    `a${'\u0301'.repeat(9)}\u200Bb`,
    'first\u2028\u2028\u2028\u2028second\u200E',
    ' \u3164x\u{E0041}\u0301\u0302\u0303\u0304\u0305 ',
    'n\u200D\u0303<\u0301>',
  ]
  for (const text of typed) {
    for (const lines of [false, true]) {
      const once = plainText(text, 120, lines)
      assert.equal(plainText(once, 120, lines), once, JSON.stringify(text))
    }
  }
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
  // Refused before any work, whatever it would come to: eight times the room is plenty.
  assert.equal(plainText(' '.repeat(960), 120), '')
  assert.equal(plainText(' '.repeat(961), 120), null)
  assert.equal(plainText(`x${'\u200B'.repeat(960)}`, 120), null)
})

test('test_only_a_text_is_a_text', () => {
  for (const value of [undefined, null, 7, true, ['Zelpha'], { name: 'Zelpha' }]) {
    assert.equal(plainText(value, 120), null)
  }
})
