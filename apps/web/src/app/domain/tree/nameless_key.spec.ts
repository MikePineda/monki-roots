import { namelessKey } from './nameless_key'

describe('the words for somebody without a name to say', () => {
  it('test_a_living_person_whose_name_is_hidden_is_a_living_relative', () => {
    expect(namelessKey({ living: true })).toBe('viewer.hidden')
  })

  it('test_somebody_who_died_without_a_name_is_never_called_living', () => {
    expect(namelessKey({ living: false })).toBe('viewer.unnamed')
  })
})
