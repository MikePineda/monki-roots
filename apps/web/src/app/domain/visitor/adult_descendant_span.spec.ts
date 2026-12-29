import { mayHaveAdultDescendant } from './adult_descendant_span'

const TODAY = 2026

describe('who could have a child who is an adult today', () => {
  it('test_somebody_without_a_recorded_birth_can', () => {
    expect(mayHaveAdultDescendant({ born: null, died: null }, 1, TODAY)).toBe(true)
    expect(mayHaveAdultDescendant({ born: null, died: 1990 }, 2, TODAY)).toBe(true)
  })

  it.each([
    [1996, true],
    [1997, false],
    [2015, false],
  ])('test_a_parent_was_twelve_at_least_eighteen_years_ago: born in %i', (born, can) => {
    expect(mayHaveAdultDescendant({ born, died: null }, 1, TODAY)).toBe(can)
  })

  it.each([
    [1984, true],
    [1985, false],
  ])('test_a_grandparent_was_twelve_one_generation_earlier: born in %i', (born, can) => {
    expect(mayHaveAdultDescendant({ born, died: null }, 2, TODAY)).toBe(can)
  })

  it('test_somebody_who_died_as_a_child_had_none', () => {
    expect(mayHaveAdultDescendant({ born: 1900, died: 1911 }, 1, TODAY)).toBe(false)
    expect(mayHaveAdultDescendant({ born: 1900, died: 1911 }, 2, TODAY)).toBe(false)
    expect(mayHaveAdultDescendant({ born: 1900, died: 1912 }, 1, TODAY)).toBe(true)
  })

  it('test_the_year_is_an_argument', () => {
    expect(mayHaveAdultDescendant({ born: 1997, died: null }, 1, 2027)).toBe(true)
  })
})
