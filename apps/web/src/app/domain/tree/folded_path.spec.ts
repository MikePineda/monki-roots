import { foldPath } from './folded_path'

describe('foldPath', () => {
  it('test_a_short_path_is_whole_and_a_long_one_keeps_its_ends', () => {
    expect(foldPath([0, 1, 2, 3, 4, 5])).toEqual({
      first: [0, 1, 2, 3, 4, 5],
      folded: [],
      last: [],
    })
    expect(foldPath([0, 1, 2, 3, 4, 5, 6])).toEqual({
      first: [0, 1, 2],
      folded: [3, 4],
      last: [5, 6],
    })
  })

  it('test_a_page_says_how_much_of_each_end_stays_in_sight', () => {
    const fold = { first: 4, last: 1, fewestFolded: 3 }

    expect(foldPath([0, 1, 2, 3, 4, 5, 6], fold).folded).toEqual([])
    expect(foldPath([0, 1, 2, 3, 4, 5, 6, 7], fold)).toEqual({
      ...{ first: [0, 1, 2, 3], folded: [4, 5, 6], last: [7] },
    })
  })
})
