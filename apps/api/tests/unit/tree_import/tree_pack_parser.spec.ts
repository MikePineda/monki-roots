import { test } from '@japa/runner'
import { encodeSnapshot } from '@monkiroots/shared'
import type { TreeSnapshot } from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { parseTreeSource } from '#domain/tree_import/parse_tree_source'
import { TreePackParser } from '#domain/tree_import/tree_pack_parser'

const NOW = '2001-01-01T00:00:00.000Z'
const tree = syntheticTree({ personCount: 60, cycles: 1, titledRate: 1 })
const damaged = (change: (pack: any) => void): TreeSnapshot => {
  const pack = structuredClone(encodeSnapshot(tree, NOW))
  change(pack)
  return pack
}

test.group('Tree pack parser', () => {
  test('test_a_pack_reads_back_as_the_tree_that_was_packed', ({ assert }) => {
    const parsed = parseTreeSource(encodeSnapshot(tree, NOW))

    assert.equal(parsed.format, 'tree_pack')
    assert.equal(parsed.exportedAt, NOW)
    assert.deepEqual(parsed.tree, tree)
  })

  test('test_an_older_pack_gets_the_countries_it_lacks', ({ assert }) => {
    const pack = encodeSnapshot(
      smallTree(
        { a: {} },
        {
          places: [
            { id: 'p', name: 'Villa Serena, España', lat: null, lng: null, countryCode: null },
          ],
        }
      ),
      NOW
    )
    delete pack.places.precision
    delete pack.places.approximate
    delete pack.places.standardName

    assert.containsSubset(parseTreeSource(pack).tree.places, [
      { id: 'p', countryCode: 'ES', precision: 'locality', approximate: false },
    ])
  })

  test('test_an_older_pack_has_no_titles_occupations_or_other_names', ({ assert }) => {
    const pack = encodeSnapshot(smallTree({ a: { titles: ['Duke of Fizz'] } }), NOW)
    delete pack.persons.titles
    delete pack.persons.occupations
    delete pack.persons.otherNames

    const [person] = parseTreeSource(pack).tree.persons
    assert.deepEqual([person.titles, person.occupations, person.otherNames], [[], [], []])
  })

  test('test_a_pack_of_another_version_is_rejected', ({ assert }) => {
    assert.throws(
      () => parseTreeSource({ ...encodeSnapshot(tree, NOW), v: 2 }),
      /version 1 of the tree pack only/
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

  test('test_a_pack_with_too_many_persons_is_rejected', ({ assert }) => {
    const parse = () => new TreePackParser().parse(encodeSnapshot(tree, NOW), { maxPersons: 59 })

    assert.throws(parse, /60 persons and the limit is 59/)
  })
})
