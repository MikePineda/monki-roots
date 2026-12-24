import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { encodeCompactSnapshot } from './compact_snapshot_writer.ts'
import { redactLiving } from './living_redaction.ts'
import {
  decodeSnapshot,
  encodeSnapshot,
  UnsupportedSnapshotVersionError,
} from './snapshot_codec.ts'
import type { TreeData } from './tree_graph.ts'

const NOW = '2001-01-01T00:00:00.000Z'
const at = (year: number, correctedCountry?: string | null, placeId = 'town') => ({
  ...{ year, formal: null, original: null, placeId },
  ...(correctedCountry !== undefined && { correctedCountry }),
})
const places = [{ id: 'town', name: 'Fizz', lat: null, lng: null, countryCode: 'IT' }]
const tree = smallTree(
  {
    me: { father: 'dad', mother: 'mum', living: true, born: at(1990, 'AD') },
    dad: { born: at(1950), died: at(1999, 'GE') },
    mum: { born: at(1951, null), died: at(1998, 'FR') },
    gran: { born: at(1900, 'GE'), died: at(1950) },
    lost: { born: at(1900, 'MT', 'a place the tree does not have') },
  },
  {
    places,
    couples: [
      { person1Id: 'dad', person2Id: 'mum', marriage: at(1970, 'FR') },
      { person1Id: 'me', person2Id: 'mum', marriage: at(1980, 'AL') },
    ],
  }
)
const wire = (data: TreeData) => JSON.parse(JSON.stringify(encodeCompactSnapshot(data, NOW)))

/** Everything the owner said, in the order of the events. */
const said = ({ persons, couples }: TreeData) =>
  [
    ...persons.flatMap(({ birth, death }) => [birth, death]),
    ...couples.map(({ marriage }) => marriage),
  ].flatMap((event) => (event?.correctedCountry === undefined ? [] : [event.correctedCountry]))

const withoutCorrections = (data: TreeData): TreeData =>
  JSON.parse(JSON.stringify(data, (key, value) => (key === 'correctedCountry' ? undefined : value)))

test('test_a_snapshot_carries_what_the_owner_said_of_each_event', () => {
  const snapshot = wire(tree)

  assert.deepEqual(snapshot.corrections, {
    gap: [0, 1, 0, 0, 0, 2, 0],
    country: [0, 1, -1, 2, 1, 2, 3],
    countries: ['AD', 'GE', 'FR', 'AL'],
  })
  const decoded = decodeSnapshot(snapshot)
  assert.deepEqual(said(decoded), ['AD', 'GE', null, 'FR', 'GE', 'FR', 'AL'])
  assert.equal(decoded.persons[1].birth!.correctedCountry, undefined)
  assert.equal(decoded.persons[1].death!.correctedCountry, 'GE')
  assert.equal('correctedCountry' in decoded.persons[1].birth!, false)
})

test('test_a_reader_from_before_the_corrections_finds_the_snapshot_whole', () => {
  // It ignores the key it does not know, and refuses a snapshot with a text nobody names.
  const { corrections, ...known } = wire(tree)

  assert.ok(corrections)
  assert.deepEqual(known, wire(withoutCorrections(tree)))
  assert.deepEqual(said(decodeSnapshot(known)), [])
})

test('test_a_tree_without_corrections_gives_the_same_bytes_as_before', () => {
  assert.equal('corrections' in wire(withoutCorrections(tree)), false)
})

test('test_the_first_version_has_no_corrections', () => {
  assert.deepEqual(said(decodeSnapshot(encodeSnapshot(tree, NOW))), [])
})

for (const policy of ['name_only', 'hidden'] as const) {
  test(`test_nothing_is_said_of_an_event_of_the_living (${policy})`, () => {
    const redacted = wire(redactLiving(tree, policy))

    assert.deepEqual(said(decodeSnapshot(redacted)), ['GE', null, 'FR', 'GE', 'FR'])
    assert.deepEqual(redacted.corrections.countries, ['GE', 'FR'])
  })
}

const DAMAGES: Record<string, (corrections: any) => void> = {
  'no gaps': (c) => delete c.gap,
  'a column too short': (c) => c.country.pop(),
  'a gap back': (c) => (c.gap[1] = -1),
  'a gap that is no number': (c) => (c.gap[1] = '1'),
  'an event beyond the last': (c) => (c.gap[6] = 99),
  'an event without a place': (c) => (c.gap[5] = 1),
  'a country ahead of its turn': (c) => (c.country[0] = 1),
  'a country below none': (c) => (c.country[0] = -2),
  'a country nobody names': (c) => c.countries.push('MX'),
  'a country twice': (c) => (c.countries[1] = 'AD'),
  'a country that is missing': (c) => c.countries.pop(),
  'a country that is no code': (c) => (c.countries[0] = 'Andorra'),
  'a country in small letters': (c) => (c.countries[0] = 'ad'),
  'a hole': (c) => delete c.gap[3],
}
for (const [name, damage] of Object.entries(DAMAGES)) {
  test(`test_malformed_corrections_are_rejected (${name})`, () => {
    const snapshot = wire(tree)
    damage(snapshot.corrections)
    assert.throws(() => decodeSnapshot(snapshot), UnsupportedSnapshotVersionError)
  })
}

test('test_malformed_corrections_are_rejected (no table)', () => {
  for (const corrections of [null, [], 1, 'x']) {
    assert.throws(
      () => decodeSnapshot({ ...wire(tree), corrections }),
      UnsupportedSnapshotVersionError
    )
  }
})
