import { test } from '@japa/runner'
import type { TreeData, TreeImportDocument } from '@monkiroots/shared'
import { smallTree, syntheticImportDocument, syntheticTree } from '@monkiroots/shared/testing'
import { ExportDocumentParser } from '#domain/tree_import/export_document_parser'
import { parseTreeSource } from '#domain/tree_import/parse_tree_source'

const GEDCOMX = 'http://gedcomx.org/'
const parser = new ExportDocumentParser()
const parse = (document: unknown) => parser.parse(document)

/** A document by hand; the first person is the root. */
function documentOf(parts: Record<string, unknown>): Record<string, unknown> {
  return {
    format: 'gedcomx-fs-export',
    version: 1,
    exportedAt: '2001-01-01T00:00:00.000Z',
    rootPersonId: 'a',
    persons: [{ id: 'a', living: false }],
    preferredParents: [],
    ...parts,
  }
}
const ref = (resourceId: string) => ({ resourceId })

/** What the export document cannot carry: source counts, countries and lineages. */
function asExported(tree: TreeData): TreeData {
  return {
    ...tree,
    name: '',
    persons: tree.persons.map((person) => ({ ...person, sourceCount: null })),
    places: tree.places.map((place) => ({ ...place, countryCode: null })),
    parentLinks: tree.parentLinks.map((link) => ({ ...link, lineage: 'unknown' })),
  }
}

