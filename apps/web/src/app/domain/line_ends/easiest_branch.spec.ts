import { easiestBranch } from './easiest_branch'
import type { LineEndBranch } from './line_end_lists'

const branch = (
  name: LineEndBranch['branch'],
  nearestGeneration: number | null,
  ends: number
): LineEndBranch => ({
  ...{ branch: name, nearestGeneration, ends },
  ...{ known: nearestGeneration !== null, givenName: '', name: '', halfOpen: 0 },
  gender: 'unknown',
})

describe('easiestBranch', () => {
  it('test_the_nearest_end_comes_first_and_then_the_fewest', () => {
    expect(
      easiestBranch([
        branch('fathersFather', 5, 1),
        branch('fathersMother', 3, 9),
        branch('mothersFather', 3, 4),
        branch('mothersMother', null, 0),
      ])?.branch
    ).toBe('mothersFather')
  })

  it('test_one_branch_alone_is_not_a_recommendation', () => {
    expect(
      easiestBranch([branch('fathersFather', 5, 1), branch('mothersMother', null, 0)])
    ).toBeNull()
  })
})
