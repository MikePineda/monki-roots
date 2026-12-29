import { readSearchEntry, searchEntryText } from './search_entry'

describe('the entry of the search', () => {
  it.each([
    { text: 'zorvan', all: false },
    { text: 'zorvan tarna', all: true },
    { text: '', all: false },
  ])('test_what_is_written_is_read_back: %o', (entry) => {
    expect(readSearchEntry(searchEntryText(entry))).toEqual(entry)
  })

  it('test_a_plain_text_shows_the_closest_answers', () => {
    expect(readSearchEntry(' zorvan ')).toEqual({ text: 'zorvan', all: false })
  })

  it('test_all_the_answers_to_nothing_is_nothing', () => {
    expect(searchEntryText({ text: '', all: true })).toBe('')
  })
})
