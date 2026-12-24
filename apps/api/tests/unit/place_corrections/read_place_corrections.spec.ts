import { test } from '@japa/runner'
import { readPlaceCorrections } from '#domain/place_corrections/read_place_corrections'

const ONE = '{"place":"Zandrobar","standard":null,"centuries":[5],"country":"GE"}'
const OTHER = '{"place":"Fizz","standard":null,"centuries":"all","country":null}'
const file = (...corrections: string[]) => `{"version":1,"corrections":[${corrections.join(',')}]}`
const read = (text: string) => readPlaceCorrections(Buffer.from(text))

test.group('Read place corrections', () => {
  test('test_a_file_without_repeated_keys_is_read', ({ assert }) => {
    // Both corrections have the same keys, and a text may look like a key or like the shape.
    const tricky = ONE.replace('Zandrobar', '{\\"place\\":[,\\\\')
    assert.lengthOf(read(file(ONE, OTHER, tricky)), 3)
    assert.lengthOf(read(`\ufeff${file(ONE)}`), 1)
  })

  test('test_a_key_written_twice_is_refused_by_its_position: {0}')
    .with([
      ['the list', file(ONE).replace(/}$/, ',"corrections":[]}'), 'a key'],
      ['the version', file(ONE).replace(/}$/, ',"version":1}'), 'a key'],
      ['a country', file(OTHER, ONE.replace(/}$/, ',"country":"FR"}')), 'correction 2: a key'],
      [
        'an escaped key',
        file(OTHER, OTHER, ONE.replace(/}$/, ',"\\u0063ountry":"FR"}')),
        'correction 3: a key',
      ],
      [
        'inside a value',
        file(ONE.replace('[5]', '[{"Zandrobar":1,"Zandrobar":2}]')),
        'correction 1: a key',
      ],
      ['inside another key', '{"version":[{"a":1,"a":2}],"corrections":[]}', 'a key'],
    ])
    .run(({ assert }, [, text, where]) => {
      assert.throws(
        () => read(text),
        `The file was refused and nothing changed: ${where} is written twice`
      )
    })

  test('test_a_text_of_some_megabytes_is_read', ({ assert }) => {
    for (const long of ['x'.repeat(7e6), '\\u0061'.repeat(1e6), '\\\\'.repeat(3e6)]) {
      assert.lengthOf(read(file(ONE.replace('Zandrobar', long))), 1)
    }
  })

  test('test_what_is_not_utf_8_is_refused', ({ assert }) => {
    const bytes = Buffer.from(file(ONE))
    bytes[bytes.indexOf('Zandrobar')] = 0xff
    assert.throws(
      () => readPlaceCorrections(bytes),
      'The file was refused and nothing changed: it is not UTF-8 text'
    )
  })

  test('test_what_is_not_json_is_refused', ({ assert }) => {
    assert.throws(() => read('{"Zandrobar"'), 'The file is not valid JSON')
  })
})
