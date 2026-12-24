import { drawnColumns, pitchOf, scrolledTo, stacked } from './river-columns'

describe('the columns of the river', () => {
  it('test_few_columns_share_the_width_and_many_keep_a_size_for_a_finger', () => {
    expect([pitchOf(10, 360), pitchOf(2, 360), pitchOf(270, 360), pitchOf(0, 360)]).toEqual([
      ...[36, 56, 28, 56],
    ])
  })

  it('test_only_the_columns_near_the_view_are_drawn', () => {
    expect(drawnColumns(270, 28, 360, 0)).toEqual({ from: 0, to: 19 })
    expect(drawnColumns(270, 28, 360, 2800)).toEqual({ from: 94, to: 119 })
    expect(drawnColumns(270, 28, 360, 270 * 28 - 360).to).toBe(270)
  })

  it('test_the_strip_moves_only_when_the_column_is_near_an_edge', () => {
    expect(scrolledTo(5, 270, 28, 360, 0)).toBe(0)
    expect(scrolledTo(12, 270, 28, 360, 0)).toBe(12 * 28 + 14 - 180)
    expect(scrolledTo(0, 270, 28, 360, 900)).toBe(0)
    expect(scrolledTo(269, 270, 28, 360, 0)).toBe(270 * 28 - 360)
  })

  it('test_the_bands_fill_the_height_from_the_floor_up', () => {
    const [first, second, last] = stacked([{ count: 5 }, { count: 4 }, { count: 1 }], 100, 112)

    expect([first.y, first.height]).toEqual([63, 49])
    expect(second.y + second.height).toBe(62)
    expect(last.y).toBeCloseTo(12)
  })

  it('test_a_thin_band_gives_nothing_to_the_gap', () => {
    expect(stacked([{ count: 1 }, { count: 99 }], 100, 100)[0].height).toBe(1)
  })
})
