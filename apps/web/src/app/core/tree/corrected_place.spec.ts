import { redactLiving, type TreeData } from '@monkiroots/shared'
import { catalogText } from '../../../testing/catalog-text'
import { cardsOf } from '../../../testing/every-card'
import { servedSnapshot } from '../../../testing/fictional-family'
import { correctedFamily, MISPLACED, misplacedFamily } from '../../../testing/misplaced-family'
import type { HistoryEvent } from '../../domain/history/history_event'
import { sayCard } from '../../domain/sharing/share_card'
import { threadRows } from '../../domain/thread/thread_rows'
import { birthMoment } from '../../domain/tree/birth_moment'
import { TreeQueryEngine } from './tree_query_engine'

const viewerId = 'root'
const engineOf = (tree: TreeData) => new TreeQueryEngine(servedSnapshot(tree))
const engine = engineOf(correctedFamily('GE'))
const LOCATED = { name: MISPLACED, doubtful: false, locatedIn: 'GE' }

/** `old` was born and died in a namesake of Brazil in 500, and the owner says it was Georgia. */
describe('a place that the owner corrected', () => {
  it('test_the_person_page_has_the_country_and_no_point', () => {
    const sheet = engine.answer({ kind: 'person', viewerId, personId: 'old' })

    for (const event of [sheet.birth, sheet.death]) {
      expect(event?.writtenPlace).toEqual(LOCATED)
      expect(event?.place).toMatchObject({ countryCode: 'GE', lat: null, lng: null })
    }
    expect(birthMoment(sheet).country).toEqual({ code: 'GE', approximate: false })
    const child = engine.answer({ kind: 'person', viewerId, personId: 'recent' })
    expect(child.parents[0].birthPlace).toEqual(LOCATED)
    expect(child.birth?.writtenPlace).toEqual({ name: MISPLACED, doubtful: false })
  })

  it('test_the_fan_colours_that_country', () => {
    const { country, persons } = engine.answer({ kind: 'ancestorFan', viewerId, generations: 3 })

    expect([1, 3, 7].map((at) => country[at])).toEqual(['IT', 'BR', 'GE'])
    expect(persons.at(-1)?.birthPlace).toEqual(LOCATED)
  })

  it('test_the_thread_has_the_country_and_no_history_of_the_written_land', () => {
    const history: HistoryEvent[] = [
      { id: 'there', year: 1720, region: 'americas', title: 'Something there' },
    ]
    const threadOf = (tree: TreeData) => {
      const asked = { viewerId, ranking: 'total', limit: 1 } as const
      const [line] = engineOf(tree).answer({ kind: 'longestLines', ...asked }).overall
      const told = threadRows(line, history, 'es').flatMap(({ event }) => event?.title ?? [])
      return { told, countries: line.persons.map(({ birthCountry }) => birthCountry) }
    }
    // The written name of a country ends the place, and history has no region for Georgia.
    const tree = correctedFamily('GE')
    expect(threadOf(tree)).toEqual({
      ...{ told: ['Something there'], countries: ['IT', 'IT', 'BR', 'GE'] },
    })
    const recent = tree.persons.find(({ id }) => id === 'recent')!
    Object.assign(recent.birth!, { correctedCountry: 'GE' })
    expect(threadOf(tree)).toEqual({ told: [], countries: ['IT', 'IT', 'GE', 'GE'] })
  })

  it('test_the_map_and_its_list_count_the_birth_there', () => {
    const { whole, centuries } = engine.answer({ kind: 'origins', viewerId })

    expect(whole.countries.map(({ countryCode, certain }) => `${countryCode} ${certain}`)).toEqual([
      ...['BR 1', 'GE 1', 'IT 1'],
    ])
    expect(whole.unknown).toBe(0)
    expect(whole.moves).toEqual([
      { from: 'BR', to: 'IT', count: 1 },
      { from: 'GE', to: 'BR', count: 1 },
    ])
    expect(centuries[0].countries.map(({ countryCode }) => countryCode)).toEqual(['GE'])
    const { rows } = engine.answer({
      ...{ kind: 'bornInCountry', viewerId, countryCode: 'GE', century: null, page: 0 },
    })
    expect(rows).toMatchObject([{ id: 'old', place: LOCATED, approximate: false }])
  })

  it('test_a_line_and_a_surname_come_from_there', () => {
    const ends = engine.answer({
      ...{ kind: 'lineEndsPage', viewerId, list: 'ends', branch: null, page: 0 },
    })
    expect(ends.rows).toMatchObject([
      { id: 'old', country: { countryCode: 'GE', approximate: false } },
    ])
    const { rows } = engine.answer({ kind: 'surnameRanking', viewerId, text: null, page: 0 })
    expect(rows.map(({ surname, countryCode }) => `${surname} ${countryCode}`).sort()).toEqual([
      ...['Fizz GE', 'Glim IT', 'Tarn BR'],
    ])
  })

  it('test_the_cards_have_the_country_and_no_distance_to_it', () => {
    const alone = { viewerId: 'recent' }
    expect(engine.answer({ kind: 'cardNumbers', ...alone })?.countries).toBe(1)
    expect(engine.answer({ kind: 'cardOrigins', ...alone })[0].countries).toMatchObject([
      { countryCode: 'GE' },
    ])
    const kinds = engine.answer({ kind: 'cardFacts', ...alone }).facts.map(({ kind }) => kind)
    expect(kinds).not.toContain('farthest_birthplace')
    expect(engine.answer({ kind: 'cardAncestor', viewerId, personId: 'old' })?.countryCode).toBe(
      'GE'
    )
  })
})

