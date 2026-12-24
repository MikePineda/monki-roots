import { journeyNews, type JourneyNews } from './journey_news'
import type { JourneyRow } from './journey_row'

/** A row from how many were born in each country; `legend` is 1 where most are too old. */
function rowsOf(...steps: (Record<string, number> & { legend?: number })[]): JourneyRow[] {
  return steps.map(({ legend, ...counts }, at) => {
    const countries = Object.entries(counts)
      .map(([countryCode, count]) => ({ countryCode, count }))
      .sort((a, b) => b.count - a.count)
    const located = countries.reduce((sum, { count }) => sum + count, 0)
    return {
      ...{ generation: at + 1, known: located, possible: null, located, countries },
      ...{ year: null, isLegend: legend === 1 },
    }
  })
}
const told = (rows: JourneyRow[], home: string | null = 'MX') =>
  journeyNews(rows, home).map((news) =>
    news.map((one: JourneyNews) =>
      one.kind === 'legend'
        ? 'legend'
        : `${one.kind} ${one.kind === 'largest' ? one.countryCode : one.countryCodes.join()}`
    )
  )

describe('journeyNews', () => {
  it('test_a_country_appears_once_also_when_it_goes_and_comes_back', () => {
    expect(told(rowsOf({ MX: 3 }, { MX: 3, ES: 1 }, { MX: 3 }, { MX: 3, ES: 1 }))).toEqual([
      ...[[], ['appear ES'], [], []],
    ])
  })

  it('test_the_country_the_journey_starts_from_is_no_news', () => {
    expect(told(rowsOf({ MX: 2 }))).toEqual([[]])
    expect(told(rowsOf({ ES: 2 }))).toEqual([['appear ES', 'largest ES']])
  })

  it('test_without_the_country_of_the_viewer_the_first_known_places_are_the_start', () => {
    expect(told(rowsOf({}, { MX: 3, ES: 1 }, { MX: 1, ES: 2 }), null)).toEqual([
      ...[[], ['appear ES'], ['largest ES']],
    ])
    // Two that are level at the start: neither is news, and the first to stand out is the largest.
    expect(told(rowsOf({ MX: 1, ES: 1 }, { ES: 2, MX: 1 }), null)).toEqual([[], ['largest ES']])
  })

  it('test_in_a_tie_the_largest_country_stays', () => {
    expect(told(rowsOf({ MX: 3, ES: 1 }, { ES: 2, MX: 2 }, { MX: 1, ES: 2 }))).toEqual([
      ...[['appear ES'], [], ['largest ES']],
    ])
    // Two others are level above it: nobody has more than everybody else.
    expect(told(rowsOf({ ES: 2, PT: 2, MX: 1 }))).toEqual([['appear ES,PT']])
  })

  it('test_the_largest_country_can_come_back', () => {
    expect(told(rowsOf({ MX: 2, ES: 1 }, { ES: 2, MX: 1 }, { MX: 2, ES: 1 }))).toEqual([
      ...[['appear ES'], ['largest ES'], ['largest MX']],
    ])
  })

  it('test_a_country_is_left_behind_at_its_last_step_not_at_a_gap', () => {
    expect(told(rowsOf({ MX: 1, ES: 2 }, { ES: 2 }, { MX: 1, ES: 2 }, { ES: 2 }))).toEqual([
      ...[['appear ES', 'largest ES'], [], ['left MX'], []],
    ])
  })

  it('test_nothing_is_left_behind_where_places_are_no_longer_known', () => {
    expect(told(rowsOf({ MX: 1 }, { MX: 1 }, {}, {}))).toEqual([[], [], [], []])
  })

  it('test_a_country_seen_at_a_single_step_only_appears', () => {
    expect(told(rowsOf({ MX: 3, VA: 1 }, { MX: 3 }))).toEqual([['appear VA'], []])
  })

  it('test_the_legend_begins_once_at_the_first_step_where_most_are_too_old', () => {
    const rows = rowsOf({}, { legend: 1 }, {}, { legend: 1 })
    expect(told(rows)).toEqual([[], ['legend'], [], []])
  })
})
