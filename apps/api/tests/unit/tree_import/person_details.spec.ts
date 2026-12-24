import { test } from '@japa/runner'
import {
  CpuBudget,
  cpuMsInTurns,
  smallTree,
  syntheticImportDocument,
  syntheticTree,
} from '@monkiroots/shared/testing'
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
const occupation = (value: unknown) => ({ type: `${GEDCOMX}Occupation`, value })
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

  test('test_a_cut_keeps_whole_characters_and_drops_invisible_ones', ({ assert }) => {
    const table: [why: string, text: string, stored: string][] = [
      ['composes accents', 'Jose\u0301', 'Jos\u00E9'],
      ['a control character is no space', 'Du\u0000ke\u0007', 'Duke'],
      ['a tab or a line end is one', 'Duke\tof\r\nFizz', 'Duke of Fizz'],
      ['bidi overrides', '\u202Eekud\u202C \u202Aof\u202C', 'ekud of'],
      ['bidi isolates', '\u2066Duke\u2069 \u2067of\u2069 \u2068Fizz\u2069', 'Duke of Fizz'],
      ['a control between a letter and its mark', 'e\u0000\u0301', '\u00E9'],
      ['a lone surrogate', 'Duke \uD83D of', 'Duke \uFFFD of'],
      ['a mark that fits', 'a'.repeat(118) + 'x\u0323', 'a'.repeat(118) + 'x\u0323'],
      ['a mark that does not fit', 'a'.repeat(119) + 'x\u0323\u0324', 'a'.repeat(119)],
      ['counts composed letters', 'e\u0301'.repeat(130), '\u00E9'.repeat(120)],
      ['a joined emoji that does not fit', 'a'.repeat(118) + '👩‍🚀', 'a'.repeat(118)],
      ['a surrogate pair at the bound', 'a' + ' '.repeat(1998) + '😀b', 'a'],
      ['only invisible ones', '\u0000\u202E \u2069', ''],
    ]
    for (const [why, text, stored] of table) {
      assert.deepEqual(
        personFrom({ facts: [title(text)] }).titles,
        stored === '' ? [] : [stored],
        why
      )
    }
  })

  test('test_a_person_keeps_three_other_names_and_five_titles_and_occupations', ({ assert }) => {
    const { titles, occupations, otherNames } = personFrom({
      names: [...'xabcdefg'].map((letter) => named(letter)),
      facts: [...'abcdefg'].flatMap((letter) => [title(letter), occupation(letter)]),
    })
    assert.deepEqual([titles?.length, occupations?.length], [5, 5])
    assert.deepEqual(otherNames, ['a', 'b', 'c'])
  })

  test('test_a_huge_fact_type_does_not_slow_the_import', ({ assert }) => {
    const huge = 'x'.repeat(1_000_000)
    let dropped: ReturnType<typeof parsePerson>['droppedFacts'] = {}
    const { parse } = cpuMsInTurns(5, () => {
      const facts = [
        { type: huge },
        { type: `${huge}/` },
        { type: `${OTHER}${huge}` },
        { type: '/x'.repeat(500_000) },
        { type: `${huge}#Caste` },
      ]
      return { parse: () => (dropped = parsePerson({ facts }).droppedFacts) }
    })

    assert.deepEqual(dropped, { other: 4, Caste: 1 })
    assert.isAtMost(parse[0], 500, `rounds of ${parse.map(Math.round).join(', ')} ms`)
  })

  test('test_a_huge_value_is_cut_before_it_is_read', ({ assert }) => {
    // Parsed, as in an import: a string made by `repeat` is not in memory yet.
    const values = ['x', '\u00e9', '\ud83d\ude00', 'e\u0301', ' '].map(
      (text) => JSON.parse(`"${text.repeat(5_000_000 / text.length)}"`) as string
    )
    const budget = new CpuBudget(300)
    let peak = 0
    const before = process.memoryUsage().heapUsed
    for (const value of values) {
      budget.measure('huge value', () =>
        personFrom({ facts: [title(value)], names: [named(value)] })
      )
      peak = Math.max(peak, process.memoryUsage().heapUsed - before)
    }

    assert.isBelow(peak, 20_000_000)
    budget.assertKept()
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
