import { isWholeNameOf, nameCloseness, SAME_NAME, type ParentSurnames } from './name_closeness'
import { nameWords } from './name_words'
import type { PersonNames } from './person_names'

const ana: PersonNames = {
  given: ['ana', 'lucia'],
  first: ['morplington'],
  second: ['skrindle'],
  isWhole: false,
}
const unknownParents = (): ParentSurnames => ({ father: null, mother: null })
const near = (typed: string, names = ana, parents = unknownParents) =>
  nameCloseness(nameWords(typed), names, parents)

describe('how near a typed name is to a person of the tree', () => {
  it.each([
    'Ana Lucía de la Morplington Skrindle',
    'ANA LUCIA MORPLINGTON SKRINDLE',
    '  ana   lucía  morplington   skrindle ',
    'Morplington Skrindle, Ana Lucía',
    'Lucía Ana Skrindle Morplington',
    'Ana Lucía Morplington y Skrindle',
    'Ana-Lucía de Morplington del Skrindle',
  ])('test_case_accents_order_particles_and_spaces_are_forgiven: %s', (typed) => {
    expect(near(typed)).toBe(SAME_NAME)
  })

  it('test_a_missing_second_surname_is_forgiven_and_counts_as_less_near', () => {
    expect(near('Ana Lucía Morplington')).toBe(1)
  })

  it.each([
    ['one given name of two', 'Ana Morplington Skrindle'],
    ['the other given name', 'Lucía Morplington Skrindle'],
    ['a nickname', 'Anita Lucía Morplington Skrindle'],
    ['no first surname', 'Ana Lucía Skrindle'],
    ['given names alone', 'Ana Lucía'],
    ['another second surname', 'Ana Lucía Morplington Vexlantis'],
    ['a third surname', 'Ana Lucía Morplington Skrindle Vexlantis'],
    ['another given name besides', 'Ana Lucía Brisella Morplington Skrindle'],
    ['nothing', ''],
  ])('test_%s_is_not_enough', (_, typed) => {
    expect(near(typed)).toBeNull()
  })

  it('test_a_name_made_of_a_particle_has_to_be_typed', () => {
    const ben: PersonNames = { given: ['ben'], first: ['glimworth'], second: [], isWhole: false }

    expect(near('Ben Glimworth', ben)).toBe(SAME_NAME)
    expect(near('Glimworth', ben)).toBeNull()
    expect(near('Benito Glimworth', ben)).toBeNull()
  })

  describe('against a record with one surname', () => {
    const tavrik: PersonNames = {
      ...{ given: ['tavrik'], first: ['glimworth'], second: [], isWhole: false },
    }
    const mother = (surname: string[] | null) => () => ({ father: ['glimworth'], mother: surname })

    it('test_a_typed_second_surname_that_is_the_mothers_first_is_the_same_name', () => {
      expect(near('Tavrik Glimworth Skrindle', tavrik, mother(['skrindle']))).toBe(SAME_NAME)
    })

    it('test_a_typed_second_surname_that_is_not_the_mothers_is_somebody_else', () => {
      expect(near('Tavrik Glimworth Skrindle', tavrik, mother(['vexlantis']))).toBeNull()
    })

    it('test_a_typed_second_surname_that_nobody_can_check_counts_as_far', () => {
      expect(near('Tavrik Glimworth Skrindle', tavrik, mother(null))).toBe(2)
    })

    it('test_the_parents_are_only_asked_about_when_something_typed_is_left_over', () => {
      const asked = vi.fn(unknownParents)

      expect(near('Tavrik Glimworth', tavrik, asked)).toBe(SAME_NAME)
      expect(asked).not.toHaveBeenCalled()
    })
  })

  describe('against a surname field that nobody could split', () => {
    const whole: PersonNames = {
      ...{ given: ['tavrik'], first: ['glimworth', 'skrindle'], second: [], isWhole: true },
    }

    it('test_its_first_word_is_the_surname_and_the_rest_may_be_left_out', () => {
      expect(near('Tavrik Glimworth Skrindle', whole)).toBe(SAME_NAME)
      expect(near('Tavrik Glimworth', whole)).toBe(1)
      expect(near('Tavrik Skrindle', whole)).toBeNull()
      expect(near('Tavrik Glimworth Vexlantis', whole)).toBeNull()
    })
  })

  describe('against a record without a surname', () => {
    const zelpha: PersonNames = { given: ['zelpha'], first: [], second: [], isWhole: false }
    const both = () => ({ father: ['glimworth'], mother: ['nandrel'] })

    it('test_the_typed_surnames_have_to_be_those_of_the_parents', () => {
      expect(near('Zelpha Glimworth Ñandrél', zelpha, both)).toBe(SAME_NAME)
      expect(near('Zelpha Glimworth', zelpha, both)).toBe(SAME_NAME)
      expect(near('Zelpha Vexlantis', zelpha, both)).toBeNull()
    })

    it('test_without_parents_any_surname_may_be_theirs_and_counts_as_far', () => {
      expect(near('Zelpha Glimworth', zelpha)).toBe(2)
      expect(near('Zelpha', zelpha)).toBe(SAME_NAME)
    })
  })

  it('test_a_record_without_a_given_name_is_nobody_a_name_can_be', () => {
    const nameless: PersonNames = { given: [], first: ['glimworth'], second: [], isWhole: false }

    expect(near('Tavrik Glimworth', nameless)).toBeNull()
    expect(near('Glimworth', nameless)).toBeNull()
  })
})

describe('whether a typed name is the whole name of a person', () => {
  const whole = (typed: string, names = ana) => isWholeNameOf(nameWords(typed), names)

  it('test_both_surnames_and_every_word_of_it_make_the_whole_name', () => {
    expect(whole('Ana Lucía Morplington Skrindle')).toBe(true)
    expect(whole('ana lucia de la morplington y skrindle')).toBe(true)
  })

  it.each([
    ['one surname of the two', 'Ana Lucía Morplington'],
    ['another second surname', 'Ana Lucía Morplington Krell'],
    ['another given name', 'Petra Morplington Skrindle'],
    ['a given name more', 'Ana Lucía Petra Morplington Skrindle'],
    ['only the second given name', 'Lucía Morplington Skrindle'],
    ['nothing', ''],
  ])('test_%s_is_not_the_whole_name', (_, typed) => {
    expect(whole(typed)).toBe(false)
  })

  it('test_a_record_with_one_surname_has_no_whole_name_a_child_could_not_carry', () => {
    // A son who carries the name and the first surname of his father typed no more than this.
    const single: PersonNames = { ...ana, second: [] }

    expect(nameCloseness(nameWords('Ana Lucía Morplington'), single, unknownParents)).toBe(
      SAME_NAME
    )
    expect(whole('Ana Lucía Morplington', single)).toBe(false)
  })

  it('test_two_surnames_in_a_field_that_nobody_could_split_count_as_two', () => {
    const unsplit: PersonNames = {
      given: ['ana'],
      first: ['morplington', 'skrindle'],
      second: [],
      isWhole: true,
    }

    expect(whole('Ana Morplington Skrindle', unsplit)).toBe(true)
    expect(whole('Ana Morplington', unsplit)).toBe(false)
    // One surname of several words is one surname.
    expect(whole('Ana Morplington', { ...unsplit, first: ['morplington'] })).toBe(false)
  })

  it('test_somebody_without_a_given_name_has_no_whole_name', () => {
    expect(whole('Morplington Skrindle', { ...ana, given: [] })).toBe(false)
  })
})
