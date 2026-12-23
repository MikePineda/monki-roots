import { lifeAxis } from './life_axis'

const life = (from: number, to: number | null) => ({
  from: { year: from, isEstimate: false },
  to: to === null ? null : { year: to, isEstimate: false },
})

describe('the axis of a line of lives', () => {
  it('test_the_axis_goes_from_the_first_birth_to_the_last_year', () => {
    const axis = lifeAxis([life(1950, null), null, life(1826, 1900)], 2026)!

    expect([1826, 1926, 2026].map(axis.at)).toEqual([0, 0.5, 1])
    expect([1825, 2027].map(axis.at)).toEqual([null, null])
    expect(axis.marks.map(({ year }) => year)).toEqual([1900, 2000])
  })

  it('test_marks_are_round_years_on_both_sides_of_the_era', () => {
    const { marks } = lifeAxis([life(-600, 700)], 2026)!

    expect(marks.map(({ year }) => year)).toEqual([1, 500])
  })

  it('test_nobody_with_a_year_has_no_axis', () => {
    expect(lifeAxis([null], 2026)).toBeNull()
    expect(lifeAxis([life(2026, 2026)], 2026)!.at(2026)).toBe(0)
  })
})
