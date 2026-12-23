import { readPortraitEntries } from './portrait_entries'

const entry = { personId: 'dad', version: '0123abcd', width: 400, height: 500 }

describe('readPortraitEntries', () => {
  it('test_an_index_gives_its_entries_and_an_empty_one_none', () => {
    expect(readPortraitEntries({ portraits: [entry] })).toEqual([entry])
    expect(readPortraitEntries({ portraits: [] })).toEqual([])
  })

  it.each([
    ['nothing', null],
    ['another answer', { slug: 'glim' }],
    ['no list', { portraits: {} }],
    ['an entry without an id', { portraits: [entry, { ...entry, personId: undefined }] }],
    ['an entry without a version', { portraits: [{ ...entry, version: 1 }] }],
    ['an entry without a size', { portraits: [{ ...entry, height: '500' }] }],
    ['an empty entry', { portraits: [null] }],
  ])('test_what_is_no_index_is_refused_whole: %s', (_, body) => {
    expect(readPortraitEntries(body)).toBeNull()
  })
})
