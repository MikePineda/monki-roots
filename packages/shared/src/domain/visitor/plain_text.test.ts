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

test('test_a_character_carries_eight_marks_at_most', () => {
  const marks = '\u0301\u0302\u0303\u0304\u0305\u0306\u0307\u0308'
  assert.equal(plainText(`a${marks}`, 120), `a${marks}`.normalize('NFC'))
  // A pile of them climbs over the lines above: the rest is left out.
  const piled = plainText(`Z${'\u0301'.repeat(50)}e${'\u0336'.repeat(50)}l`, 120)
  assert.equal(piled, `Z${'\u0301'.repeat(8)}e${'\u0336'.repeat(8)}l`.normalize('NFC'))
  assert.equal(
    plainText(`a${'\u0301'.repeat(120)}`, 200),
    `a${'\u0301'.repeat(8)}`.normalize('NFC')
  )
  const marksOf = (text: string | null) =>
    [...(text ?? '').normalize('NFD')].filter((character) => /\p{M}/u.test(character)).length
  // Nothing between them starts the count again, a joiner neither.
  assert.equal(marksOf(plainText(`a${'\u0301\u200B\u034F'.repeat(40)}`, 120)), 8)
  assert.equal(marksOf(plainText(`\u0915${'\u094D\u200D'.repeat(40)}`, 120)), 8)
  assert.equal(marksOf(plainText(`\u0D28${'\u0D4D\u200D'.repeat(40)}`, 120)), 8)
  assert.equal(marksOf(plainText(`\u8FBB${'\uFE00'.repeat(40)}`, 120)), 1)
})

test('test_what_a_language_writes_with_many_marks_stays_as_it_is', () => {
  const written = [
    // Vietnamese, pointed Hebrew, Thai.
    ...[
      'Nguy\u1EC5n',
      'vi\u1EC7t',
      '\u05E9\u05B8\u05C1\u05DC\u05D5\u05B9\u05DD',
      '\u0E01\u0E49\u0E33',
    ],
    // Burmese "to reduce": a consonant with two medials, two vowel signs and a tone.
    '\u101C\u103B\u103E\u1031\u102C\u1037',
    // Burmese "I": medials, an asat and a vowel in one word.
    '\u1000\u103B\u103D\u1014\u103A\u102F\u1015\u103A',
    // A Tibetan stack of the everyday language, and the tallest one that is written:
    // a letter with seven below it and a sign above.
    '\u0F56\u0F66\u0F92\u0FB2\u0F74\u0F56\u0F66',
    '\u0F67\u0F90\u0FB5\u0FA8\u0FB3\u0FBA\u0FBC\u0FBB\u0F82',
    // A shin with its dot, a dagesh, a vowel, a meteg and an accent, then the rest of the word.
    '\u05D4\u05B7\u05E9\u05BC\u05C1\u05B8\u05BD\u0596\u05DE\u05B7\u05D9\u05B4\u05DD',
  ]
  for (const word of written) {
    assert.equal(plainText(word, 120), word.normalize('NFC'), word)
    assert.equal(plainText(` ${word}  ${word} `, 120), `${word} ${word}`.normalize('NFC'), word)
  }
  // Each of them has a character with more than four marks.
  const most = (word: string) =>
    Math.max(...(word.normalize('NFD').match(/\p{M}+/gu) ?? ['']).map((run) => [...run].length))
  assert.deepEqual(written.slice(4).map(most), [5, 2, 3, 8, 5])
})

test('test_a_joiner_stays_inside_a_word_of_a_script_that_writes_with_it', () => {
  const written = [
    // Persian: "I want", "the books".
    '\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645',
    '\u06A9\u062A\u0627\u0628\u200C\u0647\u0627',
    // Sinhala: "Sri Lanka".
    '\u0DC1\u0DCA\u200D\u0DBB\u0DD3 \u0DBD\u0D82\u0D9A\u0DCF',
    // Bengali: "to uncover", with the two letters kept apart; "rally", with the ya below a ra.
    '\u0989\u09A6\u09CD\u200C\u0998\u09BE\u099F\u09A8',
    '\u09B0\u200D\u09CD\u09AF\u09BE\u09B2\u09BF',
    // Kannada: the name Rajkumar.
    '\u0CB0\u0CBE\u0C9C\u0CCD\u200C\u0C95\u0CC1\u0CAE\u0CBE\u0CB0\u0CCD',
    // Marathi: "valleys", with the ra that looks like an eyelash.
    '\u0926\u0930\u094D\u200D\u092F\u093E',
    // Malayalam as it was written before the chillu letters: inside a word and at its end.
    '\u0D28\u0D28\u0D4D\u200D\u0D2E',
    '\u0D05\u0D35\u0D28\u0D4D\u200D',
  ]
  for (const word of written) {
    assert.equal(plainText(word, 120), word.normalize('NFC'), word)
    assert.equal(
      plainText(`\u200B ${word}\u200B, ${word}\u200E`, 120),
      `${word}, ${word}`.normalize('NFC')
    )
    assert.equal(plainText(plainText(word, 120), 120), word.normalize('NFC'))
  }
})

