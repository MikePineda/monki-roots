import { classRange, countryClass, moveClass } from './country_class'

describe('the shading of a country', () => {
  it('test_countries_are_shaded_by_class_not_by_a_linear_scale', () => {
    // Shaped like a real tree: one country has almost everybody and most a handful.
    const counts = [7000, 3900, 1900, 1100, 640, 120, 48, 19, 9, 1]

    expect(counts.map(countryClass)).toEqual([4, 4, 4, 4, 3, 3, 2, 2, 1, 1])
    expect(countryClass(0)).toBeNull()
  })

  it('test_the_classes_meet_without_a_gap', () => {
    const ranges = ([1, 2, 3, 4] as const).map(classRange)

    expect(ranges).toEqual([
      { from: 1, to: 9 },
      { from: 10, to: 99 },
      { from: 100, to: 999 },
      { from: 1000, to: null },
    ])
    for (const { from, to } of ranges) {
      expect(countryClass(from)).toBe(countryClass(to ?? 1_000_000))
    }
  })

  it('test_the_line_of_a_move_has_three_widths', () => {
    expect([1, 9, 10, 99, 100, 5000].map(moveClass)).toEqual([1, 1, 2, 2, 3, 3])
  })
})
