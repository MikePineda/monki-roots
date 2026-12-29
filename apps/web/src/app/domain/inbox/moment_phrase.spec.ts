import { momentPhrase } from './moment_phrase'

const now = new Date(2026, 11, 28, 12, 0)

describe('momentPhrase', () => {
  it.each([
    ['of today says its hour', new Date(2026, 11, 28, 10, 42), 'today', { time: '10:42' }],
    ['of yesterday says its hour', new Date(2026, 11, 27, 0, 5), 'yesterday', { time: '00:05' }],
    ['of before says its day', new Date(2026, 11, 26, 23, 59), 'day', { date: '26 de diciembre' }],
    [
      'of last year says its year',
      new Date(2025, 11, 1),
      'day',
      { date: '1 de diciembre de 2025' },
    ],
  ])('test_a_moment_%s', (_, moment, key, params) => {
    expect(momentPhrase(moment, now, 'es')).toEqual({ key: `inbox.when.${key}`, params })
  })

  it('test_the_day_before_is_found_by_the_calendar_at_the_turn_of_a_month', () => {
    const newYear = new Date(2027, 0, 1, 9)
    expect(momentPhrase(new Date(2026, 11, 31, 23, 50), newYear, 'en').key).toBe(
      'inbox.when.yesterday'
    )
  })
})
