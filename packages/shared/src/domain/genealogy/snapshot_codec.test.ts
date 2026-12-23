import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { syntheticTree } from '../../testing/synthetic_tree.ts'
import { redactLiving } from './living_redaction.ts'
import {
  decodeSnapshot,
  encodeSnapshot,
  UnsupportedSnapshotVersionError,
} from './snapshot_codec.ts'
import type { TreeSnapshot } from './snapshot_codec.ts'
import type { Place, TreeData } from './tree_graph.ts'

const overTheWire = (tree: TreeData): TreeData =>
  decodeSnapshot(JSON.parse(JSON.stringify(encodeSnapshot(tree, '2001-01-01'))) as TreeSnapshot)

test('test_a_decoded_snapshot_equals_the_encoded_tree', () => {
  const tree = syntheticTree({ personCount: 1500, spineLength: 90, cycles: 2 })
  assert.deepEqual(overTheWire(tree), tree)
})

for (const policy of ['name_only', 'hidden'] as const) {
  test(`test_a_${policy}_tree_survives_the_round_trip`, () => {
    const tree = redactLiving(syntheticTree({ livingGenerations: 3 }), policy)
    assert.deepEqual(overTheWire(tree), tree)
  })
}

test('test_an_event_without_any_detail_is_not_the_same_as_no_event', () => {
  const empty = { year: null, formal: null, original: null, placeId: null }
  const tree = smallTree({ me: { born: empty } })
  assert.deepEqual(overTheWire(tree).persons[0].birth, empty)
  assert.equal(overTheWire(tree).persons[0].death, null)
})

test('test_unusual_display_names_and_empty_texts_survive', () => {
  const tree = smallTree({ me: { givenName: '', surname: '' }, a: { surname: 'Glimworth' } })
  tree.persons[1].displayName = 'Glimworth the Vast'
  tree.persons[1].birth = { year: null, formal: '', original: '', placeId: 'nowhere' }
  assert.deepEqual(overTheWire(tree), tree)
})

test('test_links_to_persons_outside_the_tree_survive', () => {
  const tree = smallTree(
    { me: { father: 'dad' } },
    { couples: [{ person1Id: 'ghost', person2Id: 'dad', marriage: null }] }
  )
  tree.parentLinks.push({ ...tree.parentLinks[0], parentId: 'ghost', preferred: false })
  assert.deepEqual(overTheWire(tree), tree)
})

test('test_the_snapshot_round_trips_the_new_place_fields', () => {
  const precisions = ['point', 'locality', 'region', 'country', 'unknown'] as const
  const places = precisions.flatMap((precision) =>
    [true, false].map((approximate): Place => ({
      id: `${precision} ${approximate}`,
      name: 'Port Glimmer',
      standardName: approximate ? 'Port Glimmer, Quarzelia' : null,
      lat: null,
      lng: null,
      countryCode: 'XA',
      precision,
      approximate,
    }))
  )
  assert.deepEqual(overTheWire(smallTree({ me: {} }, { places })).places, places)
})

test('test_an_older_snapshot_still_decodes', () => {
  const tree = syntheticTree({ personCount: 50 })
  const older = encodeSnapshot(tree, 'then')
  delete older.places.precision
  delete older.places.approximate
  delete older.places.standardName

  const places = tree.places.map((place) => ({
    ...place,
    precision: 'unknown',
    approximate: false,
  }))
  assert.equal(older.v, 1)
  assert.deepEqual(decodeSnapshot(older), { ...tree, places })
})

const detailed = smallTree({
  me: { titles: ['Duke of Fizz', 'Count of Tarn'], otherNames: ['Zorvan the Vast'] },
  dad: {},
  mum: { titles: ['Duke of Fizz'], occupations: ['Cloud tamer'] },
})

test('test_titles_occupations_and_other_names_survive_the_round_trip', () => {
  assert.deepEqual(overTheWire(detailed), detailed)
  const { strings } = encodeSnapshot(detailed, 'now')
  assert.equal(strings.filter((text) => text === 'Duke of Fizz').length, 1)
})

test('test_older_snapshots_decode_with_empty_lists', () => {
  const older = encodeSnapshot(detailed, 'then')
  delete older.persons.titles
  delete older.persons.occupations
  delete older.persons.otherNames

  assert.equal(older.v, 1)
  for (const { titles, occupations, otherNames } of decodeSnapshot(older).persons) {
    assert.deepEqual([titles, occupations, otherNames], [[], [], []])
  }
})

test('test_a_person_built_without_the_lists_encodes_like_one_with_empty_lists', () => {
  const bare = smallTree({ me: {} })
  const { titles, occupations, otherNames, ...person } = bare.persons[0]
  assert.deepEqual([titles, occupations, otherNames], [[], [], []])
  assert.deepEqual(encodeSnapshot({ ...bare, persons: [person] }, ''), encodeSnapshot(bare, ''))
})

test('test_a_precision_from_a_later_version_reads_as_unknown', () => {
  const later = encodeSnapshot(syntheticTree({ personCount: 5 }), 'later')
  later.places.precision![0] = 99
  assert.equal(decodeSnapshot(later).places[0].precision, 'unknown')
})

test('test_repeated_texts_are_sent_once', () => {
  const tree = smallTree({ a: { surname: 'Glimworth' }, b: { surname: 'Glimworth' } })
  const { strings } = encodeSnapshot(tree, 'now')
  assert.equal(strings.filter((text) => text === 'Glimworth').length, 1)
})

test('test_the_snapshot_carries_version_name_root_and_the_given_time', () => {
  const { v, treeName, rootPersonId, generatedAt } = encodeSnapshot(smallTree({ me: {} }), 'then')
  assert.deepEqual([v, treeName, rootPersonId, generatedAt], [1, 'Small tree', 'me', 'then'])
})

for (const version of [0, 2, '1', undefined]) {
  test(`test_an_unknown_snapshot_version_is_a_typed_error (${JSON.stringify(version)})`, () => {
    const snapshot = { ...encodeSnapshot(smallTree({ me: {} }), 'now'), v: version }
    assert.throws(
      () => decodeSnapshot(snapshot as TreeSnapshot),
      (error) => error instanceof UnsupportedSnapshotVersionError && error.version === version
    )
  })
}

test('test_something_that_is_no_snapshot_is_the_same_typed_error', () => {
  assert.throws(
    () => decodeSnapshot(null as unknown as TreeSnapshot),
    UnsupportedSnapshotVersionError
  )
})

for (const value of [1, 2, -1, '0', '', false, true, null, undefined]) {
  test(`test_only_an_exact_zero_is_a_deceased_person (${JSON.stringify(value)})`, () => {
    const damaged = encodeSnapshot(smallTree({ me: {}, dad: {} }), 'now')
    damaged.persons.living = [value, 0] as unknown as (0 | 1)[]
    assert.deepEqual(
      decodeSnapshot(damaged).persons.map(({ living }) => living),
      [true, false]
    )
  })
}

const PERSON_COLUMNS = [
  'givenName',
  'surname',
  'displayName',
  'gender',
  'living',
  'sourceCount',
] as const
for (const column of PERSON_COLUMNS) {
  test(`test_a_column_shorter_than_the_persons_is_a_typed_error (${column})`, () => {
    const damaged = encodeSnapshot(smallTree({ me: {}, dad: {} }), 'now')
    damaged.persons[column].pop()
    assert.throws(
      () => decodeSnapshot(damaged),
      (error) => error instanceof UnsupportedSnapshotVersionError && error.version === 1
    )
  })
}
