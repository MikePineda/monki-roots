import { test } from '@japa/runner'
import { buildTreeGraph, redactLiving } from '@monkiroots/shared'
import type { TreeData, TreeImportDocument } from '@monkiroots/shared'
import { smallTree, syntheticImportDocument, syntheticTree } from '@monkiroots/shared/testing'
import { ExportDocumentParser } from '#domain/tree_import/export_document_parser'
import { parseTreeSource } from '#domain/tree_import/parse_tree_source'
import { importedLinks } from '#tests/support/imported_links'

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
    assert.sameDeepMembers(parsedLinks, importedLinks(parentLinks))
    assert.deepEqual(parsed.skipped, {})
    assert.equal(parsed.format, 'gedcomx_json')
    assert.equal(parsed.exportedAt, '2001-01-01T00:00:00.000Z')
  })

  test('test_the_sources_of_a_synthetic_export_are_counted', ({ assert }) => {
    const tree = syntheticTree({ personCount: 100 })

    const parsed = parse(syntheticImportDocument(tree, { sources: true }))

    assert.deepEqual(
      parsed.tree.persons.map(({ sourceCount }) => sourceCount),
      tree.persons.map(({ sourceCount }) => sourceCount)
    )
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
    assert.deepEqual(tree.places, [
      {
        id: 'p',
        name: 'X',
        standardName: null,
        lat: null,
        lng: null,
        countryCode: null,
        precision: 'unknown',
        approximate: false,
      },
    ])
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

  test('test_lineages_are_read_from_{$self}')
    .with([
      ['parent1Facts', 'parent2Facts'],
      ['fatherFacts', 'motherFacts'],
    ])
    .run(({ assert }, [father, mother]) => {
      const { tree } = parse(
        documentOf({
          preferredParents: [{ child: ref('a'), parent1: ref('dad'), parent2: ref('mum') }],
          childAndParentsRelationships: [
            {
              id: 'R1',
              child: ref('a'),
              parent1: ref('dad'),
              parent2: ref('mum'),
              [father]: [{ type: `${GEDCOMX}StepParent` }],
              [mother]: [{ type: `${GEDCOMX}AdoptiveParent` }],
            },
          ],
        })
      )

      assert.deepEqual(
        tree.parentLinks.map(({ lineage }) => lineage),
        ['step', 'adoptive']
      )
    })

  test('test_a_sibling_known_only_from_a_family_record_hangs_from_its_parents', ({ assert }) => {
    const { tree } = parse(
      documentOf({
        persons: ['a', 'sibling', 'dad', 'mum', 'other'].map((id) => ({ id, living: false })),
        preferredParents: [{ child: ref('a'), parent1: ref('dad') }],
        childAndParentsRelationships: [
          { id: 'R3', child: ref('sibling'), parent1: ref('other') },
          { id: 'R1', child: ref('sibling') },
          { id: 'R2', child: ref('sibling'), parent1: ref('dad'), parent2: ref('mum') },
          { id: 'R0', child: ref('a'), parent1: ref('other'), parent2: ref('mum') },
        ],
      })
    )

    const linksOf = (childId: string) =>
      tree.parentLinks
        .filter((link) => link.childId === childId)
        .map(({ parentId, preferred }) => `${parentId} ${preferred}`)
        .sort()
    assert.deepEqual(linksOf('sibling'), ['dad true', 'mum true', 'other false'])
    // The document chose for this child, so nothing is added to its choice.
    assert.deepEqual(linksOf('a'), ['dad true', 'mum false', 'other false'])
    assert.lengthOf(buildTreeGraph(tree).childrenOf.values, 3)
  })

  test('test_a_duplicate_id_with_any_living_record_stays_living')
    .with([
      [false, true],
      [true, false],
      [false, undefined],
      [false, false, true],
    ])
    .run(({ assert }, records) => {
      const { tree, skipped } = parse(
        documentOf({ persons: records.map((living) => ({ id: 'a', living })) })
      )

      assert.lengthOf(tree.persons, 1)
      assert.isTrue(tree.persons[0].living)
      assert.equal(skipped.person, records.length - 1)
    })

  test('test_a_nameless_place_keeps_its_coordinates_and_no_name', ({ assert }) => {
    const birth = (original?: string) => [
      { type: `${GEDCOMX}Birth`, place: { original, description: '#p1' } },
    ]
    const { tree } = parse(
      documentOf({
        persons: [
          { id: 'a', living: true, facts: birth('Vexmouth, the blue house') },
          { id: 'b', living: false, facts: birth('Vexmouth') },
          { id: 'c', living: false, facts: birth() },
        ],
        places: [{ id: 'p1', latitude: 1, longitude: 2 }],
      })
    )

    const placeOf = (row: number) =>
      tree.places.find(({ id }) => id === tree.persons[row].birth?.placeId)
    assert.equal(placeOf(0)?.name, 'Vexmouth, the blue house')
    assert.containsSubset(placeOf(1), { name: 'Vexmouth', lat: 1, lng: 2 })
    assert.deepEqual(placeOf(2), {
      id: 'p1',
      name: '',
      standardName: null,
      lat: 1,
      lng: 2,
      countryCode: null,
      precision: 'point',
      approximate: false,
    })
  })

  test('test_an_imported_place_carries_country_and_precision', ({ assert }) => {
    const birth = (place: unknown) => [{ type: `${GEDCOMX}Birth`, place }]
    const { tree } = parse(
      documentOf({
        persons: [
          { id: 'a', living: false, facts: birth({ description: '#listed' }) },
          { id: 'b', living: false, facts: birth({ original: 'of Wessex, England' }) },
          {
            id: 'c',
            living: false,
            facts: birth({ original: 'Nueva España', description: '#nameless' }),
          },
        ],
        places: [
          { id: 'listed', names: [{ value: 'Villa Serena, Jalisco, México' }] },
          { id: 'nameless', latitude: 1, longitude: 2 },
        ],
      })
    )

    const placeOf = (row: number) => {
      const { countryCode, precision, approximate } = tree.places.find(
        ({ id }) => id === tree.persons[row].birth?.placeId
      )!
      return [countryCode, precision, approximate]
    }
    assert.deepEqual(placeOf(0), ['MX', 'locality', false])
    assert.deepEqual(placeOf(1), ['GB', 'locality', true])
    assert.deepEqual(placeOf(2), ['MX', 'point', true])
  })

  const bornIn = (place: Record<string, unknown>, living = false) => ({
    living,
    facts: [{ type: `${GEDCOMX}Birth`, place }],
  })
  const normalized = (value: string) => [{ lang: 'en', value }]

  test('test_the_standardised_place_text_decides_the_country_when_present', ({ assert }) => {
    const { tree } = parse(
      documentOf({
        persons: [
          {
            id: 'a',
            ...bornIn({
              original: 'Sta. Vexmouth, N. E.',
              description: '#gone',
              normalized: normalized('Vexmouth, Glimmer, Jalisco, Mexico'),
            }),
          },
          // Both texts name a country: the standardised one wins.
          {
            id: 'b',
            ...bornIn({ original: 'Francia', normalized: normalized('Wessex, England') }),
          },
          { id: 'c', ...bornIn({ normalized: normalized('Spain') }) },
          {
            id: 'd',
            ...bornIn({ original: 'X', description: '#p', normalized: normalized('Italy') }),
          },
        ],
        places: [{ id: 'p', latitude: 1, longitude: 2 }],
      })
    )

    const found = tree.persons.map(({ birth }) => {
      const place = tree.places.find(({ id }) => id === birth?.placeId)!
      return [place.name, place.standardName, place.countryCode, place.precision]
    })
    assert.deepEqual(found, [
      ['Sta. Vexmouth, N. E.', 'Vexmouth, Glimmer, Jalisco, Mexico', 'MX', 'locality'],
      ['Francia', 'Wessex, England', 'GB', 'locality'],
      ['Spain', 'Spain', 'ES', 'country'],
      ['X', 'Italy', 'IT', 'point'],
    ])
  })

  test('test_the_typed_text_is_the_fallback', ({ assert }) => {
    const absent = [undefined, [], [{ lang: 'en' }], [{ value: ' ' }], 'x']
    const { tree } = parse(
      documentOf({
        persons: absent.map((value, index) => ({
          id: index === 0 ? 'a' : `p${index}`,
          ...bornIn({ original: 'Vexmouth, España', description: '#gone', normalized: value }),
        })),
      })
    )

    assert.lengthOf(tree.places, 1)
    assert.containsSubset(tree.places[0], {
      name: 'Vexmouth, España',
      standardName: null,
      countryCode: 'ES',
    })
  })

  test('test_the_standardised_text_of_a_living_person_stays_out_of_shared_places', ({ assert }) => {
    const { tree } = parse(
      documentOf({
        persons: [
          {
            id: 'a',
            ...bornIn({ original: 'Vexmouth', normalized: normalized('Secretia, Spain') }, true),
          },
          { id: 'b', ...bornIn({ original: 'Vexmouth' }) },
          {
            id: 'c',
            ...bornIn({ original: 'Vexmouth', normalized: normalized('Vexmouth, Italy') }),
          },
          {
            id: 'd',
            ...bornIn({ description: '#p', normalized: normalized('Secretia, Spain') }, true),
          },
          { id: 'e', ...bornIn({ description: '#p' }) },
        ],
        places: [{ id: 'p', names: [{ value: 'Tarn Hollow' }] }],
      })
    )

    const served = redactLiving(tree, 'name_only')
    assert.lengthOf(served.places, 3)
    assert.notInclude(JSON.stringify(served), 'Secretia')
  })

  const partsOf = (...parts: [string, string][]) => [
    { lang: 'es', parts: parts.map(([type, value]) => ({ type: `${GEDCOMX}${type}`, value })) },
  ]

  test('test_the_preferred_name_wins_over_the_first_one', ({ assert }) => {
    const { tree } = parse(
      documentOf({
        persons: [
          {
            id: 'a',
            living: false,
            names: [
              {
                type: `${GEDCOMX}Nickname`,
                preferred: false,
                nameForms: partsOf(['Given', 'Fizz']),
              },
              {
                type: `${GEDCOMX}MarriedName`,
                nameForms: partsOf(['Given', 'Zelpha'], ['Surname', 'Skrindle']),
              },
              {
                type: `${GEDCOMX}BirthName`,
                preferred: true,
                nameForms: partsOf(['Given', 'Zelpha'], ['Surname', 'Glimworth']),
              },
            ],
          },
        ],
      })
    )

    const { givenName, surname, displayName } = tree.persons[0]
    assert.deepEqual([givenName, surname, displayName], ['Zelpha', 'Glimworth', 'Zelpha Glimworth'])
  })

  test('test_prefix_and_suffix_never_become_the_surname', ({ assert }) => {
    const { tree } = parse(
      documentOf({
        persons: [
          {
            id: 'a',
            living: false,
            names: [
              {
                preferred: true,
                nameForms: partsOf(
                  ['Prefix', 'Sir'],
                  ['Given', 'Quimbo'],
                  ['Surname', 'Glimworth'],
                  ['Suffix', 'III']
                ),
              },
            ],
          },
          {
            id: 'b',
            living: false,
            names: [
              { preferred: true, nameForms: partsOf(['Given', 'Zorvan'], ['Suffix', 'the Vast']) },
            ],
          },
        ],
      })
    )

    assert.deepEqual(
      tree.persons.map(({ givenName, surname }) => [givenName, surname]),
      [
        ['Quimbo', 'Glimworth'],
        ['Zorvan', ''],
      ]
    )
  })

  test('test_the_source_count_is_the_length_of_the_list', ({ assert }) => {
    const source = { id: 's', description: '#s', descriptionId: 's' }
    const { tree } = parse(
      documentOf({
        persons: [
          { id: 'a', living: false, sources: [source, source, source] },
          { id: 'b', living: false, sources: [] },
          { id: 'c', living: false },
        ],
      })
    )

    assert.deepEqual(
      tree.persons.map(({ sourceCount }) => sourceCount),
      [3, 0, null]
    )
  })

  test('test_too_many_persons_are_rejected', ({ assert }) => {
    const document: TreeImportDocument = syntheticImportDocument(smallTree({ a: {}, b: {} }))

    assert.throws(() => parser.parse(document, { maxPersons: 1 }), /2 persons and the limit is 1/)
  })
})
