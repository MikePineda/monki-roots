import { centuryRuler } from './century_ruler'

describe('centuryRuler', () => {
  const marked = (years: (number | null)[]) =>
    centuryRuler(years).map(({ century, starts }) => (starts ? century : null))

  it('test_the_century_ruler_marks_each_century_once', () => {
    expect(marked([1990, 1958, 1901, 1868, 1830, 1710])).toEqual([20, null, null, 19, null, 18])
    expect(marked([120, 80, 10, -20, -110])).toEqual([2, 1, null, -1, -2])
  })

  it('test_years_out_of_order_do_not_repeat_a_century', () => {
    expect(marked([1810, 1790, 1805, 1770, 1690])).toEqual([19, 18, null, null, 17])
  })

  it('test_a_person_without_a_year_stays_in_the_century_of_the_line', () => {
    expect(centuryRuler([null, 1950, null, 1890])).toEqual([
      { century: 20, starts: false },
      { century: 20, starts: true },
      { century: 20, starts: false },
      { century: 19, starts: true },
    ])
    expect(centuryRuler([null, null])).toEqual([
      { century: null, starts: false },
      { century: null, starts: false },
    ])
  })
})
