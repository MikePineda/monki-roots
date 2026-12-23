import { yearText } from './year_text'

describe('yearText', () => {
  it('test_a_year_before_the_common_era_reads_naturally_in_both_languages', () => {
    const year = { year: -50, isEstimate: false }

    expect(yearText(year, 'es')).toBe('50\u00a0a.\u00a0C.')
    expect(yearText(year, 'en')).toBe('50\u00a0BCE')
    expect(yearText({ year: 1712, isEstimate: false }, 'es')).toBe('1712')
  })

  it('test_an_estimated_year_is_marked_as_approximate', () => {
    expect(yearText({ year: 1650, isEstimate: true }, 'es')).toBe('c.\u00a01650')
    expect(yearText({ year: 1650, isEstimate: true }, 'en')).toBe('c.\u00a01650')
    expect(yearText({ year: -50, isEstimate: true }, 'es')).toBe('c.\u00a050\u00a0a.\u00a0C.')
  })
})
