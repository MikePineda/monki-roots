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
})