describe('what else the owner may say of a place', () => {
  it.each([
    ['nothing fits it', null],
    ['a land before its time', 'MX'],
  ])('test_a_doubted_place_has_no_country_anywhere (%s)', (_, country) => {
    const doubted = engineOf(correctedFamily(country))
    const plain = engineOf(misplacedFamily())

    // The very same as a place out of its time, which nobody has said anything about.
    for (const kind of ['origins', 'cardFacts', 'cardNumbers', 'cardOrigins'] as const) {
      expect(doubted.answer({ kind, viewerId }), kind).toEqual(plain.answer({ kind, viewerId }))
    }
    const { birth } = doubted.answer({ kind: 'person', viewerId, personId: 'old' })
    expect(birth?.writtenPlace).toEqual({
      ...{ name: MISPLACED, doubtful: true, doubtedByKeeper: true },
    })
    expect(birth?.place).toMatchObject({ countryCode: null, lat: null })
  })

  it('test_a_vouched_place_keeps_its_country_and_its_point', () => {
    const vouched = engineOf(correctedFamily('BR'))
    const { birth } = vouched.answer({ kind: 'person', viewerId, personId: 'old' })

    expect(birth?.writtenPlace).toEqual({ name: MISPLACED, doubtful: false })
    expect(birth?.place).toMatchObject({ countryCode: 'BR', lat: 0, lng: -50 })
    const { whole } = vouched.answer({ kind: 'origins', viewerId })
    expect(whole.countries[0]).toMatchObject({ countryCode: 'BR', certain: 2 })
  })
})

describe('what the owner says of the living', () => {
  const cards = (
    living: boolean,
    correctedCountry?: string,
    policy: 'full' | 'name_only' = 'full'
  ) => {
    const tree = misplacedFamily()
    const recent = tree.persons.find(({ id }) => id === 'recent')!
    Object.assign(recent, { living, death: null })
    if (correctedCountry) Object.assign(recent.birth!, { correctedCountry })
    const asked = engineOf(redactLiving(tree, policy))
    return [
      ...cardsOf(
        asked,
        viewerId,
        'es',
        tree.persons.map(({ id }) => id)
      ),
    ].map(([what, card]) => [what, card && sayCard(card, (text) => catalogText(text, 'es'))])
  }

  it('test_no_card_tells_that_a_living_person_has_a_correction', () => {
    expect(cards(true, 'GE')).toEqual(cards(true))
    expect(JSON.stringify(cards(false, 'GE'))).toContain('Georgia')
    expect(JSON.stringify(cards(true, 'GE'))).not.toContain('Georgia')
    expect(cards(true, 'GE', 'name_only')).toEqual(cards(true, undefined, 'name_only'))
  })
})
