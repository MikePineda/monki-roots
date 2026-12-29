import { nameReadings } from './name_readings'
import { nameWords } from './name_words'
import { unexplainedWords } from './unexplained_words'

/** Each reading of a typed name with how many of its words it leaves unexplained. */
const count = (typed: string, surnames: string[]) => {
  const words = nameWords(typed)
  return Object.fromEntries(
    nameReadings(words).map((reading) => [
      `${reading.first}|${reading.second}`,
      unexplainedWords(words, reading, (surname) => surnames.includes(surname)),
    ])
  )
}

describe('how many words of a typed name a reading leaves unexplained', () => {
  it('test_a_surname_that_the_tree_does_not_have_is_not_explained', () => {
    expect(count('José Luis de Jesús Wexby', ['wexby'])).toMatchObject({
      'wexby|': 0,
      'jesus|wexby': 1,
      'luis|jesus wexby': 3,
      'jesus wexby|': 2,
    })
  })

  it('test_a_surname_of_the_tree_read_as_a_given_name_is_not_explained', () => {
    expect(count('Dorvan Krell Wexby', ['krell', 'wexby'])).toEqual({
      ...{ 'krell|wexby': 0, 'wexby|': 1, 'krell wexby|': 2 },
    })
  })

  it('test_the_first_word_is_a_given_name_whatever_the_tree_has', () => {
    expect(count('Krell Wexby', ['krell', 'wexby'])).toEqual({ 'wexby|': 0 })
  })
})
