import {
  redactLiving,
  type LivingPolicy,
  type ParentLineage,
  type TreeData,
} from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { mixedFamily } from '../../../testing/mixed-family'
import { tellsOfTheLiving } from './living_told'

/** Somebody living of whom only the name is known, and a parent of whom more is. */
const bare = (lineage: ParentLineage = 'unknown'): TreeData => {
  const tree = smallTree({
    me: { father: 'dad', living: true },
    dad: { born: 1950, died: 2001, sources: 3 },
  })
  return { ...tree, parentLinks: tree.parentLinks.map((link) => ({ ...link, lineage })) }
}
const withMe = (change: Partial<TreeData['persons'][number]>): TreeData => {
  const tree = bare()
  return {
    ...tree,
    persons: tree.persons.map((one) => (one.id === 'me' ? { ...one, ...change } : one)),
  }
}

describe('what a served tree tells of the living', () => {
  it.each([
    ['a birth', () => smallTree({ me: { living: true, born: 1990 } })],
    ['a count of sources', () => withMe({ sourceCount: 0 })],
    ['an occupation', () => withMe({ occupations: ['Glimmer smith'] })],
    ['how they descend from a parent', () => bare('biological')],
  ])('test_one_recorded_fact_says_that_nothing_is_withheld: %s', (_, tree) => {
    expect(tellsOfTheLiving(tree())).toBe(true)
    for (const policy of ['name_only', 'hidden'] as const) {
      expect(tellsOfTheLiving(redactLiving(tree(), policy)), policy).toBe(false)
    }
  })

  it('test_what_is_told_of_the_dead_says_nothing_of_the_living', () => {
    expect(tellsOfTheLiving(bare())).toBe(false)
  })

  it('test_no_tree_that_withholds_the_living_passes_for_one_that_shows_them', () => {
    const told = (policy: LivingPolicy) =>
      Array.from({ length: 30 }, (_, seed) =>
        tellsOfTheLiving(redactLiving(mixedFamily(seed + 1), policy))
      )

    expect(told('name_only')).not.toContain(true)
    expect(told('hidden')).not.toContain(true)
    expect(told('full')).toContain(true)
  })
})
