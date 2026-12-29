import { RankedPages } from './ranked_pages'

describe('many ranked things, a page at a time', () => {
  // Invented numbers in no order, many ranks twice.
  const offered = Array.from({ length: 500 }, (_, at) => ({
    rank: (at * 7919 + 13) % 97,
    code: (at * 104_729) % 1009,
  }))
  const sorted = [...offered].sort((a, b) => a.rank - b.rank || a.code - b.code)
  const ranked = () => {
    const pages = new RankedPages()
    for (const { rank, code } of offered) pages.offer(rank, code)
    return pages
  }

  it.each([1, 2, 8, 24, 499, 500, 900])(
    'test_the_first_are_what_sorting_everything_would_give: the first %i',
    (count) => {
      const pages = ranked()

      expect(pages.page(0, count)).toEqual(sorted.slice(0, count))
      expect(pages.total).toBe(500)
    }
  )

  it.each([8, 16, 240, 496])(
    'test_a_later_page_is_what_sorting_everything_would_give: from %i',
    (from) => {
      expect(ranked().page(from, 8)).toEqual(sorted.slice(from, from + 8))
    }
  )

  it('test_the_same_page_can_be_asked_for_twice', () => {
    const pages = ranked()

    expect(pages.page(8, 8)).toEqual(pages.page(8, 8))
    expect(pages.page(0, 8)).toEqual(sorted.slice(0, 8))
  })

  it('test_asked_for_none_or_past_the_end_it_gives_none_and_still_counts', () => {
    const pages = new RankedPages()
    pages.offer(1, 1)

    expect(pages.page(0, 0)).toEqual([])
    expect(pages.page(1, 8)).toEqual([])
    expect(pages.total).toBe(1)
  })
})
