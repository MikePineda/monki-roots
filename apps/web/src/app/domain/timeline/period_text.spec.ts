import { periodText, yearsText } from './period_text'

describe('the name of a period', () => {
  it('test_a_century_is_named_and_a_half_one_gives_its_years', () => {
    expect(periodText({ from: 1601, to: 1700 }, 100, 'es')).toEqual({
      ...{ key: 'timeline.century', params: { century: 'XVII' } },
    })
    expect(periodText({ from: 1601, to: 1650 }, 50, 'es')).toBe('1601–1650')
    expect(periodText({ from: -100, to: -51 }, 50, 'es')).toBe('100–51\u00a0a.\u00a0C.')
    expect(yearsText({ from: -50, to: 70 }, 'en')).toBe('50\u00a0BCE–70')
  })
})
