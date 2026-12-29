import { shortenedWay } from './shortened_way'

describe('shortenedWay', () => {
  it('test_a_short_way_is_said_whole', () => {
    expect(shortenedWay(['Tú', 'a', 'b', 'c', 'd', 'e', 'f'])).toHaveLength(7)
  })

  it('test_a_long_way_keeps_both_ends_and_says_that_there_is_more_between_them', () => {
    const way = ['Tú', ...'abcdefghij']

    expect(shortenedWay(way)).toEqual(['Tú', 'a', 'b', '…', 'h', 'i', 'j'])
  })
})
