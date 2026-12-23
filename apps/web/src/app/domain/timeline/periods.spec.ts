import { middleYear, periodIndex, periodsBetween, periodYears } from './periods'

describe('the periods of the timeline', () => {
  it('test_the_histogram_has_at_most_forty_buckets', () => {
    for (let from = -9000; from < 2026; from += 37) {
      const years = periodYears(from || 1, 2026)
      expect(periodsBetween(from || 1, 2026, years).length).toBeLessThanOrEqual(40)
    }
  })

  it('test_a_short_tree_counts_half_centuries_and_a_long_one_centuries', () => {
    expect(periodYears(1500, 2026)).toBe(50)
    expect(periodYears(1051, 2026)).toBe(50)
    expect(periodYears(1050, 2026)).toBe(100)
    expect(periodYears(-1500, 2026)).toBe(100)
    expect(periodYears(-3000, 2026)).toBe(200)
  })

  it('test_periods_begin_where_centuries_do_and_skip_the_year_zero', () => {
    expect(periodsBetween(-60, 70, 50)).toEqual([
      { from: -100, to: -51 },
      { from: -50, to: -1 },
      { from: 1, to: 50 },
      { from: 51, to: 70 },
    ])
    expect([-60, -1, 1, 70].map((year) => periodIndex(-60, year, 50))).toEqual([0, 1, 2, 3])
  })

  it('test_the_middle_of_a_period_stays_inside_the_timeline', () => {
    const range = { from: 1632, to: 2026 }

    expect(middleYear({ from: 1701, to: 1750 }, range)).toBe(1725)
    expect(middleYear({ from: 1601, to: 1650 }, range)).toBe(1641)
    expect(middleYear({ from: 2001, to: 2026 }, range)).toBe(2013)
    expect(middleYear({ from: -50, to: -1 }, { from: -60, to: 70 })).toBe(-26)
  })
})
