import { test } from '@japa/runner'
import { smallTree, syntheticImportDocument, syntheticTree } from '@monkiroots/shared/testing'
import { buildImport } from '#domain/tree_import/build_import'
import { parseTreeSource } from '#domain/tree_import/parse_tree_source'

const GEDCOMX = 'http://gedcomx.org/'
const OTHER = 'http://example.com/v1/'

const parsePerson = (person: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  parseTreeSource({
    format: 'gedcomx-fs-export',
    version: 1,
    rootPersonId: 'a',
    persons: [{ id: 'a', living: false, ...person }],
    preferredParents: [],
    ...extra,
  })
const personFrom = (person: Record<string, unknown>) => parsePerson(person).tree.persons[0]
const title = (value: unknown) => ({ type: `${OTHER}TitleOfNobility`, value })
const named = (fullText: string, extra: Record<string, unknown> = {}) => ({
  nameForms: [{ fullText }],
  ...extra,
})

test.group('Person details', () => {
  test('test_titles_and_occupations_are_imported_from_their_fact_kinds', ({ assert }) => {
    const { titles, occupations } = personFrom({
      facts: [
        title('Duke of Fizz'),
        { type: `${GEDCOMX}TitleOfNobility`, value: 'Count of Tarn' },
        { type: `${GEDCOMX}Occupation`, value: 'Cloud tamer' },
        { type: `${GEDCOMX}Occupation` },
        title(7),
        { type: `${GEDCOMX}Residence`, value: 'Vexmouth' },
        { type: 'data:,Occupation', value: 'Not one' },
        { type: `${GEDCOMX}Birth`, value: 'Nor this' },
        null,
      ],
    })

    assert.deepEqual(titles, ['Duke of Fizz', 'Count of Tarn'])
    assert.deepEqual(occupations, ['Cloud tamer'])
  })

  test('test_other_names_exclude_the_preferred_one', ({ assert }) => {
    const parts = [
      { type: `${GEDCOMX}Given`, value: 'Zelpha' },
      { type: `${GEDCOMX}Surname`, value: 'Skrindle' },
    ]
    const { displayName, otherNames } = personFrom({
      names: [
        named('Fizzy', { type: `${GEDCOMX}Nickname` }),
        named('Zélpha Glimworth', { type: `${GEDCOMX}BirthName`, preferred: true }),
        named('ZELPHA  GLIMWORTH', { type: `${GEDCOMX}AlsoKnownAs` }),
        { type: `${GEDCOMX}MarriedName`, nameForms: [{ parts }] },
        { nameForms: [] },
        'x',
      ],
    })

    assert.equal(displayName, 'Zélpha Glimworth')
    assert.deepEqual(otherNames, ['Fizzy', 'Zelpha Skrindle'])
    // Without a preferred one, the first is the name of the person.
    assert.deepEqual(personFrom({ names: [named('Zorvan'), named('Quimbo')] }).otherNames, [
      'Quimbo',
    ])
  })

  test('test_long_values_are_cut_and_duplicates_folded', ({ assert }) => {
    const { titles } = personFrom({
      facts: [
        title('  Duke \n of   Fizz '),
        title('DÚKE OF FIZZ'),
        title(' '),
        title('😀'.repeat(200)),
        title('x'.repeat(119) + ' yz'),
      ],
    })
    assert.deepEqual(titles, ['Duke of Fizz', '😀'.repeat(120), 'x'.repeat(119)])

    const many = personFrom({ facts: [...'abcdefg'].map(title) })
    assert.deepEqual(many.titles, ['a', 'b', 'c', 'd', 'e'])
  })

  test('test_a_whole_export_keeps_every_detail', ({ assert }) => {
    const tree = syntheticTree({ titledRate: 0.4, occupationRate: 0.15, otherNameRate: 0.3 })
    const detailsOf = ({ persons }: typeof tree) =>
      persons.map(({ titles, occupations, otherNames }) => [titles, occupations, otherNames])

    assert.deepEqual(
      detailsOf(parseTreeSource(syntheticImportDocument(tree)).tree),
      detailsOf(tree)
    )
  })

  test('test_the_report_counts_kinds_and_never_prints_a_value', ({ assert }) => {
    const fact = (type: string) => ({ type, value: 'Secretia' })
    const { tree, droppedFacts } = parsePerson({
      facts: [
        ...['LifeSketch', 'LifeSketch', 'Caste', 'Secretia'].map((kind) => fact(OTHER + kind)),
        ...['Birth', 'Death', 'Burial', 'Occupation'].map((kind) => fact(GEDCOMX + kind)),
        fact('data:,Secretia'),
        fact('Secretia'),
        title('Secretia'),
      ],
    })

    const { details, warnings } = buildImport(tree, {
      treeName: '',
      rootPersonId: 'a',
      droppedFacts,
    })

    assert.deepEqual(details, {
      withTitle: 1,
      withOccupation: 1,
      withOtherNames: 0,
      droppedFacts: { LifeSketch: 2, Caste: 1, Burial: 1, custom: 1, other: 2 },
    })
    // Warnings are stored with the import; these counts are not.
    assert.deepEqual(warnings, [])
    assert.notInclude(JSON.stringify(details), 'Secretia')
  })

  test('test_an_incomplete_document_is_reported', ({ assert }) => {
    const isComplete = (complete?: unknown) => parsePerson({}, { complete }).isComplete

    assert.isFalse(isComplete(false))
    assert.isTrue(isComplete(true))
    // It does not say.
    assert.isTrue(isComplete())
    assert.isTrue(parseTreeSource(syntheticImportDocument(smallTree({ a: {} }))).isComplete)
  })
})
