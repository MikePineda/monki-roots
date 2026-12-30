import { buildTreeGraph } from '@monkiroots/shared'
import { smallTree, type SmallTreePerson } from '@monkiroots/shared/testing'
import { mostBornBefore } from './most_born_before'

const isLegend = (...persons: SmallTreePerson[]) => {
  const tree = smallTree(Object.fromEntries(persons.map((person, at) => [`p${at}`, person])))
  return mostBornBefore(buildTreeGraph(tree), tree.persons, 1500)
}

describe('mostBornBefore', () => {
  it('test_half_is_not_most', () => {
    expect(isLegend({ born: 1400 }, { born: 1600 })).toBe(false)
    expect(isLegend({ born: 1400 }, { born: 1600 }, { born: 1499 })).toBe(true)
    expect(isLegend({ born: 1500 })).toBe(false)
  })

  it('test_one_birth_among_later_deaths_is_not_most', () => {
    expect(isLegend({ born: 1400 }, { died: 1700 }, { died: 1700 }, { died: 1700 })).toBe(false)
  })

  it('test_only_a_death_before_the_year_tells_a_birth_before_it', () => {
    expect(isLegend({ died: 1480 })).toBe(true)
    // Born in 1499 or in 1501.
    expect(isLegend({ died: 1520 })).toBe(false)
  })

  it('test_the_undated_and_the_living_are_in_neither_number', () => {
    expect(isLegend()).toBe(false)
    expect(isLegend({}, { living: true, born: 1400 })).toBe(false)
    expect(isLegend({ born: 1400 }, {}, {}, { living: true, born: 1990 })).toBe(true)
  })
})
