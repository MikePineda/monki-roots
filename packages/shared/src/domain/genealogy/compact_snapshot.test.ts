import assert from 'node:assert/strict'
import { test } from 'node:test'
import { placesByPosition } from '../../testing/places_by_position.ts'
import { smallTree } from '../../testing/small_tree.ts'
import { syntheticTree } from '../../testing/synthetic_tree.ts'
import type { CompactSnapshot } from './compact_snapshot.ts'
import { encodeCompactSnapshot } from './compact_snapshot_writer.ts'
import { redactLiving } from './living_redaction.ts'
import {
  decodeSnapshot,
  encodeSnapshot,
  UnsupportedSnapshotVersionError,
} from './snapshot_codec.ts'
import type { LifeEvent, TreeData } from './tree_graph.ts'

const NOW = '2001-01-01T00:00:00.000Z'
const wire = (tree: TreeData): string => JSON.stringify(encodeCompactSnapshot(tree, NOW))
const overTheWire = (tree: TreeData): TreeData => decodeSnapshot(JSON.parse(wire(tree)))

const event = (
  year: number | null,
  formal: string | null,
  original: string | null,
  placeId: string | null = null
): LifeEvent => ({ year, formal, original, placeId })
const place = (id: string, countryCode: string | null, standardName: string | null = null) => ({
  ...{ id, name: `Port ${id}`, standardName, lat: null, lng: null, countryCode },
})

/** By hand: what the synthetic trees do not have. */
const edgeCases = smallTree(
  {
    me: { father: 'dad', mother: 'mum', living: true, born: 1990, givenName: 'Zelpha' },
    dad: {
      father: 'gramps',
      born: event(1800, '+1800/+1810', 'between 1800 and 1810', 'b'),
      died: event(1870, 'A+1870-04', 'about April 1870', 'a'),
      sources: 3,
      titles: ['Duke of Fizz', 'Count of Tarn'],
      occupations: ['Cloud tamer'],
      otherNames: ['Zorvan the Vast', 'Zorvan'],
    },
    mum: { born: event(1700, null, '12 Mar 1700'), died: event(null, null, 'long ago', 'c') },
    gramps: { born: event(-50, '-0050', '50 BC'), died: event(-1, '-0001-02-03', '1 BC', 'a') },
    typed: { born: event(1650, null, 'abt 1650'), died: event(1700, '+1700', null, 'nowhere') },
    odd: { born: event(1600, ' +1600 ', ''), died: event(1650, 'soon', 'AD 1650') },
    empty: { born: event(null, null, null), givenName: '', surname: '' },
    early: { died: event(33, '+0033', 'AD 33', 'c') },
    precise: { born: event(1700, '+1700-02-03T10:00:00Z', '3 Feb 1700') },
    differs: { born: event(1701, '+1700', '1700') },
  },
  {
    places: [
      place('a', 'ES', 'Port a'),
      place('b', null, 'Port b, España'),
      place('c', 'ES'),
      { ...place('unused', 'MX'), lat: -1.5, lng: 0, approximate: true, precision: 'region' },
    ],
    couples: [
      { person1Id: 'dad', person2Id: 'mum', marriage: event(1825, '+1825', '1825', 'b') },
      { person1Id: 'ghost', person2Id: 'mum', marriage: null },
    ],
    links: [
      { childId: 'me', parentId: 'ghost', role: 'unknown', lineage: 'adoptive', preferred: false },
      { childId: 'phantom', parentId: 'dad', role: 'father', lineage: 'step', preferred: true },
    ],
  }
)
edgeCases.persons[1].displayName = 'Sir dad of Tarn'
edgeCases.persons[2].displayName = 'Somebody else'
edgeCases.persons[6].displayName = 'No name parts'

