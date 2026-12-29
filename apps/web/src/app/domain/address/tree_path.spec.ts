import { personAddress } from '@monkiroots/shared'
import { personPath } from './person_path'

describe('addresses of a tree', () => {
  it('test_the_address_an_assistant_gives_of_a_person_is_the_page_of_that_person', () => {
    for (const [slug, id] of [
      ['fizz', 'zelpha'],
      ['the moors', 'a/b?ñ'],
    ]) {
      expect(personAddress(slug, id)).toBe(personPath(slug, id))
    }
  })
})
