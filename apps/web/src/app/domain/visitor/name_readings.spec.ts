import { nameReadings } from './name_readings'
import { nameWords } from './name_words'

const readings = (typed: string) =>
  nameReadings(nameWords(typed)).map(({ first, second }) => [first, second])

describe('the ways to read a typed full name', () => {
  it('test_two_words_are_a_given_name_and_a_surname', () => {
    expect(readings('Tavrik Glimworth')).toEqual([['glimworth', '']])
  })

  it('test_three_words_may_be_two_surnames_one_of_two_words_or_two_given_names', () => {
    expect(readings('Tavrik Glimworth Skrindle')).toEqual([
      ['glimworth', 'skrindle'],
      ['glimworth skrindle', ''],
      ['skrindle', ''],
    ])
  })

  it('test_a_compound_given_name_and_a_compound_surname_are_among_the_readings', () => {
    const found = readings('Ana Lucía Wobble de Thorn Skrindle')

    expect(found).toContainEqual(['wobble thorn', 'skrindle'])
    expect(found).toContainEqual(['wobble', 'thorn skrindle'])
    expect(found).toContainEqual(['lucia', 'wobble thorn skrindle'])
  })

  it('test_particles_and_what_ties_two_surnames_make_no_reading_of_their_own', () => {
    expect(readings('Tavrik de la Morplington y Skrindle')).toEqual([
      ['morplington', 'skrindle'],
      ['morplington skrindle', ''],
      ['skrindle', ''],
    ])
  })

  it('test_a_reading_says_at_which_word_its_first_surname_begins_the_earliest_one', () => {
    expect(nameReadings(nameWords('Tavrik van der Krell Skrindle'))).toEqual([
      { first: 'krell', second: 'skrindle', firstFrom: 1 },
      { first: 'krell skrindle', second: '', firstFrom: 1 },
      { first: 'skrindle', second: '', firstFrom: 4 },
    ])
  })

  it('test_a_single_word_or_nothing_has_no_reading', () => {
    expect(readings('Tavrik')).toEqual([])
    expect(readings('')).toEqual([])
  })
})
