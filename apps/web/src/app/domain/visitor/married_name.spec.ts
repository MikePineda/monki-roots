import { marriedNameStart } from './married_name'
import { nameWords } from './name_words'

const start = (typed: string) => marriedNameStart(nameWords(typed))

describe('a married name at the end of a typed name', () => {
  it('test_de_and_a_surname_after_a_name_and_a_surname_may_be_a_married_name', () => {
    expect(start('Carla Wexby de Thorn')).toBe(2)
    expect(start('Ana Lucía Wexby Morplington de Thorn')).toBe(4)
  })

  it('test_the_surname_may_have_an_article_of_its_own', () => {
    expect(start('Carla Wexby de la Thorn')).toBe(2)
    expect(start('Carla Wexby del Thorn')).toBe(2)
  })

  it('test_the_last_one_counts', () => {
    expect(start('Carla de Wexby de Thorn')).toBe(3)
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
