import { NO_GENERATION } from './generations_from_root'
import { mayHaveLivingDescendant, type PossibleAncestor } from './living_descendant_span'

const TODAY = 2026
const dead = (about: Partial<PossibleAncestor>): PossibleAncestor => ({
  ...{ living: false, gender: 'male', year: null, generation: NO_GENERATION },
  ...about,
})

describe('who could have a living child', () => {
  it('test_the_living_can_whatever_else_is_known_of_them', () => {
    const living = dead({ living: true, generation: 40 })

    expect(mayHaveLivingDescendant(living, 1, TODAY)).toBe(true)
    expect(mayHaveLivingDescendant(living, 2, TODAY)).toBe(true)
  })

  it('test_a_man_can_until_a_child_of_his_seventies_would_be_older_than_anybody', () => {
    // Born in 1836, a child of 1906 is 120 in 2026.
    expect(mayHaveLivingDescendant(dead({ year: 1836 }), 1, TODAY)).toBe(true)
    expect(mayHaveLivingDescendant(dead({ year: 1835 }), 1, TODAY)).toBe(false)
  })

  it('test_a_woman_can_until_a_child_of_her_fifties_would_be', () => {
    expect(mayHaveLivingDescendant(dead({ gender: 'female', year: 1856 }), 1, TODAY)).toBe(true)
    expect(mayHaveLivingDescendant(dead({ gender: 'female', year: 1855 }), 1, TODAY)).toBe(false)
  })

  it('test_somebody_whose_gender_nobody_recorded_is_given_the_longer_span', () => {
    expect(mayHaveLivingDescendant(dead({ gender: 'unknown', year: 1836 }), 1, TODAY)).toBe(true)
    expect(mayHaveLivingDescendant(dead({ gender: 'unknown', year: 1835 }), 1, TODAY)).toBe(false)
  })

  it('test_a_grandchild_is_one_father_further', () => {
    expect(mayHaveLivingDescendant(dead({ year: 1766 }), 2, TODAY)).toBe(true)
    expect(mayHaveLivingDescendant(dead({ year: 1765 }), 2, TODAY)).toBe(false)
  })

  it('test_the_span_moves_with_the_year_it_is_asked_in', () => {
    expect(mayHaveLivingDescendant(dead({ year: 1836 }), 1, TODAY + 1)).toBe(false)
  })

  it('test_somebody_without_a_date_can_up_to_the_great_grandparents_of_the_root', () => {
    expect(mayHaveLivingDescendant(dead({ generation: 3 }), 1, TODAY)).toBe(true)
    expect(mayHaveLivingDescendant(dead({ generation: 4 }), 1, TODAY)).toBe(false)
    expect(mayHaveLivingDescendant(dead({ generation: -2 }), 1, TODAY)).toBe(true)
    expect(mayHaveLivingDescendant(dead({ generation: 4 }), 2, TODAY)).toBe(true)
    expect(mayHaveLivingDescendant(dead({ generation: 5 }), 2, TODAY)).toBe(false)
  })

  it('test_somebody_without_a_date_whom_nothing_ties_to_the_root_cannot', () => {
    expect(mayHaveLivingDescendant(dead({}), 1, TODAY)).toBe(false)
    expect(mayHaveLivingDescendant(dead({}), 2, TODAY)).toBe(false)
  })

  it('test_a_date_counts_before_the_generation', () => {
    expect(mayHaveLivingDescendant(dead({ year: 1700, generation: 1 }), 1, TODAY)).toBe(false)
  })
})
