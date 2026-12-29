import { initials, monogram, shortNames } from './short_name'

describe('short names', () => {
  it('test_a_name_gets_shorter_step_by_step', () => {
    expect(shortNames({ name: 'Ombria Tavrine Vexlantis', givenName: 'Ombria Tavrine' })).toEqual([
      'Ombria Tavrine',
      'Ombria',
      'O.\u00a0T.',
    ])
    expect(shortNames({ name: ' ', givenName: '' })).toEqual([])
  })

  it('test_initials_leave_the_small_words_out', () => {
    expect(initials('Íñigo de la Tarnablix')).toBe('Í.\u00a0T.')
  })

  it.each([
    ['Íñigo de la Tarnablix', 'ÍT'],
    ['Zelpha', 'Z'],
    ['zelpha', 'Z'],
    ['', ''],
    ['?', ''],
  ])('test_a_frame_has_one_or_two_letters: %s', (name, letters) => {
    expect(monogram(name)).toBe(letters)
  })
})
