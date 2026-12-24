import type { TreeData } from '@monkiroots/shared'
import { cpuMsInTurns, smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { fictionalFamily } from '../../../testing/fictional-family'
import { annotateTree } from '../tree/annotated_tree'
import { ViewerPerspective } from '../tree/viewer_perspective'
import { AncestorHomes } from './ancestor_homes'
import { familyTree, familyTreeBranches, type FamilyTree } from './family_tree'
import { generationsAbove } from './generations_above'
import {
  BRANCHES_PER_GROWTH,
  foldedGrowth,
  GENERATIONS_PER_GROWTH,
  grownPlaces,
  grownTree,
  growthOver,
  MOST_GROWN_PLACES,
  NO_GROWTH,
  withBranches,
  withSeen,
  type TreeGrowth,
} from './tree_growth'

/** A tree and what grows on it, as the page and the worker do it between them. */
function growing(data: TreeData) {
  const tree = annotateTree(data)
  const { graph } = tree
  const homes = new AncestorHomes(graph, graph.indexById.get(data.rootPersonId)!)
  const asked = [
    ...([tree, new ViewerPerspective(graph, data.rootPersonId), generationsAbove(graph)] as const),
    homes,
  ] as const
  return {
    drawn: (generations: number, open: string[] = []) =>
      familyTree(...asked, { generations, open }),
    grow: (growth: TreeGrowth, from: string[], generations = 1, to: string | null = null) =>
      withBranches(growth, familyTreeBranches(...asked, { from, generations, to })),
  }
}

const read = ({ slots, persons }: FamilyTree) =>
  slots.map(({ kind, number, person }) => `${number} ${persons[person]?.id ?? kind}`)
const edges = ({ slots }: FamilyTree) =>
  slots.filter(({ kind }) => kind === 'more').map(({ number }) => number)
/** Without the places in lists of persons, which depend on who came first. */
const plain = ({ slots, persons }: FamilyTree) =>
  slots.map((slot) => ({ ...slot, person: persons[slot.person]?.id }))

const wide = () =>
  syntheticTree({ seed: 3, personCount: 3000, depth: 12, collapseRate: 0.2, siblingRate: 0 })

describe('a family tree that grows', () => {
  it('test_what_opened_step_by_step_is_the_drawing_that_would_have_opened_at_once', () => {
    const { drawn, grow } = growing(wide())
    let [tree, growth] = [drawn(3), NO_GROWTH]
    for (let up = 3; up < 7; up++) {
      // From the last to the first, and some alone: the order of the work changes nothing.
      const from = edges(tree).reverse()
      growth = grow(grow(growth, from.slice(0, 3)), from.slice(3))
      tree = grownTree(drawn(3), growth)
    }

    expect(plain(tree)).toEqual(plain(drawn(7)))
    expect(tree.persons.map(({ id }) => id).sort()).toEqual(
      drawn(7)
        .persons.map(({ id }) => id)
        .sort()
    )
    expect(tree.slots.filter(({ kind }) => kind === 'reference').length).toBeGreaterThan(10)
  })

  it('test_a_branch_grows_alone_and_its_end_says_how_much_there_is_above', () => {
    const { drawn, grow } = growing(fictionalFamily())
    const tree = grownTree(drawn(1), grow(NO_GROWTH, ['2']))

    expect(read(tree)).toEqual([
      ...['1 root', '2 dad', '3 mum', '4 grandpa', '5 grandma', '3 more'],
      ...['4 more', '5 end'],
    ])
    const { child } = tree.slots[6]
    expect(tree.persons[tree.slots[child].person]).toMatchObject({ id: 'grandpa', above: 3 })
  })

  it('test_a_line_that_is_followed_goes_on_from_what_grew_and_what_grew_goes_on_from_it', () => {
    const { drawn, grow } = growing(wide())
    const [first] = edges(drawn(3))
    const grown = grow(NO_GROWTH, [first], 2)
    const line = drawn(3, [edges(grownTree(drawn(3), grown))[0]])
    const above = edges(line).at(-1)!
    const both = grownTree(line, growthOver(grow(grown, [above]), line))

    expect(both.slots.some(({ number, kind }) => number === above && kind === 'person')).toBe(true)
    expect(edges(both)).not.toContain(above)
    // The first branch is open as before, on both sides.
    const numbers = new Set(both.slots.map(({ number }) => number))
    for (const { number } of grownTree(drawn(3), grown).slots) expect(numbers).toContain(number)
    // Every place is there once.
    const somebody = both.slots.filter(({ kind }) => kind !== 'more' && kind !== 'end')
    expect(new Set(somebody.map(({ number }) => number)).size).toBe(somebody.length)
  })

  it('test_what_the_first_drawing_opened_meanwhile_is_no_growth', () => {
    const { drawn, grow } = growing(wide())
    const growth = grow(NO_GROWTH, [edges(drawn(3))[0]])

    expect(growthOver(growth, drawn(3))).toBe(growth)
    expect(growthOver(growth, drawn(4)).families.size).toBe(0)
  })

  describe('at its ceiling', () => {
    /** Four branches of two generations, seen last in the order 2, 3, 0, 1. */
    function fourBranches() {
      const { drawn, grow } = growing(wide())
      const roots = edges(drawn(3)).slice(0, 4)
      let growth = grow(NO_GROWTH, roots, 2)
      for (const at of [2, 3, 0, 1]) growth = withSeen(growth, [roots[at]])
      const tree = grownTree(drawn(3), growth)
      const left = (folded: TreeGrowth) => roots.map((root) => folded.families.has(root))
      return { drawn, roots, growth, tree, left, grow, all: grownPlaces(tree, growth) }
    }

    it('test_nothing_folds_until_it_is_reached', () => {
      const { growth, tree, all } = fourBranches()

      expect(foldedGrowth(growth, tree, all)).toBe(growth)
    })

    it('test_the_branch_unseen_for_the_longest_goes_back_to_its_note', () => {
      const { growth, tree, all, left, drawn, roots } = fourBranches()
      const folded = foldedGrowth(growth, tree, all - 1)

      expect(left(folded)).toEqual([true, true, false, true])
      const now = grownTree(drawn(3), folded)
      expect(edges(now)).toContain(roots[2])
      expect(grownPlaces(now, folded)).toBeLessThanOrEqual((all - 1) * 0.75)
    })

    it('test_what_is_near_the_view_stays_with_everything_below_it', () => {
      const { growth, tree, left, roots } = fourBranches()
      const isGrown = ({ kind, child }: FamilyTree['slots'][number]) =>
        kind === 'person' && growth.families.has(tree.slots[child]?.number)
      const high = tree.slots.filter(isGrown).at(-1)!
      const folded = foldedGrowth(withSeen(growth, [high.number]), tree, 1)
      let at = high.child
      while (tree.slots[at].generation > 3) at = tree.slots[at].child
      const own = roots.indexOf(tree.slots[at].number)

      expect(left(folded)).toEqual(roots.map((_, root) => root === own))
      expect(folded.families.has(tree.slots[high.child].number)).toBe(true)
    })

    it('test_a_branch_folds_as_high_as_somebody_still_looks_at_it', () => {
      const { drawn, grow } = growing(wide())
      const [root] = edges(drawn(3))
      const opened = grow(NO_GROWTH, [root], 3)
      const parents = opened.families.get(root)!.filter(({ kind }) => kind === 'person')
      const growth = withSeen(opened, [parents[0].number])
      const folded = foldedGrowth(growth, grownTree(drawn(3), growth), 1)

      // Whoever is in view keeps their parents: their note would open again at once.
      expect([...folded.families.keys()]).toEqual([root, parents[0].number])
    })

    it('test_of_two_branches_unseen_for_as_long_the_farthest_up_folds_first', () => {
      const { drawn, grow } = growing(wide())
      const [low, root] = edges(drawn(3))
      const opened = grow(grow(NO_GROWTH, [low]), [root], 3)
      const [seen, high] = opened.families.get(root)!.map(({ number }) => number)
      const growth = withSeen(opened, [seen])
      const tree = grownTree(drawn(3), growth)
      const folded = foldedGrowth(growth, tree, grownPlaces(tree, growth) - 1)

      expect(growth.families.has(high)).toBe(true)
      expect(folded.families.has(high)).toBe(false)
      expect(folded.families.has(low)).toBe(true)
    })

    it('test_all_of_it_in_view_folds_nothing', () => {
      const { growth, tree } = fourBranches()
      const all = tree.slots.map(({ number }) => number)

      expect(foldedGrowth(withSeen(growth, all), tree, 1).families).toEqual(growth.families)
    })

    it('test_a_branch_that_just_opened_does_not_fold', () => {
      const { growth, grow, drawn } = fourBranches()
      const [next] = edges(grownTree(drawn(3), growth)).slice(-1)
      const more = grow(withSeen(growth, []), [next])

      expect(foldedGrowth(more, grownTree(drawn(3), more), 1).families.has(next)).toBe(true)
    })
  })

  it('test_the_ceiling_is_reached_kept_and_folded_within_its_budget', () => {
    const { drawn, grow } = growing(
      syntheticTree({
        ...{ seed: 5, personCount: 35_000, depth: 24, spineLength: 280 },
        ...{ collapseRate: 0.2, siblingRate: 0, realShape: true, twoSurnames: true },
      })
    )
    const base = drawn(6)
    let [tree, growth] = [base, NO_GROWTH]
    while (grownPlaces(tree, growth) < MOST_GROWN_PLACES) {
      growth = grow(growth, edges(tree).slice(0, BRANCHES_PER_GROWTH), GENERATIONS_PER_GROWTH)
      tree = grownTree(base, growth)
    }
    const near = withSeen(growth, [tree.slots.at(-1)!.number])
    let folded!: TreeGrowth
    const { step } = cpuMsInTurns(5, () => ({
      step: () => {
        folded = foldedGrowth(near, grownTree(base, near))
        grownTree(base, folded)
      },
    }))

    console.info(
      `tree growth: at ${tree.slots.length} places a step takes ${step[0].toFixed(1)} ms`
    )
    expect(grownPlaces(tree, folded)).toBeLessThanOrEqual(0.76 * MOST_GROWN_PLACES)
    expect(step[0], step.join(', ')).toBeLessThan(CEILING_BUDGET_MS)
  })

  it('test_somebody_without_known_parents_has_nothing_to_grow', () => {
    const { drawn, grow } = growing(smallTree({ me: {} }))

    expect(grownTree(drawn(3), grow(NO_GROWTH, ['1']))).toEqual(drawn(3))
  })
})

/** On the page, between two moves of a finger. */
const CEILING_BUDGET_MS = 60
