import { buildTreeGraph } from '@monkiroots/shared'
import { syntheticTree } from '@monkiroots/shared/testing'
import { surnameBlur } from './surname_blur'
import { surnameGenerations } from './surname_generations'
import { surnameGenerationsShown } from './surname_generations_shown'

/** `count` generations, where the surnames are a blur from number `blurAt` on. */
const generations = (count: number, blurAt: number) =>
  Array.from({ length: count }, (_, at) => ({
    ...{ generation: at + 1, ancestors: 40, withSurname: 40, distinct: 40 },
    unshared: at + 1 >= blurAt ? 36 : 4,
  }))

describe('surnameGenerationsShown', () => {
  it.each([
    ['a blur close by', 120, 5, 12],
    ['a blur further up', 120, 14, 18],
    ['a blur very far', 120, 60, 30],
    ['a short tree', 6, 5, 6],
  ])('test_the_generations_go_a_little_past_the_blur: %s', (_, count, blurAt, shown) => {
    expect(surnameGenerationsShown(generations(count, blurAt))).toBe(shown)
  })

  it('test_a_tree_of_120_generations_is_cut_past_its_blur', () => {
    const tree = syntheticTree({
      ...{ seed: 3, personCount: 4000, depth: 14, spineLength: 120, collapseRate: 0 },
      twoSurnames: true,
    })
    const all = surnameGenerations(buildTreeGraph(tree), tree.rootPersonId)
    const shown = surnameGenerationsShown(all)

    expect(all).toHaveLength(120)
    expect(shown).toBeGreaterThanOrEqual(12)
    expect(shown).toBeLessThanOrEqual(30)
    expect(shown).toBeGreaterThanOrEqual(surnameBlur(all)!.generation.generation)
  })
})
