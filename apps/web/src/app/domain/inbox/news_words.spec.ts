import { newsWords } from './news_words'

describe('newsWords', () => {
  it.each([null, 0])('test_nothing_new_says_nothing: %s', (news) => {
    expect(newsWords(news, 'es')).toBeNull()
  })

  it.each([
    [1, '1', 'inbox.new.one', '1'],
    [3, '3', 'inbox.new.other', '3'],
    [99, '99', 'inbox.new.other', '99'],
    [100, '99+', 'inbox.new.more', '99'],
    [500, '99+', 'inbox.new.more', '99'],
  ])('test_%i_new_notes_are_a_number_and_words', (news, count, key, said) => {
    expect(newsWords(news, 'es')).toEqual({ count, phrase: { key, params: { count: said } } })
  })
})
