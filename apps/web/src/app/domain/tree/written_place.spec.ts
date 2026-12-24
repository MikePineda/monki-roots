import { buildTreeGraph } from '@monkiroots/shared'
import { catalogText } from '../../../testing/catalog-text'
import {
  correctedFamily,
  MISPLACED,
  misplacedFamily,
  undatedFamily,
} from '../../../testing/misplaced-family'
import { lifeEventView } from './life_event_view'
import { placeNote } from './place_note'
import { writtenPlace, writtenPlacePhrase } from './written_place'

const tree = misplacedFamily()
const birthOf = (id: string) => tree.persons.find((person) => person.id === id)!.birth
const said = (id: string, language: 'es' | 'en') =>
  catalogText(
    writtenPlacePhrase(writtenPlace(buildTreeGraph(tree), birthOf(id)), language)!,
    language
  )

describe('writtenPlace', () => {
  it('test_a_doubtful_place_is_said_in_full_with_the_mark_right_after_it', () => {
    expect(said('old', 'es')).toBe('Zandrobar, Quarzel, Brasil · lugar dudoso')
    expect(said('old', 'en')).toBe('Zandrobar, Quarzel, Brasil · doubtful place')
  })

  it('test_the_same_place_is_a_plain_fact_for_a_recent_person', () => {
    expect(said('recent', 'es')).toBe(MISPLACED)
  })

  it('test_what_was_written_is_said_and_not_the_standardised_text', () => {
    const [, , namesake] = tree.places
    const typed = { ...namesake, name: 'Reino de Zandrobar', standardName: MISPLACED }
    const place = writtenPlace(buildTreeGraph({ ...tree, places: [typed] }), birthOf('old'))

    expect(place).toEqual({ name: 'Reino de Zandrobar', doubtful: true })
  })

  it.each([
    ['GE', 'es', `${MISPLACED} · ubicado en Georgia por quien cuida este árbol`],
    ['GE', 'en', `${MISPLACED} · located in Georgia by whoever looks after this tree`],
    ['DE', 'es', `${MISPLACED} · ubicado en Alemania por quien cuida este árbol`],
    ['BR', 'es', MISPLACED],
    [null, 'es', `${MISPLACED} · lugar dudoso`],
    ['MX', 'en', `${MISPLACED} · doubtful place`],
  ] as const)(
    'test_what_the_keeper_says_follows_what_was_written (%s, %s)',
    (country, language, text) => {
      const family = correctedFamily(country)
      const { birth } = family.persons.find(({ id }) => id === 'old')!
      const place = writtenPlace(buildTreeGraph(family), birth)
      expect(catalogText(writtenPlacePhrase(place, language)!, language)).toBe(text)
    }
  )

  it.each([
    ['GE', 'person.correctedPlace'],
    [null, 'person.doubtedPlace'],
    ['MX', 'person.doubtedPlace'],
    ['BR', null],
  ])('test_the_reason_of_a_note_is_whose_doubt_it_is (%s)', (country, note) => {
    const family = correctedFamily(country)
    const { birth } = family.persons.find(({ id }) => id === 'old')!
    expect(placeNote(lifeEventView(buildTreeGraph(family), birth))).toBe(note)
    expect(placeNote(lifeEventView(buildTreeGraph(tree), birthOf('old')))).toBe(
      'person.doubtfulPlace'
    )
    expect(placeNote(lifeEventView(buildTreeGraph(tree), birthOf('recent')))).toBeNull()
  })

  it('test_the_note_of_an_event_without_a_year_does_not_blame_the_year', () => {
    const graph = buildTreeGraph(undatedFamily())
    const { birth, death } = graph.persons.find(({ id }) => id === 'elder')!
    for (const event of [birth, death]) {
      expect(writtenPlace(graph, event)).toEqual({ name: MISPLACED, doubtful: true })
      expect(placeNote(lifeEventView(graph, event))).toBe('person.doubtfulUndatedPlace')
    }
    // The word of the keeper comes first.
    birth!.correctedCountry = null
    expect(placeNote(lifeEventView(graph, birth))).toBe('person.doubtedPlace')
  })

  it('test_nothing_is_said_without_a_place', () => {
    const graph = buildTreeGraph(tree)
    expect(writtenPlacePhrase(writtenPlace(graph, null), 'es')).toBeNull()
    expect(writtenPlacePhrase({ name: '', doubtful: true }, 'es')).toBeNull()
  })
})
