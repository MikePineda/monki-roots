import { feedFacts, type FactPerson, type FeedFact } from '@monkiroots/shared'
import { syntheticTree } from '@monkiroots/shared/testing'
import { catalogText } from '../../../testing/catalog-text'
import { fictionalFamily } from '../../../testing/fictional-family'
import { LANGUAGES } from '../language'
import { annotateTree } from '../tree/annotated_tree'
import { factCards, type FactCard } from './fact_card'

const somebody: FactPerson = { id: 'a', name: 'Quimbo Tarnablix' }
const other: FactPerson = { id: 'b', name: 'Yortu Vexley' }

/** One of each kind: does not compile when the core learns to tell another. */
const FACTS: { [Kind in FeedFact['kind']]: Extract<FeedFact, { kind: Kind }> } = {
  oldest_ancestor: {
    kind: 'oldest_ancestor',
    ...{ person: somebody, year: { year: 1100, isEstimate: true } },
  },
  longest_lived_ancestor: { kind: 'longest_lived_ancestor', person: somebody, age: 97 },
  most_repeated_given_name: { kind: 'most_repeated_given_name', givenName: 'Quimbo', count: 9 },
  ancestors_reached_by_several_paths: {
    kind: 'ancestors_reached_by_several_paths',
    ...{ count: 12, person: somebody, pathCount: 4n },
  },
  deepest_line_by_grandparent: {
    kind: 'deepest_line_by_grandparent',
    ...{ branch: 'mothersFather', grandparent: other, generations: 21 },
  },
  youngest_parent: {
    ...{ kind: 'youngest_parent', parent: somebody, child: other, age: 15, year: 1712 },
  },
  oldest_parent: {
    ...{ kind: 'oldest_parent', parent: somebody, child: other, age: 71, year: 1712 },
  },
  largest_family: { kind: 'largest_family', father: null, mother: other, children: 14 },
  given_name_handed_down: {
    kind: 'given_name_handed_down',
    ...{ givenName: 'Quimbo', generations: 4, first: somebody, last: other },
  },
  born_on_the_viewers_day: {
    kind: 'born_on_the_viewers_day',
    ...{ month: 2, day: 29, count: 2, person: somebody, year: 1712 },
  },
  born_and_died_in_different_countries: {
    kind: 'born_and_died_in_different_countries',
    ...{ count: 7, mostFrequent: { bornIn: 'ES', diedIn: 'MX', count: 5 } },
  },
  century_with_most_ancestors: {
    kind: 'century_with_most_ancestors',
    ...{ century: 18, count: 415, datedAncestors: 1200 },
  },
  parent_age_by_century: {
    kind: 'parent_age_by_century',
    centuries: [
      { century: 17, averageAge: 27.4, births: 40 },
      { century: 19, averageAge: 31.6, births: 1052 },
    ],
  },
  known_ancestors_by_generation: {
    kind: 'known_ancestors_by_generation',
    lastComplete: { generation: 5, known: 32, expected: 32 },
    firstSparse: { generation: 9, known: 81, expected: 512 },
  },
  titled_ancestors: {
    kind: 'titled_ancestors',
    ...{ count: 31, mostFrequent: { title: 'Conde de Vexland', count: 4 } },
  },
  most_common_occupation: { kind: 'most_common_occupation', occupation: 'Molinero', count: 6 },
  countries_of_origin: {
    kind: 'countries_of_origin',
    countries: 5,
    top: [
      { countryCode: 'MX', ancestors: 1210 },
      { countryCode: 'ES', ancestors: 90 },
    ],
  },
  farthest_birthplace: { kind: 'farthest_birthplace', person: somebody, kilometres: 8941.7 },
  most_common_surname: { kind: 'most_common_surname', surname: 'Tarnablix', count: 23 },
}
const KINDS = Object.keys(FACTS) as FeedFact['kind'][]

const card = (fact: FeedFact, language: 'es' | 'en' = 'es') =>
  factCards([fact], 'glim', language)[0]
const said = (fact: FeedFact, language: 'es' | 'en' = 'es') =>
  catalogText(card(fact, language).sentence, language)

