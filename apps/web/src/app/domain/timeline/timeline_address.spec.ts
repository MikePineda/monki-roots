import { readTimelineAddress, timelineQuery, type TimelineChoice } from './timeline_address'

const DEFAULTS: TimelineChoice = { year: null, pages: 1, grandparent: null, wholeLine: false }

describe('the address of the timeline', () => {
  it('test_the_defaults_stay_out_of_the_address', () => {
    expect(readTimelineAddress({})).toEqual(DEFAULTS)
    expect(Object.values(timelineQuery(DEFAULTS))).toEqual([null, null, null, null])
  })

  it('test_a_choice_is_written_as_numbers_and_read_back', () => {
    const choice: TimelineChoice = {
      ...{ year: -50, pages: 3, grandparent: 'mothersFather', wholeLine: true },
    }

    expect(timelineQuery(choice)).toEqual({ year: '-50', pages: '3', grandparent: '3', whole: '1' })
    expect(readTimelineAddress(timelineQuery(choice))).toEqual(choice)
  })

  it.each(['0', '-0', '16500', '1e3', 'constructor', '', ['1650'], null])(
    'test_a_year_that_makes_no_sense_is_the_default: %s',
    (year) => {
      expect(readTimelineAddress({ year, pages: year, grandparent: year, whole: year })).toEqual(
        DEFAULTS
      )
    }
  )
})
