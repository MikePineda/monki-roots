import { listed } from './listed'

it('test_things_in_a_row_are_joined_as_each_language_does', () => {
  expect(listed(['España'], 'es')).toBe('España')
  expect(listed(['España', 'Francia', 'Italia'], 'es')).toBe('España, Francia e Italia')
  expect(listed(['Spain', 'France'], 'en')).toBe('Spain and France')
})
