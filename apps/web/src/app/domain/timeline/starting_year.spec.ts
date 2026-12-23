import { startingYear, withinRange } from './starting_year'

describe('the year the timeline opens at', () => {
  it('test_the_timeline_opens_a_hundred_years_ago_or_at_its_first_year', () => {
    expect(startingYear({ from: -50, to: 2026 })).toBe(1926)
    expect(startingYear({ from: 1960, to: 2026 })).toBe(1960)
  })

  it('test_a_year_outside_of_the_timeline_becomes_its_nearest_end', () => {
    const range = { from: 1500, to: 2026 }

    expect([1, 1600, 3000].map((year) => withinRange(year, range))).toEqual([1500, 1600, 2026])
  })
})
