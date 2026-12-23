import { recordedAbout } from './recorded_about'

const event = (formal: string | null, original: string | null) => ({
  ...{ year: 1650, formal, original, placeId: null },
})

describe('a recorded year that is a guess', () => {
  it.each<[string | null, string | null, boolean]>([
    ['+1650', '1650', false],
    ['A+1650', '1650', true],
    ['+1650/+1660', null, true],
    [null, 'abt 1650', true],
    [null, 'c. 1650', true],
    [null, 'hacia 1650', true],
    [null, '1650', false],
    [null, '12 Dec 1650', false],
    [null, '50 a. C.', false],
    [null, '50 antes de Cristo', false],
    [null, '50 B.C.', false],
    [null, '50 C.E.', false],
    [null, null, false],
  ])('test_a_date_somebody_doubted_is_an_estimate: %s, %s', (formal, original, isGuess) => {
    expect(recordedAbout(event(formal, original))).toBe(isGuess)
  })

  it('test_an_event_without_a_year_is_no_guess', () => {
    expect(recordedAbout(null)).toBe(false)
    expect(recordedAbout({ ...event('A+1650', null), year: null })).toBe(false)
  })
})
