import type { PersonNames } from './person_names'
import { maySurnamesBeOf } from './surnames_of'

const names = (first: string[], second: string[] = [], isWhole = false): PersonNames => ({
  ...{ given: ['brundel'], first, second, isWhole },
})
const may = (typed: string, of: PersonNames, mother: string[] | null = null) =>
  maySurnamesBeOf(typed.split(' '), of, () => ({ father: null, mother }))

describe('whether typed surnames may be those of a person', () => {
  it('test_the_first_one_has_to_be_theirs_and_whole', () => {
    expect(may('thorn', names(['thorn'], ['krell']))).toBe(true)
    expect(may('krell', names(['thorn'], ['krell']))).toBe(false)
    expect(may('montes', names(['montes', 'oca']))).toBe(false)
    expect(may('montes oca', names(['montes', 'oca']))).toBe(true)
    expect(may('thorn', names([]))).toBe(false)
  })

  it('test_a_second_one_is_that_of_the_record_or_of_the_mother_or_one_nobody_knows', () => {
    expect(may('thorn krell', names(['thorn'], ['krell']))).toBe(true)
    expect(may('thorn glim', names(['thorn'], ['krell']))).toBe(false)
    expect(may('thorn glim', names(['thorn']), ['glim'])).toBe(true)
    expect(may('thorn glim', names(['thorn']), ['krell'])).toBe(false)
    expect(may('thorn glim', names(['thorn']))).toBe(true)
  })

  it('test_a_field_that_nobody_could_split_may_be_one_surname_or_two', () => {
    const whole = names(['montes', 'oca'], [], true)

    expect(may('montes', whole)).toBe(true)
    expect(may('montes oca', whole)).toBe(true)
    expect(may('montes oca glim', whole)).toBe(true)
    expect(may('montes glim', whole)).toBe(false)
  })
})
