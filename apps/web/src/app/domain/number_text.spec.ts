import { numberText } from './number_text'

describe('numberText', () => {
  it('test_thousands_are_grouped_in_both_languages', () => {
    expect([numberText(1284, 'es'), numberText(1284, 'en')]).toEqual(['1,284', '1,284'])
    expect(numberText(1234567n, 'es')).toBe('1,234,567')
  })
})
