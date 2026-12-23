import { isPortraitPersonId } from './portrait_person_id'

describe('isPortraitPersonId', () => {
  it.each([
    'dad',
    'José 1',
    '100%25',
    'a?b#c&d',
    'a.b',
    '\u{1F333}',
    'x'.repeat(95),
    'é'.repeat(47),
  ])('test_an_id_that_can_name_an_image: %j', (personId) =>
    expect(isPortraitPersonId(personId)).toBe(true)
  )

  it.each([
    ['empty', ''],
    ['this folder', '.'],
    ['the folder above', '..'],
    ['a leading dot', '.dad'],
    ['two dots inside', 'a..b'],
    ['a slash', 'a/b'],
    ['a backslash', 'a\\b'],
    ['a control character', 'a\u0000b'],
    ['a control character of Latin 1', 'a\u0085b'],
    ['a space before', ' dad'],
    ['a space after', 'dad '],
    ['half a character', 'a\ud800'],
    ['its other half', '\udc00a'],
    ['96 bytes', 'x'.repeat(96)],
    ['96 bytes in 48 letters', 'é'.repeat(48)],
  ])('test_an_id_that_cannot: %s', (_, personId) => {
    expect(isPortraitPersonId(personId)).toBe(false)
  })
})
