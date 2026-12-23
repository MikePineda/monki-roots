import { centuryOf } from '../century'
import { centuriesBetween, yearsOfCentury } from './century_span'

describe('the years of a century', () => {
  it.each([
    [11, 1001, 1100],
    [1, 1, 100],
    [-1, -100, -1],
    [-3, -300, -201],
  ])('test_a_century_has_its_hundred_years: %s', (century, fromYear, toYear) => {
    expect(yearsOfCentury(century)).toEqual({ fromYear, toYear })
    expect([centuryOf(fromYear), centuryOf(toYear)]).toEqual([century, century])
  })

  it('test_no_century_between_two_is_skipped_and_there_is_no_zero', () => {
    expect(centuriesBetween([3, -2, 3, 1])).toEqual([-2, -1, 1, 2, 3])
    expect(centuriesBetween([])).toEqual([])
  })
})
