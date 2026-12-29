import { scrollToClear } from './keep-clear'

describe('scrollToClear', () => {
  const page = { top: 70, foot: 470, missing: 0 }

  it('test_whoever_is_in_sight_above_the_sheet_moves_nothing', () => {
    for (const at of [110, 270, 430]) expect(scrollToClear({ ...page, at })).toBe(0)
  })

  it('test_whoever_the_sheet_covers_goes_to_the_middle_of_what_is_left', () => {
    expect(scrollToClear({ ...page, at: 600 })).toBe(330)
    // Under the top line, the other way.
    expect(scrollToClear({ ...page, at: 20 })).toBe(-250)
  })

  it('test_the_sheet_is_brought_whole_above_the_navigation', () => {
    expect(scrollToClear({ ...page, at: 270, missing: 48 })).toBe(48)
    expect(scrollToClear({ ...page, at: 600, missing: 48 })).toBe(330)
  })
})
