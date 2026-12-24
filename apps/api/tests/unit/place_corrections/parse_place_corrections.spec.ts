import { test } from '@japa/runner'
import { parsePlaceCorrections } from '#domain/place_corrections/parse_place_corrections'
import { TreeOperationError } from '#domain/tree_operation_error'

const PLACE = 'Kingdom of Zandrobar'
const entry = (changes: object = {}) => ({
  ...{ place: PLACE, standard: null, centuries: [5, 6], country: 'GE' },
  ...changes,
})
const file = (...corrections: unknown[]) => ({ version: 1, corrections })

function refusal(content: unknown): string {
  try {
    parsePlaceCorrections(content)
  } catch (error) {
    if (error instanceof TreeOperationError && error.code === 'E_INVALID_PLACE_CORRECTIONS') {
      return error.message.replace('The file was refused and nothing changed: ', '')
    }
    throw error
  }
  return 'accepted'
}

test.group('Parse place corrections', () => {
  test('test_every_field_of_a_correction_is_read', ({ assert }) => {
    const corrections = [
      entry(),
      entry({ standard: 'Zandrobar, Quarzel', centuries: 'all', country: null }),
      entry({ centuries: [-98, 0, 100] }),
    ]
    assert.deepEqual(parsePlaceCorrections(file(...corrections)), corrections)
    assert.deepEqual(parsePlaceCorrections(file()), [])
  })

  test('test_a_file_that_is_not_a_list_of_corrections_is_refused: {0}')
    .with([
      ['a list', [], 'it is not an object'],
      ['nothing', null, 'it is not an object'],
      ['no version', { corrections: [] }, '"version" is not 1'],
      ['another version', { version: 2, corrections: [] }, '"version" is not 1'],
      ['a version as text', { version: '1', corrections: [] }, '"version" is not 1'],
      [
        'an unknown key',
        { ...file(), [PLACE]: 1 },
        'it has "version" and "corrections", and nothing else',
      ],
      ['no list', { version: 1, corrections: {} }, '"corrections" is not a list'],
      ['too many', file(...Array(20_001).fill(entry())), 'it has more than 20000 corrections'],
    ] as [string, unknown, string][])
    .run(({ assert }, [, content, message]) => {
      assert.equal(refusal(content), message)
    })

  const KEYS = 'it has "place", "standard", "centuries" and "country", and nothing else'
  const CENTURIES =
    '"centuries" is neither "all" nor a list of different whole numbers from -99 to 100'
  const COUNTRY = '"country" is neither null nor an ISO 3166-1 code of two capital letters'

  test('test_a_wrong_correction_is_refused_by_its_position: {0}')
    .with([
      ['a text', PLACE, 'it is not an object'],
      ['a list', [], 'it is not an object'],
      ['an unknown key', entry({ [PLACE]: 1 }), KEYS],
      ['a missing key', { place: PLACE, centuries: 'all', country: 'GE' }, KEYS],
      ['a place that is no text', entry({ place: 7 }), '"place" is not a text'],
      ['an empty place', entry({ place: ' ' }), '"place" is not a text'],
      [
        'a standard that is no text',
        entry({ standard: 7 }),
        '"standard" is neither a text nor null',
      ],
      ['an empty standard', entry({ standard: '' }), '"standard" is neither a text nor null'],
      ...[
        ['half of a character', '\ud800'],
        ['the other half', 'Fizz\udc00'],
        ['a zero', 'Fizz\0'],
        ['a new line', 'Fizz\n'],
      ].flatMap(([kind, text]) =>
        ['place', 'standard'].map((key) => [
          ...[`${kind} in ${key}`, entry({ [key]: text })],
          `"${key}" has a control character or half of a character`,
        ])
      ),
      ['no century', entry({ centuries: [] }), CENTURIES],
      ['another word', entry({ centuries: 'some' }), CENTURIES],
      ['half a century', entry({ centuries: [5.5] }), CENTURIES],
      ['a century as text', entry({ centuries: ['5'] }), CENTURIES],
      ['a century twice', entry({ centuries: [5, 5] }), CENTURIES],
      ['a century too early', entry({ centuries: [-100] }), CENTURIES],
      ['a century too late', entry({ centuries: [101] }), CENTURIES],
      ['an unknown country', entry({ country: 'ZZ' }), COUNTRY],
      ['a country in small letters', entry({ country: 'ge' }), COUNTRY],
      ['a country by its name', entry({ country: 'Zandrobar' }), COUNTRY],
      ['a country that is a list', entry({ country: ['GE'] }), COUNTRY],
    ] as [string, unknown, string][])
    .run(({ assert }, [, wrong, rule]) => {
      const message = refusal(file(entry({ place: 'Fizz' }), wrong))
      assert.equal(message, `correction 2: ${rule}`)
      assert.notInclude(message, 'androbar')
    })

  test('test_two_corrections_of_one_place_and_time_are_refused: {0} and {1}')
    .with([
      [
        [5, 6],
        [6, 7],
      ],
      [[5], 'all'],
      ['all', [5]],
      ['all', 'all'],
    ])
    .run(({ assert }, [first, second]) => {
      const message = refusal(
        file(
          ...[entry({ place: 'Fizz' }), entry({ centuries: first })],
          entry({ centuries: second, country: null })
        )
      )
      assert.equal(message, 'correction 3: it is of the same place and time as correction 2')
    })

  test('test_a_whole_pair_is_a_character_like_another', ({ assert }) => {
    assert.equal(refusal(file(entry({ place: 'Zandr\u{1f333}bar' }))), 'accepted')
  })

  test('test_other_centuries_or_another_pair_of_texts_are_another_correction', ({ assert }) => {
    const others = file(
      ...[entry(), entry({ centuries: [7] }), entry({ standard: 'Zandrobar' })],
      ...[entry({ place: `${PLACE} ` }), entry({ place: PLACE.toUpperCase() })]
    )
    assert.equal(refusal(others), 'accepted')
  })
})
