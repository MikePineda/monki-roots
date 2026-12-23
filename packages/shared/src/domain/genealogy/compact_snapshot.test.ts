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

const wire = (tree: TreeData): string => JSON.stringify(encodeCompactSnapshot(tree, '2001-01-01'))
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
      const first = decodeSnapshot(JSON.parse(JSON.stringify(encodeSnapshot(redacted, 'now'))))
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
    'now'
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

    const snapshot = encodeCompactSnapshot(redactLiving(tree, policy), 'now')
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

test('test_a_malformed_v2_snapshot_is_rejected (any value anywhere)', () => {
  const good = wire(edgeCases)
  const values = [null, -1, 0.5, 1e9, 'x', {}, [], true, undefined]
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
        const { persons, places } = decodeSnapshot(snapshot)
        for (const item of [...persons, ...places]) {
          assert.ok(!Object.values(item).includes(undefined), path.join('.'))
        }
      } catch (error) {
        assert.ok(error instanceof UnsupportedSnapshotVersionError, `${path.join('.')}: ${error}`)
      }
    }
  }
})
