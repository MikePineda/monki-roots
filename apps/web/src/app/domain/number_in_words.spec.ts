import { catalogText } from '../../testing/catalog-text'
import { numberInWords } from './number_in_words'

const es = (value: number | bigint) => catalogText(numberInWords(value, 'es'), 'es')
const en = (value: number | bigint) => catalogText(numberInWords(value, 'en'), 'en')

describe('numberInWords', () => {
  it('test_a_number_up_to_a_million_is_written_in_figures', () => {
    expect(es(1284)).toBe('1,284')
    expect(es(1_000_000n)).toBe('1,000,000')
  })

  it.each<[bigint, string, string]>([
    [1_000_001n, 'más de un millón', 'more than a million'],
    [8_388_608n, 'más de 8 millones', 'more than 8 million'],
    // Exactly eight million is not more than eight.
    [8_000_000n, 'más de 7 millones', 'more than 7 million'],
    [2n ** 30n, 'más de mil millones', 'more than a billion'],
    [2n ** 33n, 'más de 8 mil millones', 'more than 8 billion'],
    [2n ** 42n, 'más de 4 billones', 'more than 4 trillion'],
    [2n ** 50n, 'más de mil billones', 'more than a quadrillion'],
    [2n ** 63n, 'más de 9 trillones', 'more than 9 quintillion'],
    [2n ** 73n, 'más de 9 mil trillones', 'more than 9 sextillion'],
    [2n ** 80n, 'más de un cuatrillón', 'more than a septillion'],
    [2n ** 900n, 'más de mil cuatrillones', 'more than an octillion'],
  ])('test_a_larger_number_is_written_in_words: %s', (value, spanish, english) => {
    expect(es(value)).toBe(spanish)
    expect(en(value)).toBe(english)
  })
})
