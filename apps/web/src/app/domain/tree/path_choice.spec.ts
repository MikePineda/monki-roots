import { pathChoiceQuery, readPathChoice } from './path_choice'

describe('path choice', () => {
  it('test_a_choice_survives_the_address', () => {
    for (const choice of [0, 1, 4, null]) {
      const { path } = pathChoiceQuery(choice)
      expect(readPathChoice(path === null ? undefined : String(path), 5)).toBe(choice)
    }
  })

  it.each([['9'], ['x'], ['-1'], [['2', '3']], [undefined]])(
    'test_a_strange_address_opens_the_shortest: %s',
    (path) => {
      expect(readPathChoice(path, 5)).toBe(0)
    }
  )
})