const TREES: Record<string, TreeData> = {
  'edge cases': edgeCases,
  'one person': smallTree({ me: {} }),
  'nobody': smallTree({}),
  'synthetic': syntheticTree({ personCount: 1500, spineLength: 90, cycles: 2 }),
  'synthetic details': syntheticTree({ titledRate: 0.4, occupationRate: 0.3, otherNameRate: 0.4 }),
  'real shape': syntheticTree({ realShape: true, personCount: 2000, placeCount: 900 }),
}
for (const [name, tree] of Object.entries(TREES)) {
  for (const policy of ['full', 'name_only', 'hidden'] as const) {
    test(`test_v1_and_v2_decode_to_the_same_tree (${name}, ${policy})`, () => {
      const redacted = redactLiving(tree, policy)
      const first = decodeSnapshot(JSON.parse(JSON.stringify(encodeSnapshot(redacted, NOW))))
      assert.deepEqual(overTheWire(redacted), placesByPosition(first))
    })
  }
}

test('test_v1_and_v2_decode_to_the_same_tree (random trees)', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const tree = syntheticTree({ seed, personCount: 80, realShape: seed % 2 === 0, placeCount: 30 })
    assert.deepEqual(overTheWire(tree), placesByPosition(tree), `seed ${seed}`)
  }
})

test('test_no_place_is_not_the_place_whose_id_is_empty', () => {
  const tree = smallTree(
    { me: { born: event(1700, null, null, null), died: event(1750, null, null, '') } },
    { places: [place('', 'MX')] }
  )
  const [me] = overTheWire(tree).persons
  assert.deepEqual([me.birth!.placeId, me.death!.placeId], [null, '0'])
  assert.deepEqual(overTheWire(tree), placesByPosition(tree))
})

test('test_the_same_tree_always_encodes_to_the_same_bytes', () => {
  const options = { realShape: true, personCount: 1000, placeCount: 400 }
  assert.equal(wire(syntheticTree(options)), wire(syntheticTree(options)))
  assert.equal(wire(edgeCases), wire(structuredClone(edgeCases)))
  assert.equal(wire(overTheWire(edgeCases)), wire(edgeCases))
})

test('test_the_id_of_a_place_never_leaves', () => {
  const tree = smallTree(
    { me: { born: event(1700, null, null, 'typed:Vexmouth') } },
    { places: [{ ...place('typed:Vexmouth', null), name: 'Tarn Hollow' }] }
  )
  assert.ok(!wire(tree).includes('Vexmouth'))
})

test('test_a_date_that_the_numbers_tell_is_not_sent_as_text', () => {
  const { strings, events } = encodeCompactSnapshot(
    smallTree({ me: { born: event(1836, '+1836-04-03', '3 April 1836') } }),
    NOW
  )
  assert.deepEqual(strings, ['me', ''])
  assert.deepEqual([events.month, events.day, events.text], [[4], [3], []])
})

const SECRETS = {
  givenName: 'Secreta',
  surname: 'Hushwell',
  displayName: 'Lady Secreta Hushwell of Quietmoor',
  title: 'Keeper of Whispers',
  occupation: 'Secret keeper',
  otherName: 'Murmura Hushwell',
  original: '17 Smarch 1987',
  formal: '+1987-03-17/+1987-03-18',
  place: 'The blue house',
}
const NAMES = [SECRETS.givenName, SECRETS.surname, 'Quietmoor']

/** Every number of the events of a snapshot. */
const numbersOf = ({ events }: CompactSnapshot) => Object.values(events).flat()

