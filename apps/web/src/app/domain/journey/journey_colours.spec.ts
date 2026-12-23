import { countryTone, riverBands } from './journey_colours'

const CODES = ['MX', 'ES', 'PT', 'FR', 'IT', 'MA', 'VA']

describe('the colours of the journey', () => {
  it('test_the_five_largest_countries_have_a_colour_and_the_others_share_one', () => {
    expect(CODES.map((code) => countryTone(CODES, code))).toEqual([1, 2, 3, 4, 5, 'other', 'other'])
    expect(countryTone(CODES, 'JP')).toBe('other')
  })

  it('test_the_bands_keep_one_order_and_say_what_is_unknown', () => {
    const countries = [
      { countryCode: 'VA', count: 4 },
      { countryCode: 'ES', count: 3 },
      { countryCode: 'MA', count: 2 },
      { countryCode: 'MX', count: 1 },
    ]
    expect(riverBands({ countries, located: 10, known: 12 }, CODES)).toEqual([
      ...[
        { tone: 1, count: 1 },
        { tone: 2, count: 3 },
        { tone: 'other', count: 6 },
      ],
      { tone: 'unknown', count: 2 },
    ])
  })
})
