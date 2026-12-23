import { pluralKey } from './plural_key'

describe('pluralKey', () => {
  it.each([
    [0, 'other'],
    [1, 'one'],
    [2, 'other'],
    [1_000_000, 'other'],
  ])('test_a_count_of_%i_uses_the_%s_text', (count, form) => {
    expect(pluralKey('a.b', count, 'es')).toBe(`a.b.${form}`)
    expect(pluralKey('a.b', count, 'en')).toBe(`a.b.${form}`)
  })
})
