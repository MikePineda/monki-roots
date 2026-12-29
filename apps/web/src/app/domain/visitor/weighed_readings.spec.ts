import { nameWords } from './name_words'
import { weighedReadings } from './weighed_readings'

const surnames = ['wexby', 'thorn', 'krell']
/** Each reading with what it leaves unexplained, the ones that explain most first. */
const weigh = (typed: string, endingFrom = Infinity) =>
  weighedReadings(nameWords(typed), endingFrom, (surname) => surnames.includes(surname)).map(
    ({ first, second, unexplained }) => `${first}|${second} ${unexplained}`
  )

describe('the readings of a typed name with what each leaves unexplained', () => {
  it('test_a_plain_name_is_read_in_every_way', () => {
    expect(weigh('Carla Wexby de Thorn')).toEqual(['wexby|thorn 0', 'wexby thorn| 2', 'thorn| 1'])
  })

  it('test_a_married_name_is_read_by_what_comes_before_its_ending', () => {
    // As her own name first; the ending as a surname of her own is weaker than any of those.
    expect(weigh('Carla Wexby de Thorn', 2)).toEqual([
      ...['wexby| 0', 'wexby|thorn 5', 'wexby thorn| 7'],
    ])
    expect(weigh('Carla Wexby Krell de Thorn', 3).slice(0, 3)).toEqual([
      ...['wexby|krell 0', 'wexby krell| 2', 'krell| 1'],
    ])
  })

  it('test_no_surname_begins_inside_the_ending', () => {
    // Neither the husband's first surname as a father's, nor his second as a mother's.
    const all = weigh('Carla Wexby de Thorn Krell', 2)

    expect(all).toEqual(['wexby| 0', 'wexby|thorn krell 8', 'wexby thorn krell| 9'])
  })
  it('test_a_reading_of_what_comes_before_the_ending_is_not_of_the_whole_name', () => {
    const whole = (typed: string, endingFrom = Infinity) =>
      weighedReadings(nameWords(typed), endingFrom, (surname) => surnames.includes(surname))
        .filter(({ isOfWholeName }) => isOfWholeName)
        .map(({ first, second }) => `${first}|${second}`)

    expect(whole('Carla Wexby de Thorn')).toEqual(['wexby|thorn', 'wexby thorn|', 'thorn|'])
    // Where the tree has the married name, "Wexby" alone is read from a part of it.
    expect(whole('Carla Wexby de Thorn', 2)).toEqual(['wexby|thorn', 'wexby thorn|'])
  })

  it.each([
    ['Carla Wexby de Thorn', 'wexby|thorn', false, true],
    ['Carla Thorn de Thorn', 'thorn|thorn', true, true],
    ['Ana Lucía de Thorn', 'thorn|', true, false],
    ['Carla Krell del Thorn', 'krell|thorn', false, true],
    // Right after one given name, or without the "de", it is the surname of whoever typed it.
    ['Ana de Thorn', 'thorn|', false, false],
    ['Carla Wexby Thorn', 'wexby|thorn', false, false],
  ])(
    'test_a_surname_after_a_de_that_is_not_the_first_word_may_be_of_a_husband: %s',
    (typed, reading, first, second) => {
      const found = weighedReadings(nameWords(typed), Infinity, (one) =>
        surnames.includes(one)
      ).find((one) => `${one.first}|${one.second}` === reading)

      expect(found?.mayBeHusbands).toEqual({ first, second })
    }
  )
})
