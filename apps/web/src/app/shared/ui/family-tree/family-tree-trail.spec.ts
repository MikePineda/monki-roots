import { deepFamily, fullFamily } from '../../../../testing/drawn-family'
import { treeLayout } from './family-tree-layout'
import { treeTrail } from './family-tree-trail'

const read = (generations: number) =>
  treeTrail(treeLayout(deepFamily(60), 1), String(2n ** BigInt(generations))).map(
    ({ generation, isFar }) => `${generation}${isFar ? '…' : ''}`
  )

describe('the way back from somebody far up', () => {
  it.each([
    [0, []],
    [1, ['0', '1']],
    [2, ['0', '1', '2']],
    [9, ['0', '1…', '9']],
    [11, ['0', '1…', '10', '11']],
    [20, ['0', '1…', '10…', '20']],
    [34, ['0', '1…', '30…', '34']],
  ])('test_it_has_the_focus_the_branch_a_rest_and_where_one_is: %d', (generation, steps) => {
    expect(read(generation)).toEqual(steps)
  })

  it('test_it_goes_down_the_line_of_that_person', () => {
    const steps = treeTrail(treeLayout(fullFamily(4), 1), '29')

    expect(steps.map(({ mark }) => mark.id)).toEqual(['1', '3', '29'])
  })
})