for (const policy of ['full', 'name_only', 'hidden'] as const) {
  test(`test_the_v2_snapshot_of_a_living_person_carries_only_what_the_policy_allows (${policy})`, () => {
    const { givenName, surname, title, occupation, otherName, formal, original } = SECRETS
    const tree = smallTree(
      {
        me: {
          ...{ living: true, givenName, surname, father: 'dad', sources: 7 },
          ...{ titles: [title], occupations: [occupation], otherNames: [otherName] },
          born: event(1987, formal, original, 'home'),
          died: event(1999, '+1999-11-23', '23 November 1999', 'home'),
        },
        dad: {},
      },
      {
        places: [{ ...place('home', 'MX'), name: SECRETS.place }],
        couples: [
          { person1Id: 'me', person2Id: 'dad', marriage: event(1998, '+1998-12-24', null, 'home') },
        ],
      }
    )
    tree.parentLinks[0].lineage = 'adoptive'
    tree.persons[0].displayName = SECRETS.displayName

    const snapshot = encodeCompactSnapshot(redactLiving(tree, policy), NOW)
    const text = JSON.stringify(snapshot)
    const [me] = decodeSnapshot(snapshot).persons

    const named = policy !== 'hidden'
    assert.equal(me.displayName, named ? SECRETS.displayName : '')
    for (const name of NAMES) assert.equal(text.includes(name), named, name)

    const isFull = policy === 'full'
    for (const secret of [title, occupation, otherName, formal, original, SECRETS.place, 'MX']) {
      assert.equal(text.includes(secret), isFull, secret)
    }
    assert.equal(numbersOf(snapshot).length > 0, isFull)
    assert.equal(snapshot.persons.sourceCount[0], isFull ? 7 : null)
    if (isFull) return
    assert.deepEqual(snapshot.persons.events, [0, 0])
    assert.deepEqual(snapshot.couples.married, [0])
    assert.equal(decodeSnapshot(snapshot).parentLinks[0].lineage, 'unknown')
    // The people around them give nothing away either: the strings are all there is.
    const expected = named ? [givenName, 'dad', surname, '', 'Lady ', ' of Quietmoor'] : ['', 'dad']
    assert.deepEqual(snapshot.strings, expected)
  })
}

