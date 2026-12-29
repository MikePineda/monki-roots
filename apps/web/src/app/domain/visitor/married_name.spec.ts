import { marriedNames } from './married_name'
import { nameWords } from './name_words'

const readings = (typed: string) => marriedNames(nameWords(typed))
/** Of a name that can be read so in one way at most. */
const read = (typed: string) => {
  expect(readings(typed).length).toBeLessThanOrEqual(1)
  return readings(typed)[0] ?? null
}
/** Where her own name ends, as the tests of the rule have always said it. */
const start = (typed: string) => read(typed)?.own.length ?? null

describe('a married name at the end of a typed name', () => {
  it('test_de_and_a_surname_after_a_name_and_a_surname_may_be_a_married_name', () => {
    expect(start('Carla Wexby de Thorn')).toBe(2)
    expect(start('Ana Lucía Wexby Morplington de Thorn')).toBe(4)
    expect(read('Carla Wexby de Thorn')).toEqual({ own: ['carla', 'wexby'], husband: 'thorn' })
  })

  it('test_the_surname_may_have_an_article_of_its_own', () => {
    expect(start('Carla Wexby de la Thorn')).toBe(2)
    expect(start('Carla Wexby del Thorn')).toBe(2)
    expect(read('Carla Wexby de la Thorn')?.husband).toBe('thorn')
    expect(read('Carla Wexby del Thorn')?.husband).toBe('thorn')
  })

  it('test_every_de_after_a_name_and_a_surname_may_begin_it', () => {
    expect(readings('Carla Wexby de Montes de Oca')).toEqual([
      { own: ['carla', 'wexby'], husband: 'montes oca' },
      { own: ['carla', 'wexby', 'de', 'montes'], husband: 'oca' },
    ])
  })

  it('test_a_de_right_after_the_given_name_begins_her_own_surname', () => {
    expect(start('Carla de Wexby de Thorn')).toBe(3)
    expect(read('Carla de Wexby de Thorn')).toEqual({
      own: ['carla', 'de', 'wexby'],
      husband: 'thorn',
    })
  })

  it('test_everything_after_it_is_the_surname_of_the_husband', () => {
    expect(read('Carla Wexby de Thorn Skrindle')?.husband).toBe('thorn skrindle')
    expect(read('Luz María de Lourdes Wexby Tolland')).toEqual({
      own: ['luz', 'maria'],
      husband: 'lourdes wexby tolland',
    })
  })

  it('test_a_name_whose_only_surname_has_the_particle_has_no_married_name', () => {
    // Nothing would be left to be her own surname.
    expect(start('Carla de Thorn')).toBeNull()
    expect(start('de Thorn')).toBeNull()
  })

  it('test_a_particle_with_nothing_after_it_begins_nothing', () => {
    expect(start('Carla Wexby de')).toBeNull()
    expect(start('Carla Wexby de la')).toBeNull()
    expect(start('Carla Wexby Thorn')).toBeNull()
    expect(start('')).toBeNull()
  })
})
