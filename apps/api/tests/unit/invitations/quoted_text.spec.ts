import { test } from '@japa/runner'
import { quotedText } from '#domain/quoted_text'

test.group('What somebody typed, among the words of a command', () => {
  test('test_a_typed_text_is_printed_between_quotes_on_one_line', ({ assert }) => {
    assert.equal(quotedText('Zelpha Glimworth'), '"Zelpha Glimworth"')
    assert.equal(quotedText(''), '""')
    assert.equal(quotedText('Ñandú d\u2019Or \u{1F333}'), '"Ñandú d\u2019Or \u{1F333}"')
    assert.equal(quotedText('first\nsecond\r\nthird'), String.raw`"first\nsecond\r\nthird"`)
  })

  test('test_no_typed_text_ends_its_own_quotes', ({ assert }) => {
    assert.equal(quotedText('Quimbo "the elder"'), String.raw`"Quimbo \"the elder\""`)
    assert.equal(quotedText(String.raw`a\"b`), String.raw`"a\\\"b"`)
    assert.equal(quotedText(String.raw`ends with \\`.slice(0, -1)), String.raw`"ends with \\"`)
    // Whatever was typed, the only quotes without a `\` before them are the two around it.
    for (const typed of ['"', '\\', '\\"', '" | "', '"\n"', 'a\\\\"', '\\\\\\']) {
      const printed = quotedText(typed)
      const inside = printed.slice(1, -1).replaceAll(/\\./g, '')
      assert.isTrue(printed.startsWith('"') && printed.endsWith('"'), typed)
      assert.notInclude(inside, '"', typed)
      assert.notInclude(inside, '\\', typed)
    }
  })

  test('test_what_nobody_sees_is_printed_as_its_number: {$i}')
    .with([
      ['Zel\u001B[31mpha', String.raw`"Zel\u{1b}[31mpha"`],
      ['a\u0000b\u0007c\u007F', String.raw`"a\u{0}b\u{7}c\u{7f}"`],
      ['a\tb', String.raw`"a\u{9}b"`],
      ['a\u200Bb\u200E\u202Ec', String.raw`"a\u{200b}b\u{200e}\u{202e}c"`],
      ['a\u2028b\u2029c', String.raw`"a\u{2028}b\u{2029}c"`],
      ['a\u00A0b\u3000c', String.raw`"a\u{a0}b\u{3000}c"`],
      ['\u3164\u2800\uFEFF', String.raw`"\u{3164}\u{2800}\u{feff}"`],
      ['x\u{E0041}\uE000', String.raw`"x\u{e0041}\u{e000}"`],
      ['a\uD800b', String.raw`"a\u{d800}b"`],
    ])
    .run(({ assert }, [typed, printed]) => {
      assert.equal(quotedText(typed), printed)
    })

  test('test_a_mark_never_sits_on_a_quote', ({ assert }) => {
    // It would cross out the quote that opens, or the one that the text typed itself.
    assert.equal(quotedText('\u0338abc'), String.raw`"\u{338}abc"`)
    assert.equal(quotedText('a"\u0338'), String.raw`"a\"\u{338}"`)
    assert.equal(quotedText('a\n\u0301'), String.raw`"a\n\u{301}"`)
    // On a letter it is that letter.
    assert.equal(quotedText('n\u0303'), '"n\u0303"')
  })
})
