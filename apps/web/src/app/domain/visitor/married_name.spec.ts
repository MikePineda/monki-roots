import { marriedName } from './married_name'
import { nameWords } from './name_words'

const read = (typed: string) => marriedName(nameWords(typed))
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

  it('test_the_last_one_counts', () => {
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
