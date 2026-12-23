import { catalogText } from '../../../testing/catalog-text'
import { cardsOf } from '../../../testing/every-card'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { MISPLACED, misplacedFamily } from '../../../testing/misplaced-family'
import { sayCard } from '../../domain/sharing/share_card'
import { birthMoment } from '../../domain/tree/birth_moment'
import { threadRows } from '../../domain/thread/thread_rows'
import type { HistoryEvent } from '../../domain/history/history_event'
import { TreeQueryEngine } from './tree_query_engine'

const viewerId = 'root'
const engine = new TreeQueryEngine(fictionalSnapshot(misplacedFamily()))
const PLAIN = { name: MISPLACED, doubtful: false }
const DOUBTFUL = { name: MISPLACED, doubtful: true }

/** `recent` and `old` share a place: every answer believes it for the first one only. */
describe('a place out of its time', () => {
  it('test_the_person_page_keeps_what_was_written_and_no_country', () => {
    const sheet = (personId: string) => engine.answer({ kind: 'person', viewerId, personId })
    const { birth, death, birthPlace } = sheet('old')

    for (const event of [birth, death]) {
      expect(event?.writtenPlace).toEqual(DOUBTFUL)
      expect(event?.place).toMatchObject({ countryCode: null, lat: null, lng: null })
    }
    expect(birthPlace).toEqual(DOUBTFUL)
    expect(birthMoment(sheet('old')).country).toBeNull()

    expect(sheet('recent').birth?.writtenPlace).toEqual(PLAIN)
    expect(birthMoment(sheet('recent')).country).toEqual({ code: 'BR', approximate: false })
    expect(sheet('recent').parents[0].birthPlace).toEqual(DOUBTFUL)
  })

  it('test_the_fan_has_no_country_for_it', () => {
    const { country, persons } = engine.answer({ kind: 'ancestorFan', viewerId, generations: 3 })

    // Father, his father and his: positions 2, 4 and 8.
    expect([1, 3, 7].map((at) => country[at])).toEqual(['IT', 'BR', null])
    expect(persons.map(({ birthCountry }) => birthCountry?.code ?? null)).toEqual([
      ...['IT', 'IT', 'BR', null],
    ])
    expect(persons.at(-1)?.birthPlace).toEqual(DOUBTFUL)
  })

  it('test_the_thread_has_no_country_and_no_history_of_that_land', () => {
    const lines = engine.answer({ kind: 'longestLines', viewerId, ranking: 'total', limit: 1 })
    const [line] = lines.overall
    expect(line.persons.map(({ birthCountry }) => birthCountry)).toEqual(['IT', 'IT', 'BR', null])

    const history: HistoryEvent[] = [
      { id: 'there', year: 800, region: 'americas', title: 'Something there' },
      { id: 'later', year: 1720, region: 'americas', title: 'Something later' },
    ]
    const told = threadRows(line, history, 'es').map(({ event }) => event?.title)
    expect(told).toContain('Something later')
    expect(told).not.toContain('Something there')
  })

  it('test_the_map_counts_nobody_there_and_says_one_more_is_not_on_it', () => {
    const { whole, centuries } = engine.answer({ kind: 'origins', viewerId })

    expect(whole.countries.map(({ countryCode, certain }) => `${countryCode} ${certain}`)).toEqual([
      ...['BR 1', 'IT 1'],
    ])
    expect(whole.countries[0].earliestYear).toBe(1700)
    expect(whole.unknown).toBe(1)
    expect(whole.moves).toEqual([{ from: 'BR', to: 'IT', count: 1 }])
    expect(centuries[0].century).toBe(17)
    const births = engine.answer({
      ...{ kind: 'bornInCountry', viewerId, countryCode: 'BR', century: null, page: 0 },
    })
    expect(births.rows.map(({ id }) => id)).toEqual(['recent'])
  })

  it('test_a_line_ends_there_without_a_country', () => {
    const { rows } = engine.answer({
      ...{ kind: 'lineEndsPage', viewerId, list: 'ends', branch: null, page: 0 },
    })
    expect(rows.map(({ id, country }) => [id, country])).toEqual([['old', null]])
  })

  it('test_a_surname_does_not_come_from_there', () => {
    const { rows } = engine.answer({ kind: 'surnameRanking', viewerId, text: null, page: 0 })
    expect(rows.map(({ surname, countryCode }) => `${surname} ${countryCode}`).sort()).toEqual([
      ...['Fizz null', 'Glim IT', 'Tarn BR'],
    ])
  })

  it('test_no_card_counts_its_country_nor_measures_to_it', () => {
    const facts = engine.answer({ kind: 'cardFacts', viewerId }).facts
    expect(facts.find(({ kind }) => kind === 'farthest_birthplace')).toMatchObject({
      person: { id: 'recent' },
    })
    expect(facts.find(({ kind }) => kind === 'countries_of_origin')).toMatchObject({
      top: [
        { countryCode: 'BR', ancestors: 1 },
        { countryCode: 'IT', ancestors: 1 },
      ],
    })
    // Seen from `recent`, only `old` is left, and nobody was born anywhere that is known.
    const alone = { viewerId: 'recent' }
    expect(engine.answer({ kind: 'cardNumbers', ...alone })?.countries).toBe(0)
    expect(engine.answer({ kind: 'cardOrigins', ...alone })[0].countries).toEqual([])
    expect(
      engine.answer({ kind: 'cardFacts', ...alone }).facts.map(({ kind }) => kind)
    ).not.toEqual(expect.arrayContaining(['farthest_birthplace']))
    expect(
      engine.answer({ kind: 'cardAncestor', viewerId, personId: 'old' })?.countryCode
    ).toBeNull()
    expect(engine.answer({ kind: 'cardAncestor', viewerId, personId: 'recent' })?.countryCode).toBe(
      'BR'
    )
    for (const [name, card] of cardsOf(engine, 'recent', 'es', ['old'])) {
      expect(JSON.stringify(sayCard(card, (text) => catalogText(text, 'es'))), name).not.toMatch(
        /Brasil/
      )
    }
  })
})