test.group('Export document parser', () => {
  test('test_a_whole_export_reads_back_as_the_tree_it_was_made_from', ({ assert }) => {
    const tree = syntheticTree({ personCount: 800, spineLength: 90, cycles: 2 })

    const parsed = parse(syntheticImportDocument(tree))

    const { parentLinks, ...rest } = asExported(tree)
    const { parentLinks: parsedLinks, ...parsedRest } = parsed.tree
    assert.deepEqual(parsedRest, rest)
    // The document groups them by child.
    assert.sameDeepMembers(parsedLinks, parentLinks)
    assert.deepEqual(parsed.skipped, {})
    assert.equal(parsed.format, 'gedcomx_json')
    assert.equal(parsed.exportedAt, '2001-01-01T00:00:00.000Z')
  })

  test('test_import_without_the_details_pass_keeps_ancestors', ({ assert }) => {
    const tree = syntheticTree({ personCount: 200 })

    const parsed = parse(syntheticImportDocument(tree, { detailsPass: false }))

    assert.deepEqual(parsed.skipped, {})
    assert.lengthOf(parsed.tree.persons, 200)
    assert.sameDeepMembers(
      parsed.tree.parentLinks,
      asExported(tree).parentLinks.filter(({ preferred }) => preferred)
    )
    assert.equal(parsed.tree.persons[0].displayName, tree.persons[0].displayName)
    assert.isNull(parsed.tree.persons[0].birth)
    assert.deepEqual(parsed.tree.couples, [])
  })

  test('test_import_rejects_a_document_of_another_version', ({ assert }) => {
    const document = { ...syntheticImportDocument(syntheticTree()), version: 2 }

    assert.throws(() => parseTreeSource(document), /version 1 of the export document only/)
  })

  test('test_a_value_of_the_wrong_shape_is_rejected')
    .with([
      null,
      [],
      'text',
      {},
      { format: 'other', version: 1 },
      documentOf({ persons: undefined }),
      documentOf({ preferredParents: {} }),
      documentOf({ rootPersonId: 7 }),
    ])
    .run(({ assert }, document) => {
      assert.throws(() => parseTreeSource(document), /^(The file is neither|The export document)/)
    })

  test('test_malformed_entries_are_skipped_and_counted', ({ assert }) => {
    const { tree, skipped } = parse(
      documentOf({
        persons: [
          { id: 'a', living: false, facts: [null, { date: {} }, { type: `${GEDCOMX}Birth` }] },
          null,
          { living: false },
          { id: 'a', living: true },
          { id: 'b', living: false, names: 'x', facts: 3, gender: 'male', display: [] },
        ],
        preferredParents: [null, { child: ref('a') }, { child: ref('a'), parent1: ref('b') }],
        relationships: [
          'x',
          { type: `${GEDCOMX}Couple`, person1: ref('a') },
          { type: `${GEDCOMX}Couple`, person1: ref('a'), person2: ref('a') },
          { type: `${GEDCOMX}ParentChild`, person1: ref('a'), person2: ref('b') },
        ],
        places: [{ names: [] }, { id: 'p', latitude: 95, longitude: 1, names: [{ value: 'X' }] }],
      })
    )

    assert.deepEqual(skipped, { person: 3, fact: 2, parents: 2, couple: 3, place: 1 })
    assert.deepEqual(
      tree.persons.map(({ id }) => id),
      ['a', 'b']
    )
    assert.lengthOf(tree.parentLinks, 1)
    assert.isEmpty(tree.couples)
    assert.deepEqual(tree.places, [{ id: 'p', name: 'X', lat: null, lng: null, countryCode: null }])
  })

  test('test_a_person_is_living_unless_the_document_says_no', ({ assert }) => {
    const { tree } = parse(
      documentOf({
        persons: [{ id: 'a' }, { id: 'b', living: 'false' }, { id: 'c', living: false }],
      })
    )

    assert.deepEqual(
      tree.persons.map(({ living }) => living),
      [true, true, false]
    )
  })

  test('test_the_preferred_name_and_the_primary_fact_win', ({ assert }) => {
    const name = (value: string, preferred: boolean) => ({
      preferred,
      nameForms: [
        {
          parts: [
            { type: `${GEDCOMX}Given`, value },
            { type: `${GEDCOMX}Surname`, value: 'Glimworth' },
          ],
        },
      ],
    })
    const birth = (original: string, primary: boolean) => ({
      type: `${GEDCOMX}Birth`,
      primary,
      date: { original },
    })
    const { tree } = parse(
      documentOf({
        persons: [
          {
            id: 'a',
            living: false,
            names: [name('Zorvan', false), name('Quimbo', true)],
            facts: [birth('1700', false), birth('1710', true)],
            sources: [{}, {}],
          },
        ],
      })
    )

    assert.equal(tree.persons[0].displayName, 'Quimbo Glimworth')
    assert.equal(tree.persons[0].birth?.year, 1710)
    assert.equal(tree.persons[0].sourceCount, 2)
  })

  test('test_a_place_that_was_only_typed_is_kept_without_coordinates', ({ assert }) => {
    const birth = (place: unknown) => [{ type: `${GEDCOMX}Birth`, place }]
    const { tree } = parse(
      documentOf({
        persons: [
          { id: 'a', living: false, facts: birth({ original: 'Tarn Hollow' }) },
          {
            id: 'b',
            living: false,
            facts: birth({ original: 'Tarn Hollow', description: '#gone' }),
          },
          { id: 'c', living: false, facts: birth({ description: '#gone' }) },
        ],
      })
    )

    assert.lengthOf(tree.places, 1)
    assert.equal(tree.places[0].name, 'Tarn Hollow')
    assert.deepEqual(
      tree.persons.map(({ birth: event }) => event?.placeId),
      [tree.places[0].id, tree.places[0].id, 'gone']
    )
  })

  test('test_every_parent_set_gives_lineages_and_alternates', ({ assert }) => {
    const fact = (type: string) => [{ type: `${GEDCOMX}${type}` }]
    const { tree } = parse(
      documentOf({
        preferredParents: [
          { child: ref('a'), parent1: ref('dad'), parent2: ref('mum') },
          { child: ref('a'), parent1: ref('other') },
        ],
        childAndParentsRelationships: [
          {
            child: ref('a'),
            parent1: ref('dad'),
            parent2: ref('mum'),
            parent1Facts: fact('BiologicalParent'),
            parent2Facts: fact('AdoptiveParent'),
          },
          { child: ref('a'), parent1: ref('step'), parent1Facts: fact('StepParent') },
        ],
      })
    )

    assert.deepEqual(
      tree.parentLinks.map(({ parentId, role, lineage, preferred }) =>
        [parentId, role, lineage, preferred].join(' ')
      ),
      [
        'dad father biological true',
        'mum mother adoptive true',
        'other father unknown false',
        'step father step false',
      ]
    )
  })

  test('test_too_many_persons_are_rejected', ({ assert }) => {
    const document: TreeImportDocument = syntheticImportDocument(smallTree({ a: {}, b: {} }))

    assert.throws(() => parser.parse(document, { maxPersons: 1 }), /2 persons and the limit is 1/)
  })
})