test('test_a_joiner_is_kept_nowhere_else', () => {
  const [meem, yeh, ka, virama] = ['\u0645', '\u06CC', '\u0915', '\u094D']
  for (const joiner of ['\u200C', '\u200D']) {
    const code = joiner.codePointAt(0)?.toString(16)
    // A script that never writes with one: two names that look the same are the same.
    assert.equal(plainText(`Zel${joiner}pha`, 120), 'Zelpha', code)
    assert.equal(
      plainText(`\u0416\u0435${joiner}\u043D\u044F`, 120),
      '\u0416\u0435\u043D\u044F',
      code
    )
    assert.equal(plainText(`\u5C71${joiner}\u7530`, 120), '\u5C71\u7530', code)
    assert.equal(plainText(`a${joiner}\u0301`, 120), '\u00E1', code)
    // At the start and at the end, in a run, beside a space, a digit or a sign.
    assert.equal(plainText(`${joiner}${meem}${yeh}`, 120), `${meem}${yeh}`, code)
    assert.equal(plainText(`${meem}${yeh}${joiner}`, 120), `${meem}${yeh}`, code)
    assert.equal(plainText(`${meem}${joiner}${joiner}${yeh}`, 120), `${meem}${yeh}`, code)
    assert.equal(plainText(`${meem}${joiner} ${joiner}${yeh}`, 120), `${meem} ${yeh}`, code)
    assert.equal(plainText(`${meem}${joiner}7${joiner}${yeh}`, 120), `${meem}7${yeh}`, code)
    assert.equal(plainText(`${meem}${joiner}-${joiner}${yeh}`, 120), `${meem}-${yeh}`, code)
    assert.equal(plainText(`${meem}${joiner}x`, 120), `${meem}x`, code)
    assert.equal(plainText(`x${joiner}${meem}`, 120), `x${meem}`, code)
    // A digit of the script is no letter of it.
    assert.equal(plainText(`\u0667${joiner}${meem}`, 120), `\u0667${meem}`, code)
    assert.equal(plainText(`${meem}${joiner}\u0667`, 120), `${meem}\u0667`, code)
    // The mark of a Malayalam ending, on a letter of another script and on a digit.
    assert.equal(plainText(`x\u0D4D${joiner}`, 120), 'x\u0D4D', code)
    assert.equal(plainText(`\u0D6D\u0D4D${joiner}`, 120), '\u0D6D\u0D4D', code)
    // Between two marks, and after a mark that sits on nothing.
    assert.equal(
      plainText(`${ka}${virama}${joiner}${virama}`, 120),
      `${ka}${virama}${virama}`,
      code
    )
    assert.equal(plainText(`${virama}${joiner}${ka}`, 120), ka, code)
    // Alone, it is nothing: such a name is no name.
    assert.equal(plainText(joiner, 120), '', code)
    assert.equal(plainText(`${joiner}${joiner} ${joiner}`, 120), '', code)
    assert.equal(plainText(`\u0D4D${joiner}`, 120), '', code)
    assert.equal(plainText(`\u09B0${joiner}`, 120), '\u09B0', code)
  }
  // Emoji joined by one come apart: no rule is written for them.
  assert.equal(
    plainText('\u{1F468}\u200D\u{1F469}\u200D\u{1F467}', 120),
    '\u{1F468}\u{1F469}\u{1F467}'
  )
})

test('test_a_selector_of_a_variation_stays_on_an_ideograph_and_nowhere_else', () => {
  // The names of two towns that differ by the form of one character, and a family name.
  for (const word of ['\u845B\u{E0100}\u98FE', '\u8FBB\u{E0100}', '\u8FBB\uFE00\u7530']) {
    assert.equal(plainText(word, 120), word)
    assert.equal(plainText(plainText(word, 120), 120), word)
  }
  for (const selector of ['\uFE00', '\uFE0F', '\u{E0100}', '\u{E01EF}', '\u180B']) {
    const code = selector.codePointAt(0)?.toString(16)
    assert.equal(plainText(`Zel${selector}pha`, 120), 'Zelpha', code)
    assert.equal(plainText(`${selector}\u8FBB`, 120), '\u8FBB', code)
    assert.equal(plainText(`\u8FBB ${selector}`, 120), '\u8FBB', code)
    assert.equal(plainText(`7${selector}`, 120), '7', code)
    assert.equal(plainText(`\u2764${selector}`, 120), '\u2764', code)
    assert.equal(plainText(`${selector}${selector}`, 120), '', code)
  }
  // One for each ideograph: a second one selects nothing.
  assert.equal(plainText('\u8FBB\u{E0100}\u{E0101}\uFE00', 120), '\u8FBB\u{E0100}')
})

test('test_a_sign_that_is_seen_stays_though_it_is_a_format_character', () => {
  // The end of a verse, a sign of a number before its digits, the Syriac abbreviation mark.
  const written = [
    '\u0628\u0633\u0645 \u06DD\u0661',
    '\u0600\u0661\u0669\u0668\u0660',
    '\u070F\u0721\u072A',
    '\u08E2\u0661',
  ]
  for (const text of written) assert.equal(plainText(text, 120), text)
  // The Arabic letter mark is of the same block and is not seen.
  assert.equal(plainText('\u0628\u061C\u0633', 120), '\u0628\u0633')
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
