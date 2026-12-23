import type { FeedFact, GrandparentBranch } from '@monkiroots/shared'
import en from '../../../../public/i18n/en.json'
import es from '../../../../public/i18n/es.json'
import { catalogText } from '../../../testing/catalog-text'
import { FACTS, KINDS } from '../../../testing/facts-of-each-kind'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { factCards } from '../facts/fact_card'
import { LANGUAGES, type Language } from '../language'
import type { CardCast, CardPerson } from './card_cast'
import { factPeople } from './fact_people'
import { factShareCard } from './fact_share_card'
import { linePeople, lineShareCard } from './line_share_card'
import { numbersShareCard } from './numbers_share_card'
import { originsShareCard } from './origins_share_card'
import { cardAlt, cardText, sayCard, type ShareCard } from './share_card'

/** Words that speak to the reader, or for a "we" the reader would be part of. */
const NOT_THE_SENDER: Record<Language, string[]> = {
  es: [
    ...['tu', 'tú', 'tus', 'tuyo', 'tuya', 'tuyos', 'tuyas', 'ti', 'te', 'contigo'],
    ...['usted', 'ustedes', 'vos', 'eres', 'naciste', 'conoces', 'llegas', 'sabes', 'tienes'],
    ...['desciendes', 'vienes', 'llevas', 'compartes', 'apareces', 'puedes', 'viviste', 'estás'],
    ...['nosotros', 'nuestro', 'nuestra', 'nuestros', 'nuestras', 'sabemos', 'conocemos'],
    ...['encontramos', 'tenemos', 'llegamos'],
  ],
  en: [
    ...['you', 'your', 'yours', 'yourself', 'we', 'our', 'ours', 'us'],
    ...['you’re', "you're", 'you’ve', "you've"],
  ],
}

function strangeWords(text: string, language: Language): string[] {
  const words = text.toLowerCase().match(/[\p{L}’']+/gu) ?? []
  return words.filter((word) => NOT_THE_SENDER[language].includes(word))
}

/** Every text at any depth, with its key. */
function textsIn(catalog: unknown, key = ''): [string, string][] {
  return typeof catalog === 'string'
    ? [[key, catalog]]
    : Object.entries(catalog as object).flatMap(([part, inside]) =>
        textsIn(inside, key === '' ? part : `${key}.${part}`)
      )
}

const BRANCHES: GrandparentBranch[] = [
  'fathersFather',
  'fathersMother',
  'mothersFather',
  'mothersMother',
]
const RELATIVE: CardPerson = { as: 'relative', kinship: { es: 'abuela', en: 'grandmother' } }

/** Kinds that word one, many, unsourced or unknown apart. */
const VARIANTS: FeedFact[] = [
  ...KINDS.map((kind) => FACTS[kind]),
  ...KINDS.flatMap((kind) => [
    { ...FACTS[kind], count: 1 } as FeedFact,
    { ...FACTS[kind], documented: false } as FeedFact,
  ]),
  ...BRANCHES.map((branch) => ({ ...FACTS.deepest_line_by_grandparent, branch })),
  { ...FACTS.ancestors_reached_by_several_paths, pathCount: 2n ** 80n },
]

/** Every card the app can make of its samples, with everybody named and with the living about. */
function everyCard(language: Language): ShareCard[] {
  const casts = (fact: FeedFact): CardCast[] =>
    ['named', 'relative'].map((as) => ({
      treeName: 'Familia Glimworth',
      viewerIsLiving: false,
      people: new Map(
        factPeople(fact).map(({ id, name }): [string, CardPerson] => [
          id,
          as === 'named' ? { as, name } : RELATIVE,
        ])
      ),
    }))
  const engine = new TreeQueryEngine(fictionalSnapshot(fictionalFamily()))
  const viewerId = 'root'
  const cast = (personIds: string[]) => engine.answer({ kind: 'cardCast', viewerId, personIds })
  const lines = (['total', 'documented'] as const).flatMap((ranking) => {
    const { byGrandparent } = engine.answer({ kind: 'longestLines', viewerId, ranking, limit: 1 })
    return BRANCHES.flatMap((branch) =>
      byGrandparent[branch].flatMap((line) => {
        const undated = { ...line, persons: line.persons.map((one) => ({ ...one, year: null })) }
        return [line, undated].flatMap((one) =>
          [linePeople(one), []].map((ids) =>
            lineShareCard(one, { branch, ranking }, cast(ids), language)
          )
        )
      })
    )
  })
  const counted = (key: string) =>
    catalogText({ key, params: { count: '9', countries: '3', century: 'XVII' } }, language)
  return [
    ...VARIANTS.flatMap((fact) => casts(fact).map((one) => factShareCard(fact, one, language))),
    ...lines,
    numbersShareCard(engine.answer({ kind: 'summary', viewerId }), cast([]), language),
    ...['card.map.born.other', 'card.map.bornThen.other'].map((key) =>
      originsShareCard({ countries: '3', sentence: counted(key) }, cast([]))
    ),
  ].filter((card) => card !== null)
}

describe('the voice of a card', () => {
  it.each(LANGUAGES)('test_a_card_speaks_in_the_first_person: %s', (language) => {
    const cards = everyCard(language)
    expect(cards.length).toBeGreaterThan(80)
    for (const card of cards) {
      const said = sayCard(card, (text) => catalogText(text, language))
      for (const text of [...Object.values(said).flat(), cardAlt(said), cardText(said)]) {
        expect(strangeWords(text ?? '', language), text ?? '').toEqual([])
      }
    }
    // Also the wordings no sample reaches.
    const texts = textsIn({ es, en }[language].card)
    expect(texts.length).toBeGreaterThan(50)
    for (const [key, text] of texts) expect(strangeWords(text, language), key).toEqual([])
  })

  it.each(LANGUAGES)('test_the_page_still_speaks_to_the_viewer: %s', (language) => {
    // The control: the same check finds the voice of the page.
    const [page] = factCards([FACTS.century_with_most_ancestors], 'glim', language)

    expect(strangeWords(catalogText(page.sentence, language), language)).not.toEqual([])
  })

  it('test_a_card_says_what_its_sender_would', () => {
    const people = new Map([[FACTS.farthest_birthplace.person.id, { as: 'named', name: 'Yortu' }]])
    const cast = { treeName: null, viewerIsLiving: true, people } as CardCast
    const said = (language: Language) => {
      const card = factShareCard(FACTS.farthest_birthplace, cast, language)!
      return catalogText(card.lines[0][0], language)
    }

    expect(said('es')).toMatch(/^Entre el lugar donde nací y el de Yortu/)
    expect(said('en')).toMatch(/^Between my birthplace and that of Yortu/)
  })

  it('test_every_sentence_of_a_card_says_the_same_as_the_page', () => {
    // Same blanks in both voices, so no number or name is lost on the way.
    const blanks = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort()
    for (const catalog of [es, en]) {
      const page = new Map(textsIn(catalog))
      for (const [key, text] of textsIn(catalog.card)) {
        const twin = page.get(key)
        if (/^(fact|facts|map)\./.test(key)) expect(twin, key).toBeDefined()
        if (twin !== undefined) expect(blanks(text), key).toEqual(blanks(twin))
      }
    }
  })
})
