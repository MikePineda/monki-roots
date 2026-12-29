import { pageInOrder } from './page_in_order'

const byNumber = (a: number, b: number) => a - b

describe('a page of a list in an order, without sorting all of it', () => {
  // Invented numbers in no order, some of them twice.
  const numbers = Array.from({ length: 500 }, (_, at) => (at * 7919 + 13) % 257)
  const sorted = [...numbers].sort(byNumber)

  it('test_the_first_page_is_what_sorting_everything_would_give', () => {
    for (const count of [1, 2, 8, 16, 499, 500, 900]) {
      expect(pageInOrder(numbers, 0, count, byNumber)).toEqual(sorted.slice(0, count))
    }
  })

  it('test_any_page_is_what_sorting_everything_would_give', () => {
    for (const count of [1, 3, 8, 100]) {
      for (const from of [1, 7, 8, 250, 492, 499]) {
        expect(pageInOrder(numbers, from, count, byNumber), `${count} from ${from}`).toEqual(
          sorted.slice(from, from + count)
        )
      }
    }
  })

  it.each([
    ['already in order', (at: number) => at],
    ['in the opposite order', (at: number) => -at],
    ['all the same', () => 7],
    ['two values only', (at: number) => at % 2],
  ])('test_a_list_that_is_%s_is_paged_like_any_other', (_, made) => {
    const made500 = Array.from({ length: 500 }, (_, at) => made(at))
    const inOrder = [...made500].sort(byNumber)

    for (const from of [0, 8, 248, 496]) {
      expect(pageInOrder(made500, from, 8, byNumber)).toEqual(inOrder.slice(from, from + 8))
    }
  })

  it('test_a_deep_page_compares_no_more_than_the_first_one_does', () => {
    const many = Array.from({ length: 20_000 }, (_, at) => (at * 7919 + 13) % 19_997)
    const comparisons = (from: number) => {
      let compared = 0
      pageInOrder(many, from, 8, (a, b) => (compared++, a - b))
      return compared
    }

    // Sorting all of them takes some 280,000 comparisons, and an order kept up to the
    // page some 80,000,000 for the last one.
    for (const from of [0, 8, 4000, 10_000, 19_992]) {
      expect(comparisons(from), `from ${from}`).toBeLessThan(140_000)
    }
  })

  it('test_nothing_is_asked_for_nothing_and_a_page_past_the_end_is_empty', () => {
    expect(pageInOrder([3, 1, 2], 0, 0, byNumber)).toEqual([])
    expect(pageInOrder([], 0, 8, byNumber)).toEqual([])
    expect(pageInOrder([3, 1, 2], 3, 8, byNumber)).toEqual([])
    expect(pageInOrder([3, 1, 2], 2 ** 40, 8, byNumber)).toEqual([])
    expect(pageInOrder([3, 1, 2], -5, 2, byNumber)).toEqual([1, 2])
  })

  it('test_the_list_it_was_given_stays_as_it_was', () => {
    const three = [3, 1, 2]

    pageInOrder(three, 0, 2, byNumber)
    pageInOrder(three, 1, 5, byNumber)

    expect(three).toEqual([3, 1, 2])
  })
})
