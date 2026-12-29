import { LowestRanked } from './lowest_ranked'

describe('the lowest of many ranked things', () => {
  // Invented numbers in no order, many ranks twice.
  const offered = Array.from({ length: 500 }, (_, at) => ({
    rank: (at * 7919 + 13) % 97,
    code: (at * 104_729) % 1009,
  }))
  const sorted = [...offered].sort((a, b) => a.rank - b.rank || a.code - b.code)

  it.each([1, 2, 8, 24, 499, 500, 900])(
    'test_they_are_what_sorting_everything_would_give: the first %i',
    (count) => {
      const lowest = new LowestRanked(count)
      for (const { rank, code } of offered) lowest.offer(rank, code)

      expect(lowest.inOrder()).toEqual(sorted.slice(0, count))
      expect(lowest.total).toBe(500)
    }
  )

  it('test_asked_for_none_it_keeps_none_and_still_counts', () => {
    const lowest = new LowestRanked(0)
    lowest.offer(1, 1)

    expect(lowest.inOrder()).toEqual([])
    expect(lowest.total).toBe(1)
  })
})
