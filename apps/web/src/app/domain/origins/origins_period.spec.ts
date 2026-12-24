import type { OriginsPeriod, OriginsSummary } from './origin_counts'
import { centuryAt, periodOf, sliderPosition } from './origins_period'

const period = (century: number | null): OriginsPeriod => ({
  ...{ century, countries: [], moves: [], unknown: 0, tooBroadPlaces: 0 },
})
const summary: OriginsSummary = {
  ...{
    whole: period(null),
    centuries: [-1, 1, 2].map(period),
    undated: 0,
    unplaced: 0,
    viewerCountry: null,
  },
}

describe('the centuries on the slider', () => {
  it('test_all_the_centuries_come_first_and_each_has_its_place', () => {
    expect([0, 1, 2, 3].map((position) => centuryAt(summary, position))).toEqual([null, -1, 1, 2])
    for (const century of [null, -1, 1, 2]) {
      expect(centuryAt(summary, sliderPosition(summary, century))).toBe(century)
      expect(periodOf(summary, century).century).toBe(century)
    }
  })

  it('test_a_century_without_a_place_means_all_of_them', () => {
    expect(sliderPosition(summary, 20)).toBe(0)
    expect(periodOf(summary, 20)).toBe(summary.whole)
  })
})
