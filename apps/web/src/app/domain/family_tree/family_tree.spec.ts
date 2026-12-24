import type { TreeData } from '@monkiroots/shared'
import { cpuMsInTurns, smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { fictionalFamily } from '../../../testing/fictional-family'
import { annotateTree, type AnnotatedTree } from '../tree/annotated_tree'
import { ViewerPerspective } from '../tree/viewer_perspective'
import {
  familyTree,
  GENERATIONS_PER_OPENING,
  NO_ONE,
  type FamilyTree,
  type FamilyTreeAsks,
} from './family_tree'
import { generationsAbove } from './generations_above'
import { placeOfSteps, stepsOf, withOpening } from './tree_opening'

function treeOf(data: TreeData, asks: Partial<FamilyTreeAsks> = {}): FamilyTree {
  const tree = annotateTree(data)
  return familyTree(
    tree,
    new ViewerPerspective(tree.graph, data.rootPersonId),
    generationsAbove(tree.graph),
    { focusId: data.rootPersonId, generations: 3, open: [], ...asks }
  )
}

/** "2 dad", "5 unknown": each place above the focus and who is in it. */
const read = ({ slots, persons }: FamilyTree) =>
  slots.map(
    ({ kind, number, person }) => `${number} ${kind === 'person' ? persons[person].id : kind}`
  )

/** One father after another. */
function longLine(generations: number): TreeData {
  return smallTree(
    Object.fromEntries(
      Array.from({ length: generations }, (_, at) => [`p${at}`, { father: `p${at + 1}` }])
    )
  )
}

describe('the family tree around somebody', () => {
  it('test_each_ancestor_stands_in_their_place_and_a_gap_says_so', () => {
    expect(read(treeOf(fictionalFamily(), { generations: 2 }))).toEqual([
      ...['1 root', '2 dad', '3 mum', '4 grandpa', '5 grandma', '6 mumsDad', '7 unknown'],
      ...['4 more', '5 end', '6 more'],
    ])
  })

  it('test_the_edge_says_how_many_generations_are_known_beyond_it', () => {
    const { slots, persons } = treeOf(fictionalFamily(), { generations: 1 })
    const edges = slots
      .filter(({ kind }) => kind === 'more')
      .map(({ child }) => persons[slots[child].person])

    expect(edges.map(({ id, above }) => [id, above])).toEqual([
      ['dad', 4],
      ['mum', 4],
    ])
  })

  it('test_somebody_on_two_branches_is_drawn_on_both', () => {
    const { slots, persons } = treeOf(fictionalFamily())
    const founder = persons.findIndex(({ id }) => id === 'founder')

    expect(persons.filter(({ id }) => id === 'founder')).toHaveLength(1)
    expect(slots.filter(({ person }) => person === founder).map(({ number }) => number)).toEqual([
      ...['8', 'c'],
    ])
  })

  it('test_an_opened_place_shows_what_is_above_it_and_leaves_the_rest', () => {
    const drawn = treeOf(longLine(20), { generations: 2, open: [placeOfSteps('00')] })
    const persons = drawn.slots.filter(({ kind }) => kind === 'person')

    expect(persons).toHaveLength(1 + 2 + GENERATIONS_PER_OPENING)
    expect(drawn.slots.at(-1)).toMatchObject({ kind: 'more' })
  })

  it('test_a_place_opened_far_up_shows_the_line_that_leads_to_it', () => {
    const steps = '0'.repeat(270)
    const { slots, persons } = treeOf(longLine(300), { open: [placeOfSteps(steps)] })
    const known = slots.filter(({ kind }) => kind === 'person')

    expect(known).toHaveLength(270 + GENERATIONS_PER_OPENING + 1)
    expect(persons.at(-1)).toMatchObject({ id: 'p273', above: 27 })
    // Father and gap in each generation, and the edge.
    expect(slots).toHaveLength(1 + 2 * 273 + 1)
  })

  it('test_a_place_that_nobody_fills_opens_nothing', () => {
    const open = ['7f', placeOfSteps('1'.repeat(400))]

    expect(treeOf(fictionalFamily(), { open })).toEqual(treeOf(fictionalFamily()))
  })

  it('test_partners_come_with_the_children_of_each_one', () => {
    const { partners, children, persons } = treeOf(fictionalFamily(), { focusId: 'dad' })
    const name = (person: number) => persons[person]?.id

    expect(partners.map(({ person, hadChildren }) => [name(person), hadChildren])).toEqual([
      ['mum', true],
      ['other', true],
    ])
    expect(children.map(({ person, partner }) => [name(person), partner])).toEqual([
      ['brother', 0],
      // Living, so nothing says when she was born.
      ['root', 0],
      ['halfSister', 1],
    ])
  })

  it('test_a_child_whose_other_parent_is_unknown_has_no_partner_beside', () => {
    const drawn = treeOf(smallTree({ me: {}, kid: { mother: 'me' } }), { focusId: 'me' })

    expect(drawn.partners).toEqual([])
    expect(drawn.children).toEqual([{ person: 1, partner: NO_ONE }])
  })

  it('test_other_sets_of_parents_are_counted_and_the_preferred_ones_drawn', () => {
    const { persons, slots } = treeOf(fictionalFamily())

    expect(persons[slots[0].person]).toMatchObject({ id: 'root', otherParents: 1 })
    expect(persons.filter(({ otherParents }) => otherParents > 0)).toHaveLength(1)
  })

  it('test_what_somebody_is_to_the_viewer_does_not_depend_on_the_focus', () => {
    const { persons } = treeOf(fictionalFamily(), { focusId: 'grandpa' })

    expect(persons.find(({ id }) => id === 'grandpa')?.kinship.label.es).toBe('abuelo')
    expect(persons.find(({ id }) => id === 'founder')?.kinship.label.es).toBe('bisabuelo')
  })

  it('test_the_generations_above_everybody_are_those_of_the_longest_line', () => {
    const tree = annotateTree(syntheticTree({ seed: 3, personCount: 400, collapseRate: 0.3 }))
    const { fatherOf, motherOf } = tree.graph
    const above = generationsAbove(tree.graph)
    const slow = (row: number): number =>
      row === -1 ? -1 : 1 + Math.max(slow(fatherOf[row]), slow(motherOf[row]))

    expect([...above]).toEqual(Array.from(above, (_, row) => slow(row)))
    expect(Math.max(...above)).toBeGreaterThan(5)
  })

  describe('in a tree of 35,000 persons and 280 generations', () => {
    let tree: AnnotatedTree
    let line: string
    beforeAll(() => {
      tree = annotateTree(
        syntheticTree({
          ...{ seed: 5, personCount: 35_000, depth: 24, spineLength: 280 },
          ...{ collapseRate: 0.2, siblingRate: 0, realShape: true, twoSurnames: true },
        })
      )
      const { graph } = tree
      const above = generationsAbove(graph)
      line = ''
      for (let row = graph.indexById.get(graph.tree.rootPersonId)!; above[row] > 0;) {
        const [father, mother] = [graph.fatherOf[row], graph.motherOf[row]]
        const byFather = father !== -1 && above[father] === above[row] - 1
        line += byFather ? '0' : '1'
        row = byFather ? father : mother
      }
    })

    it('test_opening_the_view_and_another_focus_stay_within_their_budgets', () => {
      const { graph } = tree
      const viewerId = graph.tree.rootPersonId
      const other = graph.persons[3000].id
      const { first, again } = cpuMsInTurns(5, () => {
        const viewer = new ViewerPerspective(graph, viewerId)
        // Another object, so that nothing kept for the graph makes the first time cheap.
        const fresh = { ...tree, graph: { ...graph } }
        let above: Int32Array
        return {
          first: () => {
            above = generationsAbove(fresh.graph)
            familyTree(fresh, viewer, above, { focusId: viewerId, generations: 7, open: [] })
          },
          again: () =>
            familyTree(fresh, viewer, above, { focusId: other, generations: 7, open: [] }),
        }
      })

      console.info(`family tree: first ${first[0].toFixed(1)} ms, again ${again[0].toFixed(1)} ms`)
      expect(first[0], first.join(', ')).toBeLessThan(FIRST_BUDGET_MS)
      expect(again[0], again.join(', ')).toBeLessThan(AGAIN_BUDGET_MS)
    })

    it('test_a_line_opened_270_generations_up_lays_out_the_line_and_not_the_tree', () => {
      const { graph } = tree
      const viewerId = graph.tree.rootPersonId
      const above = generationsAbove(graph)
      const viewer = new ViewerPerspective(graph, viewerId)
      const place = placeOfSteps(line.slice(0, 270))
      expect(line.length).toBeGreaterThanOrEqual(270 + GENERATIONS_PER_OPENING)
      expect(stepsOf(place)).toHaveLength(270)
      const asks = { focusId: viewerId, generations: 4, open: withOpening([], place) }
      let drawn!: FamilyTree
      const { deep } = cpuMsInTurns(5, () => ({
        deep: () => (drawn = familyTree(tree, viewer, above, asks)),
      }))

      console.info(`family tree: 270 up ${deep[0].toFixed(1)} ms, ${drawn.slots.length} places`)
      expect(drawn.slots.at(-1)!.generation).toBeGreaterThan(270)
      expect(drawn.slots.length).toBeLessThan(1000)
      expect(deep[0], deep.join(', ')).toBeLessThan(DEEP_BUDGET_MS)
    })
  })
})

/** Processor time in the worker. CI is about three times slower than a laptop. */
const FIRST_BUDGET_MS = 150
const AGAIN_BUDGET_MS = 40
const DEEP_BUDGET_MS = 60
