import { lifespanPhrase } from './lifespan_phrase'

const known = (year: number) => ({ year, isEstimate: false })
const about = (year: number) => ({ year, isEstimate: true })

describe('lifespanPhrase', () => {
  it('test_a_life_is_told_with_the_years_there_are', () => {
    const phrase = (birth: number | null, death: number | null) =>
      lifespanPhrase(
        { birth: birth && known(birth), death: death && known(death), year: known(1) } as never,
        'es'
      )

    expect(phrase(1929, 2004)).toEqual({
      key: 'thread.lifespan',
      params: { birth: '1929', death: '2004' },
    })
    expect(phrase(-50, null)).toEqual({
      key: 'thread.born',
      params: { year: '50\u00a0a.\u00a0C.' },
    })
    expect(phrase(null, 1700)).toEqual({ key: 'thread.died', params: { year: '1700' } })
  })

  it('test_an_estimate_says_so_and_a_missing_year_is_named', () => {
    const undated = { birth: null, death: null }

    expect(lifespanPhrase({ ...undated, year: about(1650) }, 'en')).toEqual({
      key: 'thread.around',
      params: { year: 'c.\u00a01650' },
    })
    expect(lifespanPhrase({ birth: about(1450), death: null, year: known(1450) }, 'en')).toEqual({
      key: 'thread.born',
      params: { year: 'c.\u00a01450' },
    })
    expect(lifespanPhrase({ ...undated, year: null }, 'en').key).toBe('thread.undated')
  })
})