type Damage = (snapshot: any) => void
const DAMAGES: Record<string, Damage> = {
  'no persons': (s) => delete s.persons,
  'persons as a list': (s) => (s.persons = []),
  'no strings': (s) => delete s.strings,
  'a string that is a number': (s) => (s.strings[0] = 1),
  'a name that is missing': (s) => s.strings.pop(),
  'a text nobody names': (s) => s.strings.push('more'),
  'no tree name': (s) => delete s.treeName,
  'a root that is no text': (s) => (s.rootPersonId = 1),
  'an id that is no text': (s) => (s.persons.id[0] = null),
  'a column too short': (s) => s.persons.surname.pop(),
  'a column too long': (s) => s.persons.living.push(0),
  'a column with a length of its own': (s) => (s.persons.gender = { length: 10 }),
  'a reference ahead': (s) => (s.persons.givenName[0] = 9),
  'a reference out of range': (s) => (s.persons.givenName[1] = 1e9),
  'a negative reference': (s) => (s.persons.givenName[1] = -1),
  'a reference that is no number': (s) => (s.persons.givenName[1] = '__proto__'),
  'a fraction': (s) => (s.persons.surname[3] = 0.5),
  'an unknown gender': (s) => (s.persons.gender[0] = 3),
  'living as a boolean': (s) => (s.persons.living[0] = true),
  'a negative source count': (s) => (s.persons.sourceCount[0] = -1),
  'a display name beyond the last person': (s) => (s.persons.displayName.gap[0] = 999),
  'a display name before the first person': (s) => (s.persons.displayName.gap[0] = -1),
  'a display name without its end': (s) => s.persons.displayName.after.pop(),
  'a title beyond the last person': (s) => (s.persons.titles.gap[0] = 999),
  'a title before the first person': (s) => (s.persons.titles.gap[0] = -1),
  'a title without text': (s) => s.persons.titles.text.pop(),
  'an event more than there are': (s) => (s.persons.events[0] = 3),
  'an event less than there are': (s) => (s.persons.events[1] = 0),
  'an unknown event bit': (s) => (s.persons.events[0] = 4),
  'events of another length': (s) => s.events.month.pop(),
  'a year zero': (s) => (s.events.year[0] = 0),
  'a year that is no number': (s) => (s.events.year[0] = '1800'),
  'a source count beyond any export': (s) => (s.persons.sourceCount[0] = 1e12),
  'no time': (s) => delete s.generatedAt,
  'a time that is a number': (s) => (s.generatedAt = 1),
  'a time in words': (s) => (s.generatedAt = 'now'),
  'a date without its time': (s) => (s.generatedAt = '2001-01-01'),
  'a time of another zone': (s) => (s.generatedAt = '2001-01-01T00:00:00+02:00'),
  'a time of a thirteenth month': (s) => (s.generatedAt = '2001-13-01T00:00:00Z'),
  'a thirteenth month': (s) => (s.events.month[0] = 13),
  'a day without its month': (s) => (s.events.day[0] = 1),
  'an unknown formal code': (s) => (s.events.formal[0] = 4),
  'a formal date without a year': (s) => (s.events.year[0] = null),
  'an unknown style': (s) => (s.events.original[0] = 2 + 31),
  'a date text too few': (s) => s.events.text.pop(),
  'a date text too many': (s) => s.events.text.push(1),
  'a place beyond the last': (s) => (s.events.place[0] = -99),
  'a place before the first': (s) => (s.events.place[0] = 99),
  'a link from nobody': (s) => (s.links.child[0] = -1),
  'a link to nobody': (s) => (s.links.parent[0] = 1e6),
  'a link of an unknown kind': (s) => (s.links.kind[0] = 24),
  'links of another length': (s) => s.links.parent.pop(),
  'a couple of nobody': (s) => (s.couples.person1[0] = 1e6),
  'a marriage without event': (s) => (s.couples.married[1] = 1),
  'no outsiders': (s) => (s.outsiders = []),
  'an unknown precision': (s) => (s.places.precision[0] = 5),
  'a latitude that is a text': (s) => (s.places.lat[0] = '1'),
  'a standard text out of range': (s) => (s.places.standardName[0] = -3),
  'a country out of range': (s) => (s.places.countryCode[0] = 1e6),
  'a prototype key': (s) =>
    Object.defineProperty(s.persons, '__proto__', { value: {}, enumerable: true }),
  'a constructor key': (s) => (s.constructor = 1),
}
for (const [name, damage] of Object.entries(DAMAGES)) {
  test(`test_a_malformed_v2_snapshot_is_rejected (${name})`, () => {
    const snapshot = JSON.parse(wire(edgeCases))
    decodeSnapshot(snapshot)
    damage(snapshot)
    // The same keys as over the wire, `__proto__` included.
    assert.throws(
      () => decodeSnapshot(JSON.parse(JSON.stringify(snapshot))),
      (error) => error instanceof UnsupportedSnapshotVersionError && error.version === 2
    )
  })
}

test('test_a_malformed_v2_snapshot_is_rejected (years that add up beyond the calendar)', () => {
  // Without a date to write, nothing but the sum itself is wrong.
  const bare = smallTree({ a: { born: 9000 }, b: { born: 9000 }, c: { born: -9999 } })
  const withYears = (...year: number[]) => {
    const snapshot = JSON.parse(wire(bare))
    Object.assign(snapshot.events, { year, formal: [0, 0, 0], original: [0, 0, 0], text: [] })
    return () => decodeSnapshot({ ...snapshot, strings: snapshot.strings.slice(0, 4) })
  }
  assert.deepEqual(
    withYears(9999, -1, -19_997)().persons.map(({ birth }) => birth!.year),
    [9999, 9998, -9999]
  )
  for (const years of [
    [10_000, 0, 0],
    [9999, 1, 0],
    [-9999, -1, 0],
    [1, -1, 0],
    [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  ]) {
    assert.throws(withYears(...years), UnsupportedSnapshotVersionError, String(years))
  }
})

/** No `undefined` anywhere, and no whole number that is not exact. */
function assertWhole(value: unknown, path: string) {
  assert.notEqual(value, undefined, path)
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), path)
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      assertWhole(item, path)
      // Degrees are any number; everything else counts something.
      const isDegrees = key === 'lat' || key === 'lng'
      if (typeof item === 'number' && !isDegrees) assert.ok(Number.isSafeInteger(item), path)
    }
  }
}

