import { albumFill } from './album_fill'

const place = (position: number, has: boolean) => ({ position, person: has ? {} : null })
const album = (has: number[], beyond: boolean[] | null = null) => ({
  viewer: place(1, true),
  parents: [2, 3].map((at) => place(at, has.includes(at))),
  grandparents: [4, 5, 6, 7].map((at) => place(at, has.includes(at))),
  beyond: beyond && { over: 4, people: beyond.map((one, at) => place(8 + at, one)) },
})

describe('albumFill', () => {
  it('test_an_album_is_whole_with_both_parents_and_the_four_grandparents_only', () => {
    expect(albumFill(album([2, 3, 4, 5, 6, 7]))).toBe('whole')
    expect(albumFill(album([2, 3, 4, 5, 6]))).toBe('some')
  })

  it('test_a_single_side_or_the_couple_beyond_is_some_of_it', () => {
    expect(albumFill(album([2, 4, 5]))).toBe('some')
    expect(albumFill(album([], [true, false]))).toBe('some')
  })

  it('test_without_parents_or_grandparents_there_is_nobody', () => {
    expect(albumFill(album([]))).toBe('nobody')
  })
})
