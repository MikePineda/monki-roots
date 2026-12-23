import type { HistoryEvent, HistoryRegion } from '../history/history_event'
import { eventsNear, momentsToVisit } from './moments'

const event = (year: number, region: HistoryRegion = 'world'): HistoryEvent => ({
  ...{ id: `e${year}`, year, region, title: `Event of ${year}` },
})
const years = (events: HistoryEvent[]) => events.map(({ year }) => year)

describe('moments of the timeline', () => {
  it('test_events_near_a_year_are_the_nearest_ones_in_order', () => {
    const events = [1400, 1480, 1492, 1498, 1521, 1600].map((year) => event(year))

    expect(years(eventsNear(events, 1500))).toEqual([1480, 1492, 1498])
    expect(eventsNear(events, 1700)).toEqual([])
  })

  it('test_the_years_around_the_era_are_next_to_each_other', () => {
    expect(years(eventsNear([event(-27), event(9)], 23))).toEqual([-27, 9])
    expect(years(eventsNear([event(-29), event(9)], 23))).toEqual([9])
  })

  it('test_the_moments_to_visit_are_spread_over_the_timeline', () => {
    const events = [1000, 1210, 1212, 1340, 1610, 1900].map((year) => event(year))
    events.push(event(1625, 'iberia'))

    // Parts of 250 years: the third has a world event farther from its middle.
    expect(years(momentsToVisit(events, { from: 1001, to: 2001 }))).toEqual([
      1210, 1340, 1610, 1900,
    ])
    expect(momentsToVisit([], { from: 1001, to: 2001 })).toEqual([])
  })
})