describe('factCards', () => {
  it.each(KINDS)('test_each_fact_kind_has_wording_in_both_languages: %s', (kind) => {
    const sentences = LANGUAGES.map((language) => {
      const one = card(FACTS[kind], language)
      const { table, destination, figure } = one
      const words = (key: string) => catalogText({ key, params: {} }, language)
      expect(one.kind).toBe(kind)
      expect(words(one.title)).not.toBe('')
      expect(catalogText(destination.label, language)).not.toBe('')
      const sentence = catalogText(one.sentence, language)
      if (figure !== null) expect(catalogText(figure, language)).not.toBe('')
      for (const key of table ? [table.label, ...table.columns] : []) words(key)
      for (const row of table?.rows ?? []) expect(row).toHaveLength(table!.columns.length)
      expect(sentence).toMatch(/\.$/)
      expect(sentence).not.toMatch(/[{}]|undefined|null|NaN/)
      return sentence
    })
    expect(sentences[0]).not.toBe(sentences[1])
  })

  it('test_a_kind_nobody_has_worded_is_left_out', () => {
    const unknown = { kind: 'most_travelled_ancestor' } as unknown as FeedFact

    expect(factCards([unknown, FACTS.most_common_surname], 'glim', 'es')).toHaveLength(1)
  })

  it('test_a_fact_with_nothing_to_say_is_left_out', () => {
    const nothing: FeedFact[] = [
      { ...FACTS.largest_family, mother: null },
      { ...FACTS.parent_age_by_century, centuries: [] },
      { ...FACTS.known_ancestors_by_generation, lastComplete: null, firstSparse: null },
      { ...FACTS.countries_of_origin, top: [] },
    ]

    expect(factCards(nothing, 'glim', 'es')).toEqual([])
  })

  it('test_records_are_worded_as_what_the_tree_says', () => {
    for (const kind of [
      ...(['oldest_ancestor', 'longest_lived_ancestor'] as const),
      ...(['youngest_parent', 'oldest_parent'] as const),
    ]) {
      expect(said(FACTS[kind]), kind).toMatch(/^Según las fechas del árbol, /)
      expect(said(FACTS[kind], 'en'), kind).toMatch(/^By the dates in the tree, /)
      expect(said(FACTS[kind]), kind).toContain('alrededor de')
    }
    // Written by somebody: it is what the tree says, and no estimate.
    const exact = { ...FACTS.oldest_ancestor, year: { year: 1100, isEstimate: false } }
    expect(said(exact)).toContain('es 1100, el de Quimbo Tarnablix')
  })

  it('test_a_number_never_says_more_than_the_tree_knows', () => {
    expect(said(FACTS.farthest_birthplace)).toContain('alrededor de 8,900 kilómetros')
    expect(said(FACTS.parent_age_by_century)).toContain('alrededor de 27 años')
    expect(card(FACTS.parent_age_by_century).table?.rows).toEqual([
      ['XVII', '27', '40'],
      ['XIX', '32', '1,052'],
    ])
    expect(said(FACTS.largest_family)).toContain('sin contar a los que viven')
    expect(said(FACTS.century_with_most_ancestors)).toContain('415 de tus 1,200 antepasados')
  })

  it.each<[bigint, string]>([
    [999_999n, 'por 999,999 caminos distintos'],
    [8_388_608n, 'por más de 8 millones de caminos distintos'],
    [9_444_732_965_739_290_427_392n, 'por más de 9 mil trillones de caminos distintos'],
  ])('test_huge_path_counts_are_written_in_words: %s', (pathCount, words) => {
    const fact = { ...FACTS.ancestors_reached_by_several_paths, pathCount }

    expect(said(fact)).toContain(words)
    for (const language of LANGUAGES) {
      expect(said(fact, language)).not.toMatch(/\d{4}|(,\d{3}){2}/)
    }
  })

  it('test_the_room_of_a_far_generation_is_written_in_words', () => {
    const firstSparse = { generation: 50, known: 3, expected: 2 ** 50 }

    expect(said({ ...FACTS.known_ancestors_by_generation, firstSparse })).toContain(
      'solo conocemos a 3 de los más de mil billones que caben'
    )
  })

  it('test_countries_and_days_are_named_in_the_language', () => {
    expect(said(FACTS.countries_of_origin)).toContain('México')
    expect(said(FACTS.countries_of_origin, 'en')).toContain('Mexico')
    expect(card(FACTS.countries_of_origin, 'en').table?.rows[1]).toEqual(['Spain', '90'])
    expect(said(FACTS.born_and_died_in_different_countries)).toContain('de España a México')
    expect(said(FACTS.born_on_the_viewers_day)).toContain('nacieron un 29 de febrero')
    expect(said(FACTS.born_on_the_viewers_day, 'en')).toContain('February 29')
  })

  it('test_each_card_leads_to_the_view_that_explains_it', () => {
    const way = ({ destination: { path, query, searchText } }: FactCard) => {
      const asked = Object.entries(query ?? {}).filter(([, value]) => value !== null)
      const text = asked.map(([name, value]) => `${name}=${value}`).join('&')
      return [path.replace('/t/glim/', '') + (text && `?${text}`), searchText]
    }

    expect(Object.fromEntries(KINDS.map((kind) => [kind, way(card(FACTS[kind]))]))).toEqual({
      oldest_ancestor: ['persona/a', null],
      longest_lived_ancestor: ['persona/a', null],
      most_repeated_given_name: ['buscar', 'Quimbo'],
      ancestors_reached_by_several_paths: ['persona/a', null],
      deepest_line_by_grandparent: ['hilo?grandparent=3', null],
      youngest_parent: ['persona/a', null],
      oldest_parent: ['persona/a', null],
      largest_family: ['persona/b', null],
      given_name_handed_down: ['persona/a', null],
      born_on_the_viewers_day: ['persona/a', null],
      born_and_died_in_different_countries: ['abanico?colour=country', null],
      century_with_most_ancestors: ['abanico?colour=century', null],
      parent_age_by_century: ['abanico?colour=century', null],
      known_ancestors_by_generation: ['donde-se-corta', null],
      titled_ancestors: ['hilo', null],
      most_common_occupation: ['abanico', null],
      countries_of_origin: ['abanico?colour=country', null],
      farthest_birthplace: ['persona/a', null],
      most_common_surname: ['buscar', 'Tarnablix'],
    })
  })

  it('test_a_large_tree_tells_every_kind_in_words', () => {
    const tree = syntheticTree({
      ...{ seed: 21, personCount: 5000, depth: 12, spineLength: 30, livingGenerations: 1 },
      ...{ titledRate: 0.3, occupationRate: 0.14, otherNameRate: 0.38 },
    })
    const facts = feedFacts(annotateTree(tree).graph, tree.rootPersonId)
    const cards = factCards(facts, 'glim', 'es')

    expect(new Set(cards.map(({ kind }) => kind))).toEqual(new Set(KINDS))
    for (const { sentence } of cards) expect(catalogText(sentence, 'es')).toMatch(/\.$/)
  })

  it('test_a_small_tree_tells_what_it_can', () => {
    const facts = feedFacts(annotateTree(fictionalFamily()).graph, 'root')

    expect(factCards(facts, 'glim', 'es')).toHaveLength(facts.length)
    expect(facts.length).toBeGreaterThan(0)
    expect(facts.length).toBeLessThan(KINDS.length)
  })
})
