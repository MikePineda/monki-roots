import { buildTreeGraph } from '@monkiroots/shared'
import { catalogText } from '../../../testing/catalog-text'
import { MISPLACED, misplacedFamily } from '../../../testing/misplaced-family'
import { writtenPlace, writtenPlacePhrase } from './written_place'

const tree = misplacedFamily()
const birthOf = (id: string) => tree.persons.find((person) => person.id === id)!.birth
const said = (id: string, language: 'es' | 'en') =>
  catalogText(writtenPlacePhrase(writtenPlace(buildTreeGraph(tree), birthOf(id)))!, language)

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

  it('test_nothing_is_said_without_a_place', () => {
    const graph = buildTreeGraph(tree)
    expect(writtenPlacePhrase(writtenPlace(graph, null))).toBeNull()
    expect(writtenPlacePhrase({ name: '', doubtful: true })).toBeNull()
  })
})
