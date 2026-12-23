import type { HistoryEvent, HistoryRegion } from './history_event'
import { lineEvents } from './line_events'

const event = (year: number, region: HistoryRegion = 'world'): HistoryEvent => ({
  id: `${region}${year}`,
  year,
  region,
  title: 'Something happens',
})
const line = (years: (number | null)[], region: HistoryRegion | null = null) =>
  years.map((year) => ({ year, region }))
const ids = (chosen: (HistoryEvent | null)[]) => chosen.map((e) => e?.id ?? null)

describe('lineEvents', () => {
  it('test_at_most_one_event_fits_between_two_persons', () => {
    const chosen = lineEvents(line([1900, 1800]), [event(1810), event(1849), event(1890)])

    expect(ids(chosen)).toEqual([null, 'world1849'])
  })

  it('test_an_event_is_strictly_between_the_two_years', () => {
    expect(ids(lineEvents(line([1900, 1800]), [event(1800), event(1900)]))).toEqual([null, null])
    expect(ids(lineEvents(line([20, -20]), [event(-10)]))).toEqual([null, 'world-10'])
    expect(ids(lineEvents(line([1900, null, 1800]), [event(1850)]))).toEqual([null, null, null])
    // A parent said to be younger than the child leaves no space between them.
    expect(ids(lineEvents(line([1800, 1900]), [event(1850)]))).toEqual([null, null])
  })

  it('test_there_is_never_more_than_one_event_in_three_rows', () => {
    const years = Array.from({ length: 40 }, (_, at) => 2000 - at * 30)
    const every = Array.from({ length: 1200 }, (_, at) => event(800 + at))
    const some = every.filter((_, at) => at % 97 < 40).map((e) => ({ ...e, region: 'iberia' }))
    const chosen = lineEvents(line(years, 'iberia'), [...every, ...(some as HistoryEvent[])])
    const rows = chosen.flatMap((e, row) => (e ? [row] : []))

    expect(rows.length).toBeGreaterThan(8)
    for (const [at, row] of rows.entries()) {
      if (at > 0) expect(row - rows[at - 1]).toBeGreaterThanOrEqual(3)
    }
    expect(new Set(ids(chosen.filter(Boolean))).size).toBe(rows.length)
  })

  it('test_events_prefer_the_region_of_the_line', () => {
    const events = [event(1950), event(1849), event(1870, 'iberia'), event(1850, 'americas')]

    expect(ids(lineEvents(line([1900, 1800], 'iberia'), events))[1]).toBe('iberia1870')
    expect(ids(lineEvents(line([1900, 1800], 'europe'), events))[1]).toBe('world1849')
    expect(ids(lineEvents(line([1900, 1800]), events))[1]).toBe('world1849')
    // The region gets its place first, even when a world event comes earlier in the line.
    expect(ids(lineEvents(line([1960, 1900, 1800], 'iberia'), events))).toEqual([
      null,
      null,
      'iberia1870',
    ])
    const moved = [
      { year: 1900, region: 'americas' as const },
      { year: 1800, region: 'iberia' as const },
    ]
    expect(ids(lineEvents(moved, events))[1]).toBe('americas1850')
  })
})
