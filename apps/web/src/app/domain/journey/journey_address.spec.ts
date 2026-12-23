import { journeyQuery, readJourneyAddress, type JourneyChoice } from './journey_address'

const DEFAULTS: JourneyChoice = {
  ...{ step: 1, river: 'share', look: 'chart', branch: null, follow: null, country: null },
}

describe('the address of the journey', () => {
  it('test_the_defaults_are_left_out', () => {
    expect(readJourneyAddress({})).toEqual(DEFAULTS)
    expect(Object.values(journeyQuery(DEFAULTS)).every((value) => value === null)).toBe(true)
  })

  it('test_a_choice_comes_back_from_its_address', () => {
    const choice: JourneyChoice = {
      ...{ step: 14, river: 'size', look: 'table', branch: 'mothersFather', country: 'PT' },
      follow: { countryCode: 'ES', from: 9 },
    }
    expect(journeyQuery(choice)).toEqual({
      ...{ step: '14', river: 'size', look: 'table', grandparent: '3', country: 'PT' },
      ...{ follow: 'ES', from: '9' },
    })
    expect(readJourneyAddress(journeyQuery(choice))).toEqual(choice)
  })

  it.each([
    [{ step: '0' }],
    [{ step: '-3' }],
    [{ step: '1e3' }],
    [{ step: ['4'] }],
    [{ river: 'Quarzel' }],
    [{ grandparent: '5' }],
    [{ follow: 'es', from: '3' }],
    [{ follow: 'ES' }],
    [{ from: '3' }],
    [{ country: 'Spain' }],
  ])('test_what_makes_no_sense_is_the_default: %o', (query) => {
    expect(readJourneyAddress(query)).toEqual(DEFAULTS)
  })
})
