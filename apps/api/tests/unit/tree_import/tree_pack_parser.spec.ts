import { test } from '@japa/runner'
import { encodeSnapshot } from '@monkiroots/shared'
import type { TreeData, TreeSnapshot } from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { parseTreeSource } from '#domain/tree_import/parse_tree_source'
import { PARSER_VERSION } from '#domain/tree_import/parser_version'
import { TreePackParser } from '#domain/tree_import/tree_pack_parser'

const NOW = '2001-01-01T00:00:00.000Z'
const tree = syntheticTree({ personCount: 60, cycles: 1, titledRate: 1 })
const packOf = (packed: TreeData) => ({
  ...encodeSnapshot(packed, NOW),
  parserVersion: PARSER_VERSION as unknown,
})
const damaged = (change: (pack: any) => void): TreeSnapshot => {
  const pack = structuredClone(packOf(tree))
  change(pack)
  return pack
}

test.group('Tree pack parser', () => {
  test('test_a_pack_reads_back_as_the_tree_that_was_packed', ({ assert }) => {
    const parsed = parseTreeSource(packOf(tree))

    assert.equal(parsed.format, 'tree_pack')
    assert.equal(parsed.exportedAt, NOW)
    assert.deepEqual(parsed.tree, tree)
  })

  test('test_an_older_pack_gets_the_countries_it_lacks', ({ assert }) => {
    const pack = packOf(
      smallTree(
        { a: {} },
        {
          places: [
            { id: 'p', name: 'Villa Serena, España', lat: null, lng: null, countryCode: null },
          ],
        }
      )
    )
    delete pack.places.precision
    delete pack.places.approximate
    delete pack.places.standardName

    assert.containsSubset(parseTreeSource(pack).tree.places, [
      { id: 'p', countryCode: 'ES', precision: 'locality', approximate: false },
    ])
  })

  test('test_an_older_pack_has_no_titles_occupations_or_other_names', ({ assert }) => {
    const pack = packOf(smallTree({ a: { titles: ['Duke of Fizz'] } }))
    delete pack.persons.titles
    delete pack.persons.occupations
    delete pack.persons.otherNames

    const [person] = parseTreeSource(pack).tree.persons
    assert.deepEqual([person.titles, person.occupations, person.otherNames], [[], [], []])
  })

  test('test_a_pack_of_another_version_is_rejected', ({ assert }) => {
    assert.throws(
      () => parseTreeSource({ ...packOf(tree), v: 2 }),
      /version 1 of the tree pack only/
    )
  })

  test('test_a_pack_from_an_older_parser_is_refused', ({ assert }) => {
    for (const parserVersion of [PARSER_VERSION - 1, 1]) {
      assert.throws(
        () => parseTreeSource({ ...packOf(tree), parserVersion }),
        /older version of the app made this pack.*Pack the export again/
      )
    }
  })

  test('test_a_pack_without_a_parser_version_is_refused', ({ assert }) => {
    for (const parserVersion of [undefined, null, String(PARSER_VERSION), PARSER_VERSION + 0.5]) {
      assert.throws(
        () => parseTreeSource({ ...packOf(tree), parserVersion }),
        /older version of the app made this pack.*Pack the export again/
      )
    }
  })

  test('test_a_pack_cannot_carry_more_than_the_caps', ({ assert }) => {
    const many = [...'abcdefg']
    const long = 'x'.repeat(500)
    const { persons } = parseTreeSource(
      packOf(
        smallTree({
          a: { titles: many, occupations: many, otherNames: many },
          b: { titles: [long], occupations: [long], otherNames: [long] },
          c: { titles: ['Duke', ' DÚKE '], occupations: ['', ' '], otherNames: ['C', 'Zorvan'] },
        })
      )
    ).tree
    const short = 'x'.repeat(120)

    assert.deepEqual(
      persons.map(({ titles, occupations, otherNames }) => [titles, occupations, otherNames]),
      [
        [many.slice(0, 5), many.slice(0, 5), ['b', 'c', 'd']],
        [[short], [short], [short]],
        // The name the person goes by is not another one.
        [['Duke'], [], ['Zorvan']],
      ]
    )
  })

  test('test_a_damaged_pack_is_rejected: {$i}')
    .with([
      damaged((pack) => delete pack.persons),
      damaged((pack) => pack.persons.living.pop()),
      damaged((pack) => (pack.persons.living[0] = false)),
      damaged((pack) => (pack.persons.surname[0] = pack.strings.length)),
      damaged((pack) => (pack.persons.birth.row[0] = 60)),
      damaged((pack) => (pack.persons.birth.year[0] = 0)),
      damaged((pack) => (pack.links.parent[0] = 60)),
      damaged((pack) => (pack.links.role[0] = 9)),
      damaged((pack) => (pack.strings[0] = null)),
      damaged((pack) => (pack.places.lat[0] = 'north')),
      damaged((pack) => (pack.places.precision[0] = 5)),
      damaged((pack) => pack.places.approximate.pop()),
      damaged((pack) => delete pack.places.precision),
      damaged((pack) => (pack.places.standardName[0] = pack.strings.length)),
      damaged((pack) => delete pack.persons.occupations),
      damaged((pack) => (pack.persons.titles.row[0] = 60)),
      damaged((pack) => (pack.persons.titles.text[0] = -1)),
      damaged((pack) => pack.persons.titles.text.pop()),
    ])
    .run(({ assert }, pack) => {
      assert.throws(() => parseTreeSource(pack), 'The tree pack is damaged')
    })

  test('test_a_pack_with_absurd_years_or_counts_is_refused', ({ assert }) => {
    const withYear = (year: unknown) => damaged((pack) => (pack.persons.birth.year[0] = year))
    const withCount = (count: unknown) => damaged((pack) => (pack.persons.sourceCount[0] = count))

    for (const pack of [
      ...[10_000, -10_000, 2 ** 53, -(2 ** 60), 1e300, 1800.5].map(withYear),
      ...[-1, 0.5, 1_000_001, 2 ** 53, 1e300].map(withCount),
      damaged((it) => (it.persons.death.year[0] = 1e9)),
    ]) {
      assert.throws(() => parseTreeSource(pack), 'The tree pack is damaged')
    }
    for (const pack of [withYear(9999), withYear(-9999), withYear(null), withCount(1_000_000)]) {
      assert.equal(parseTreeSource(pack).format, 'tree_pack')
    }
  })

  test('test_a_pack_with_too_many_persons_is_rejected', ({ assert }) => {
    const parse = () => new TreePackParser().parse(packOf(tree), { maxPersons: 59 })

    assert.throws(parse, /60 persons and the limit is 59/)
  })
})
