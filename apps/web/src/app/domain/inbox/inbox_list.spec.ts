import { inboxList } from './inbox_list'

describe('inboxList', () => {
  it.each([
    [undefined, 'entries'],
    ['', 'entries'],
    ['whatever', 'entries'],
    ['notes', 'notes'],
  ])('test_an_address_asks_for_one_of_the_two_lists: %s', (asked, list) => {
    expect(inboxList(asked)).toBe(list)
  })
})
