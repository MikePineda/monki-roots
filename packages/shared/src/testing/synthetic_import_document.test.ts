import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveYear } from '../index.ts'
import { smallTree } from './small_tree.ts'
import { syntheticImportDocument } from './synthetic_import_document.ts'
import { syntheticTree } from './synthetic_tree.ts'

const place = { id: 'p1', name: 'Port Glimmer', lat: 19.4, lng: -99.1, countryCode: 'XA' }
const tree = smallTree(
  {
    me: {
      father: 'dad',
      mother: 'mum',
      gender: 'female',
      givenName: 'Zelpha',
      surname: 'Glimworth',
      born: { year: 1712, formal: '+1712-03-04', original: '4 Mar 1712', placeId: 'p1' },
      died: 1780,
    },
    other: {},
  },
  {
    links: [
      { childId: 'me', parentId: 'other', role: 'father', lineage: 'step', preferred: false },
    ],
    couples: [
      {
        person1Id: 'dad',
        person2Id: 'mum',
        marriage: { year: 1705, formal: '+1705', original: null, placeId: null },
      },
    ],
    places: [place, { ...place, id: 'p2', lat: null, lng: null }],
  }
)
const document = syntheticImportDocument(tree)

test('test_a_person_is_exported_with_names_facts_and_display', () => {
  assert.deepEqual(document.persons[0], {
    id: 'me',
    living: false,
    gender: { type: 'http://gedcomx.org/Female' },
    names: [
      {
        nameForms: [
          {
            fullText: 'Zelpha Glimworth',
            parts: [
              { type: 'http://gedcomx.org/Given', value: 'Zelpha' },
              { type: 'http://gedcomx.org/Surname', value: 'Glimworth' },
            ],
          },
        ],
      },
    ],
    facts: [
      {
        type: 'http://gedcomx.org/Birth',
        date: { original: '4 Mar 1712', formal: '+1712-03-04' },
        place: { original: 'Port Glimmer', description: '#p1' },
      },
      { type: 'http://gedcomx.org/Death', date: { original: '1780' } },
    ],
    display: { name: 'Zelpha Glimworth', lifespan: '1712-1780' },
  })
})

test('test_titles_occupations_and_other_names_are_exported', () => {
  const noble = smallTree({
    me: { titles: ['Duke of Fizz'], occupations: ['Cloud tamer'], otherNames: ['Zorvan the Vast'] },
  })
  const [person] = syntheticImportDocument(noble).persons
  assert.deepEqual(person.facts, [
    { type: 'http://example.com/v1/TitleOfNobility', value: 'Duke of Fizz' },
    { type: 'http://gedcomx.org/Occupation', value: 'Cloud tamer' },
  ])
  assert.deepEqual(person.names?.[1], {
    type: 'http://gedcomx.org/AlsoKnownAs',
    nameForms: [{ fullText: 'Zorvan the Vast' }],
  })
})

test('test_preferred_parents_and_every_parent_set_are_exported', () => {
  const preferred = {
    child: { resourceId: 'me' },
    parent1: { resourceId: 'dad' },
    parent2: { resourceId: 'mum' },
  }
  assert.deepEqual(document.preferredParents, [preferred])
  assert.deepEqual(document.childAndParentsRelationships, [
    { id: 'R1', ...preferred },
    { id: 'R2', child: { resourceId: 'me' }, parent1: { resourceId: 'other' } },
  ])
})

test('test_couples_and_places_are_exported', () => {
  assert.deepEqual(document.relationships, [
    {
      id: 'C1',
      type: 'http://gedcomx.org/Couple',
      person1: { resourceId: 'dad' },
      person2: { resourceId: 'mum' },
      facts: [{ type: 'http://gedcomx.org/Marriage', date: { formal: '+1705' } }],
    },
  ])
  assert.deepEqual(document.places, [
    { id: 'p1', latitude: 19.4, longitude: -99.1, names: [{ value: 'Port Glimmer' }] },
    { id: 'p2', names: [{ value: 'Port Glimmer' }] },
  ])
})

test('test_the_meta_block_counts_the_tree', () => {
  assert.deepEqual(document.meta, {
    ancestorCount: 2,
    personCount: 4,
    deepestGeneration: 1,
    detailsPass: true,
    skipped: [],
    queuedLeft: 0,
  })
})

test('test_an_export_without_the_details_pass_has_only_persons_and_preferred_parents', () => {
  const bare = syntheticImportDocument(tree, { detailsPass: false })
  assert.equal(bare.meta.detailsPass, false)
  assert.deepEqual(bare.preferredParents, document.preferredParents)
  assert.deepEqual(Object.keys(bare).sort(), [
    'complete',
    'exportedAt',
    'format',
    'meta',
    'persons',
    'preferredParents',
    'rootPersonId',
    'version',
  ])
  assert.deepEqual(Object.keys(bare.persons[0]).sort(), [
    'display',
    'gender',
    'id',
    'living',
    'names',
  ])
  assert.deepEqual(bare.persons[0].names, [{ nameForms: [{ fullText: 'Zelpha Glimworth' }] }])
})

test('test_sources_are_exported_only_when_asked_for', () => {
  const sourced = smallTree({ some: { sources: 2 }, none: { sources: 0 }, uncounted: {} })
  const sourcesOf = (options?: { sources: boolean }) =>
    syntheticImportDocument(sourced, options).persons.map(({ sources }) => sources)
  assert.deepEqual(sourcesOf(), [undefined, undefined, undefined])
  assert.deepEqual(sourcesOf({ sources: true }), [
    [{ id: 'some-source-1' }, { id: 'some-source-2' }],
    [],
    undefined,
  ])
  assert.ok(!('sources' in syntheticImportDocument(sourced).persons[0]))
})

test('test_the_document_is_plain_json', () => {
  const large = syntheticImportDocument(syntheticTree({ cycles: 1, spineLength: 90 }))
  assert.deepEqual(JSON.parse(JSON.stringify(large)), large)
})

test('test_every_exported_date_reads_back_as_the_year_of_the_event', () => {
  const { persons } = syntheticTree({ personCount: 1000, spineLength: 120 })
  for (const { birth } of persons) {
    if (birth === null) continue
    assert.equal(resolveYear(birth.formal, null), birth.year)
    assert.equal(resolveYear(null, birth.original), birth.year)
  }
})

test('test_a_standardised_place_is_written_next_to_the_typed_one', () => {
  const standardName = 'Port Glimmer, Quarzel, Brazil'
  const { persons, places } = syntheticImportDocument(
    smallTree(
      { me: { born: { year: 1712, formal: '+1712', original: null, placeId: 'p1' } } },
      { places: [{ ...place, standardName }] }
    )
  )

  assert.deepEqual(persons[0].facts?.[0].place, {
    ...{ original: 'Port Glimmer', normalized: [{ value: standardName }], description: '#p1' },
  })
  assert.deepEqual(places, [{ id: 'p1', latitude: 19.4, longitude: -99.1, names: [] }])
})