/** Every path to a column. */
function columnsOf(value: unknown, path: string[] = []): string[][] {
  if (Array.isArray(value)) return [path]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, item]) => columnsOf(item, [...path, key]))
}
const itemAtPath = (value: any, path: readonly (string | number)[]) =>
  path.reduce((table, key) => table[key], value)

test('test_a_malformed_v2_snapshot_is_rejected (a hole in any column)', () => {
  const good = JSON.parse(wire(edgeCases))
  const columns = columnsOf(good)
  assert.ok(columns.length > 30)
  // JSON has no holes, but a value from a worker or a database may.
  const reject = (snapshot: CompactSnapshot, name: string) =>
    assert.throws(
      () => decodeSnapshot(snapshot),
      (error) => error instanceof UnsupportedSnapshotVersionError && error.version === 2,
      name
    )
  for (const path of columns) {
    const { length } = itemAtPath(good, path)
    assert.ok(length > 0, path.join('.'))
    for (const at of new Set([0, length >> 1, length - 1])) {
      const holed = structuredClone(good)
      delete itemAtPath(holed, path)[at]
      reject(holed, `${path.join('.')}[${at}]`)

      // An item that the list only inherits is a hole as well.
      const heir = structuredClone(good)
      const column = itemAtPath(heir, path)
      Object.setPrototypeOf(
        column,
        Object.assign(Object.create(Array.prototype), { [at]: column[at] })
      )
      delete column[at]
      reject(heir, `${path.join('.')}[${at}], inherited`)
    }
  }
})

test('test_a_malformed_v2_snapshot_is_rejected (any value anywhere)', () => {
  const good = wire(edgeCases)
  const values = [null, -1, 0.5, 1e9, Number.MAX_SAFE_INTEGER, 1e300, 'x', {}, [], true, undefined]
  /** Every path to a table, a column or the first and last value of a column. */
  const paths = (value: unknown, path: (string | number)[] = []): (string | number)[][] => {
    if (Array.isArray(value)) return [path, [...path, 0], [...path, value.length - 1]]
    if (typeof value !== 'object' || value === null) return [path]
    return [path, ...Object.entries(value).flatMap(([key, item]) => paths(item, [...path, key]))]
  }
  for (const path of paths(JSON.parse(good)).filter(({ length }) => length > 0)) {
    for (const value of values) {
      const snapshot = JSON.parse(good)
      const owner = path.slice(0, -1).reduce((table, key) => table[key], snapshot)
      owner[path.at(-1)!] = value
      try {
        // Some values are right in some places. Then the tree has no hole in it.
        assertWhole(decodeSnapshot(snapshot), path.join('.'))
      } catch (error) {
        assert.ok(error instanceof UnsupportedSnapshotVersionError, `${path.join('.')}: ${error}`)
      }
    }
  }
})

const FIRST_DAMAGES: Record<string, Damage> = {
  'the tables of version 2': (s) =>
    Object.assign(s, encodeCompactSnapshot(edgeCases, NOW), { v: 1 }),
  'nothing but the version': (s) => {
    for (const key of Object.keys(s)) if (key !== 'v') delete s[key]
  },
  'no strings': (s) => delete s.strings,
  'no persons': (s) => (s.persons = null),
  'ids that are no list': (s) => (s.persons.id = 7),
  'no births': (s) => delete s.persons.birth,
  'no links': (s) => delete s.links,
  'no marriages': (s) => (s.couples.marriage = null),
  'no places': (s) => delete s.places,
}
for (const [name, damage] of Object.entries(FIRST_DAMAGES)) {
  test(`test_a_malformed_v1_snapshot_fails_with_the_documented_error (${name})`, () => {
    const snapshot = JSON.parse(JSON.stringify(encodeSnapshot(edgeCases, NOW)))
    decodeSnapshot(snapshot)
    damage(snapshot)
    assert.throws(
      () => decodeSnapshot(snapshot),
      (error) => error instanceof UnsupportedSnapshotVersionError && error.version === 1
    )
  })
}
