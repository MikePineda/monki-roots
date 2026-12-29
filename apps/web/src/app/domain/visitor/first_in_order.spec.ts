import { firstInOrder } from './first_in_order'

const byNumber = (a: number, b: number) => a - b

describe('the first of a list in an order, without sorting all of it', () => {
  it('test_it_gives_what_sorting_everything_would', () => {
    // Invented numbers in no order, some of them twice.
    const numbers = Array.from({ length: 500 }, (_, at) => (at * 7919 + 13) % 257)
    const sorted = [...numbers].sort(byNumber)

    for (const count of [1, 2, 8, 16, 499, 500, 900]) {
      expect(firstInOrder(numbers, count, byNumber)).toEqual(sorted.slice(0, count))
    }
  })

  it('test_nothing_is_asked_for_nothing', () => {
    expect(firstInOrder([3, 1, 2], 0, byNumber)).toEqual([])
    expect(firstInOrder([], 8, byNumber)).toEqual([])
  })

  it('test_the_list_it_was_given_stays_as_it_was', () => {
    const numbers = [3, 1, 2]

    firstInOrder(numbers, 2, byNumber)
    firstInOrder(numbers, 5, byNumber)

    expect(numbers).toEqual([3, 1, 2])
  })
})
