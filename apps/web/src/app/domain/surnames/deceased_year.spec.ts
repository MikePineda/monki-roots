import { buildTreeGraph } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { deceasedYear } from './deceased_year'

const on = (formal: string | null, original: string | null = null) => ({
  ...{ year: 1650, formal, original, placeId: null },
})
const yearOf = (person: Parameters<typeof smallTree>[0][string]) => {
  const graph = buildTreeGraph(smallTree({ person }))
  return deceasedYear(graph, graph.persons[0])
}

describe('deceasedYear', () => {
  it.each([
    ['about, formally', 'A+1650', null],
    ['about, only typed', null, 'abt 1650'],
    ['before, only typed', null, 'before 1650'],
    ['a range', '+1650/+1720', null],
    ['an open range', '/+1650', null],
  ])('test_a_year_nobody_was_sure_of_is_an_estimate: %s', (_, formal, original) => {
    const guess = { year: 1650, isEstimate: true }

    expect(yearOf({ born: on(formal, original) })).toEqual({ ...guess, event: 'birth' })
    expect(yearOf({ died: on(formal, original) })).toEqual({ ...guess, event: 'death' })
  })

  it('test_the_birth_goes_before_the_death_and_the_living_have_no_year', () => {
    expect(yearOf({ born: 1650, died: 1700 })).toEqual({
      ...{ year: 1650, isEstimate: false, event: 'birth' },
    })
    expect(yearOf({ died: 1700 })).toEqual({ year: 1700, isEstimate: false, event: 'death' })
    expect(yearOf({ born: 1950, living: true })).toBeNull()
    expect(yearOf({})).toBeNull()
  })
})
