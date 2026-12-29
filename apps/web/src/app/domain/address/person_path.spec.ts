import { DEVICE_VIEWER_ID, relativeBetweenId } from '../tree/device_only_person'
import { personPath } from './person_path'

describe('the page of a person', () => {
  it('test_a_person_of_the_tree_has_a_page_at_their_id', () => {
    expect(personPath('the moors', 'a/b?ñ')).toBe('/t/the%20moors/persona/a%2Fb%3F%C3%B1')
  })

  it('test_a_device_only_person_never_reaches_an_address', () => {
    for (const id of [DEVICE_VIEWER_ID, relativeBetweenId(1), relativeBetweenId(2), ' anybody']) {
      expect(personPath('glim', id)).toBeNull()
    }
  })
})
