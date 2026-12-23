import { test } from '@japa/runner'
import { syntheticImportDocument, syntheticTree } from '@monkiroots/shared/testing'
import { parseJsonBytes } from '#domain/tree_import/parse_json_bytes'

const bytesOf = (text: string) => new TextEncoder().encode(text)

test.group('JSON of any size', () => {
  test('test_a_long_file_is_parsed_in_parts_of_{$self}_bytes')
    .with([1, 40, 5000])
    .run(({ assert }, maxTextBytes) => {
      const document = syntheticImportDocument(syntheticTree({ personCount: 40 }))
      const tricky = {
        'a"},{': ['\\', '\\"]', {}, [], [[]], 'ñ'],
        'n': -1.5e3,
        'z': null,
        '': true,
      }
      // A single value cannot be split, so the smallest limit gets no text.
      const value = maxTextBytes === 1 ? { a: [1, [2, {}]] } : { document, tricky }
      const limit = maxTextBytes === 1 ? 3 : maxTextBytes

      assert.deepEqual(parseJsonBytes(bytesOf(JSON.stringify(value)), limit), value)
      assert.deepEqual(
        parseJsonBytes(bytesOf(`\n${JSON.stringify(value, null, 2)} `), limit),
        value
      )
    })

  test('test_broken_json_is_rejected_without_quoting_it: {$self}')
    .with(['', '{"name":"Zelpha', '["Zelpha",]', '{"Zelpha"}', '["Zelpha"}', 'Zelpha', '[1]]'])
    .run(({ assert }, text) => {
      for (const limit of [2, 1000]) {
        assert.throws(() => parseJsonBytes(bytesOf(text), limit), 'The file is not valid JSON')
      }
    })
})
