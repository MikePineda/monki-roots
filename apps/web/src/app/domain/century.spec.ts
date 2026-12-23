import { centuryOf, centuryStep, centuryText } from './century'

describe('century', () => {
  it.each([
    [1, 1],
    [100, 1],
    [101, 2],
    [1712, 18],
    [1900, 19],
    [1901, 20],
    [-1, -1],
    [-100, -1],
    [-101, -2],
  ])('test_the_century_of_a_signed_year: %i', (year, century) => {
    expect(centuryOf(year)).toBe(century)
  })

  it('test_a_century_is_written_as_each_language_does', () => {
    expect([19, 14, 9, 4, -1].map((c) => centuryText(c, 'es'))).toEqual([
      'XIX',
      'XIV',
      'IX',
      'IV',
      'I a.\u00a0C.',
    ])
    expect([21, 19, 12, 3, 2, -1].map((c) => centuryText(c, 'en'))).toEqual([
      '21st',
      '19th',
      '12th',
      '3rd',
      '2nd',
      '1st BCE',
    ])
  })

  it('test_the_ramp_goes_from_the_15th_century_to_the_20th', () => {
    expect([-3, 9, 15, 16, 19, 20, 21].map(centuryStep)).toEqual([1, 1, 1, 2, 5, 6, 6])
  })
})
