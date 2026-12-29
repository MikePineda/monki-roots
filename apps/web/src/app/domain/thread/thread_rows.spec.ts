import type { HistoryEvent } from '../history/history_event'
import type { AncestorLineView } from '../tree/ancestor_line_view'
import { DEVICE_VIEWER_ID, relativeBetweenId } from '../tree/device_only_person'
import type { LinePersonView } from '../tree/line_person_view'
import { threadRows } from './thread_rows'

const person = (year: number, estimated = false): LinePersonView => ({
  id: `p${year}`,
  name: `Zorvan ${year}`,
  gender: 'male',
  living: false,
  year: { year, isEstimate: estimated },
  birth: estimated ? null : { year, isEstimate: false },
  death: null,
  birthPlace: null,
  birthCountry: null,
  reliability: 'unsourced',
  kinship: { es: 'abuelo', en: 'grandfather' },
})

const line = (years: number[], legendStartsAt: number | null = null): AncestorLineView => ({
  persons: years.map((year) => person(year)),
  generations: years.length - 1,
  lastYear: years.at(-1) ?? null,
  legendStartsAt,
})

const event: HistoryEvent = { id: 'x', year: 1492, region: 'world', title: 'Something' }

describe('threadRows', () => {
  it('test_nothing_is_said_of_the_dates_of_whoever_the_tree_does_not_have', () => {
    const outside = (id: string): LinePersonView => ({
      ...{ ...person(1900), id, name: '', living: true, year: null, birth: null },
    })
    const persons = [outside(DEVICE_VIEWER_ID), outside(relativeBetweenId(1)), person(1900)]
    const undated = { ...person(1850), year: null, birth: null }
    const rows = threadRows({ ...line([]), persons: [...persons, undated] }, [], 'es')

    // "Without dates" is what the tree says of a record; nobody asked those two for theirs.
    expect(rows.map(({ years }) => years?.key ?? null)).toEqual([
      ...[null, null, 'thread.born', 'thread.undated'],
    ])
  })

  it('test_only_the_first_legendary_person_opens_the_legend_and_all_after_are_past_it', () => {
    const rows = threadRows(line([1560, 1510, 1480, 1450], 2), [], 'es')

    expect(rows.map(({ opensLegend }) => opensLegend)).toEqual([false, false, true, false])
    expect(rows.map(({ legendary }) => legendary)).toEqual([false, false, true, true])
    expect(
      threadRows(line([1560, 1510]), [], 'es').some((row) => row.legendary || row.opensLegend)
    ).toBe(false)
  })

  it('test_an_event_continues_the_ruler_of_the_person_before_it', () => {
    const rows = threadRows(line([1560, 1510, 1480], 2), [event], 'es')

    expect(rows.map((row) => row.event)).toEqual([
      null,
      null,
      { year: '1492', title: 'Something', century: 2, legendary: false },
    ])
  })

  it('test_the_name_of_a_doubtful_place_brings_no_history_of_that_land', () => {
    const american: HistoryEvent = { ...event, year: 1325, region: 'americas' }
    const told = (doubtful: boolean) => {
      const birthPlace = { name: 'Zandrobar, Quarzel, Brazil', doubtful }
      const persons = [person(1350), person(1300)].map((each) => ({ ...each, birthPlace }))
      return threadRows({ ...line([1350, 1300]), persons }, [american], 'en')[1].event?.title
    }

    expect(told(false)).toBe('Something')
    expect(told(true)).toBeUndefined()
  })

  it('test_the_thread_begins_at_the_viewer_and_ends_at_the_oldest', () => {
    const rows = threadRows(line([20, -10, -40]), [], 'en')

    expect(rows.map(({ stretch }) => stretch)).toEqual(['begins', 'through', 'ends'])
    expect(rows.map(({ mark }) => mark)).toEqual(['1st', '1st BCE', null])
    expect(rows.map(({ generation }) => generation)).toEqual([0, 1, 2])
  })
})
