import type { TreeData } from '@monkiroots/shared'
import { cpuMsInTurns, smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { fictionalFamily } from '../../../testing/fictional-family'
import { annotateTree, type AnnotatedTree } from '../tree/annotated_tree'
import { ViewerPerspective } from '../tree/viewer_perspective'
import { AncestorHomes } from './ancestor_homes'
import {
  familyTree,
  familyTreeBranches,
  MOST_TREE_GENERATIONS,
  NO_ONE,
  type FamilyTree,
  type FamilyTreeAsks,
  type FamilyTreeBranchesAsks,
} from './family_tree'
import { generationsAbove } from './generations_above'
import { BRANCHES_PER_GROWTH, GENERATIONS_PER_GROWTH } from './tree_growth'
import { isPlaceNumber, placeAlong, placeOfSteps, stepsOf, withOpening } from './tree_opening'

function asked(data: TreeData, focusId = data.rootPersonId) {
  const tree = annotateTree(data)
  const { graph } = tree
  return [
    tree,
    new ViewerPerspective(graph, data.rootPersonId),
    generationsAbove(graph),
    new AncestorHomes(graph, graph.indexById.get(focusId)!),
  ] as const
}

function treeOf(data: TreeData, asks: Partial<FamilyTreeAsks> = {}): FamilyTree {
  return familyTree(...asked(data, asks.focusId), { generations: 3, open: [], ...asks })
}

const branchesOf = (data: TreeData, asks: Partial<FamilyTreeBranchesAsks>) =>
  familyTreeBranches(...asked(data, asks.focusId), { from: [], generations: 1, to: null, ...asks })

/** Where one more step along the line of an edge leads. */
function leadsOf({ slots, persons }: FamilyTree, edge = slots.findIndex(isEdge)): string {
  const { number, child } = slots[edge]
  return placeAlong(number, persons[slots[child].person].climb)
}
const isEdge = ({ kind }: FamilyTree['slots'][number]) => kind === 'more'

/** "2 dad", "5 unknown", "c founder at 8": each place above the focus and who is in it. */
const read = ({ slots, persons }: FamilyTree) =>
  slots.map(({ kind, number, person, home }) =>
    [number, persons[person]?.id ?? kind, ...(kind === 'reference' ? [`at ${home}`] : [])].join(' ')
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

  it('test_somebody_on_two_branches_is_drawn_once_and_the_other_place_refers_to_it', () => {
    const drawn = treeOf(fictionalFamily(), { generations: 12 })

    expect(read(drawn)).toEqual([
      ...['1 root', '2 dad', '3 mum', '4 grandpa', '5 grandma', '6 mumsDad', '7 unknown'],
      ...['8 founder', '9 unknown', '5 end', 'c founder at 8', 'd unknown'],
      // Only the full one has anybody above.
      ...['10 undated', '11 unknown', '20 myth', '21 unknown', '20 end'],
    ])
    expect(drawn.persons.filter(({ id }) => id === 'founder')).toHaveLength(1)
  })

  it('test_an_edge_leads_one_step_along_the_longest_line_and_not_beyond_its_end', () => {
    const family = smallTree({
      root: { father: 'dad', mother: 'mum' },
      dad: { father: 'short' },
      mum: { father: 'm1', mother: 'long' },
      long: { mother: 'l1' },
      l1: { mother: 'l2' },
    })
    const drawn = treeOf(family, { generations: 1 })
    const edges = [...drawn.slots.keys()].filter((at) => isEdge(drawn.slots[at]))
    const leads = edges.map((edge) => leadsOf(drawn, edge))

    // The parents of `l1` are the last who are known: `l2` has nobody above.
    expect(leads.map(stepsOf)).toEqual(['0', '111'])
    expect(read(treeOf(family, { generations: 1, open: [leads[1]] }))).toEqual([
      ...['1 root', '2 dad', '3 mum', '2 more', '6 m1', '7 long', '6 end'],
      ...['e unknown', 'f l1', '1e unknown', '1f l2', '1f end'],
    ])
  })

  it('test_a_line_that_goes_on_at_another_place_ends_at_the_way_there', () => {
    const family = smallTree({
      root: { father: 'dad', mother: 'mum' },
      dad: { father: 'both' },
      mum: { father: 'aunt' },
      aunt: { father: 'far' },
      far: { father: 'both' },
      both: { father: 'b1' },
      b1: { father: 'b2' },
    })
    const drawn = treeOf(family, { generations: 1 })
    const leads = leadsOf(drawn, drawn.slots.map(isEdge).lastIndexOf(true))

    expect(stepsOf(leads)).toBe('100')
    expect(read(treeOf(family, { generations: 1, open: [leads] }))).toContain('18 both at 4')
  })

  it('test_a_step_along_a_line_leaves_the_branches_beside_it_closed', () => {
    const tree = syntheticTree({ seed: 3, personCount: 3000, depth: 12, collapseRate: 0 })
    const before = treeOf(tree, { generations: 3 })
    const { slots } = treeOf(tree, { generations: 3, open: [leadsOf(before)] })
    const above = new Map<number, number>()
    for (const { kind, generation } of slots) {
      if (kind !== 'person' || generation <= 3) continue
      above.set(generation, (above.get(generation) ?? 0) + 1)
    }

    expect(above.size).toBeGreaterThan(5)
    expect(Math.max(...above.values())).toBeLessThanOrEqual(2)
    expect(slots.filter(({ kind }) => kind === 'more').length).toBeGreaterThan(8)
  })

  it('test_ten_steps_climb_a_hundred_generations', () => {
    const line = longLine(150)
    let open: string[] = []
    for (let step = 1; step <= 10; step++) {
      const drawn = treeOf(line, { open })
      expect(drawn.slots.at(-1)).toMatchObject({ kind: 'more', generation: 4 + 10 * (step - 1) })
      open = withOpening(open, leadsOf(drawn))
      expect([open.length, isPlaceNumber(open[0])]).toEqual([1, true])
    }
    const { slots, persons } = treeOf(line, { open })
    expect(persons.at(-1)).toMatchObject({ id: 'p103', above: 47 })
    expect(slots.at(-1)).toMatchObject({ kind: 'more', generation: 104 })
  })

  it('test_a_place_opened_far_up_shows_the_line_that_leads_to_it', () => {
    const steps = '0'.repeat(270)
    const { slots, persons } = treeOf(longLine(300), { open: [placeOfSteps(steps)] })
    const known = slots.filter(({ kind }) => kind === 'person')

    expect(known).toHaveLength(270 + 1 + 1)
    expect(persons.at(-1)).toMatchObject({ id: 'p271', above: 29 })
    // Father and gap in each generation, and the edge.
    expect(slots).toHaveLength(1 + 2 * 271 + 1)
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

  describe('what grows on top of it', () => {
    /** "8 founder": the parents of each place that was asked for. */
    const grown = ({ families, persons }: ReturnType<typeof branchesOf>) =>
      Object.fromEntries(
        families.map(({ child, parents }) => [
          child,
          parents.map(({ kind, number, person, home }) =>
            [number, persons[person]?.id ?? kind, ...(home ? [`at ${home}`] : [])].join(' ')
          ),
        ])
      )

    it('test_the_next_generations_above_a_place_come_without_what_is_below', () => {
      const branches = branchesOf(fictionalFamily(), { from: ['4', '6'], generations: 2 })

      expect(grown(branches)).toEqual({
        4: ['8 founder', '9 unknown'],
        8: ['10 undated', '11 unknown'],
        6: ['c founder at 8', 'd unknown'],
      })
      expect(branches.persons.map(({ id }) => id)).toEqual(['founder', 'undated'])
    })

    it('test_nothing_grows_from_a_gap_from_a_reference_or_from_the_end_of_a_line', () => {
      const from = ['7', 'c', '18', '5', '20', 'ffff']

      expect(branchesOf(fictionalFamily(), { from, generations: 2 }).families).toEqual([])
    })

    it('test_the_way_to_somebody_has_everybody_on_it_with_the_other_parent_of_each', () => {
      const branches = branchesOf(fictionalFamily(), { to: '10' })

      expect(grown(branches)).toEqual({
        1: ['2 dad', '3 mum'],
        2: ['4 grandpa', '5 grandma'],
        4: ['8 founder', '9 unknown'],
        8: ['10 undated', '11 unknown'],
      })
    })
  })

  describe('in a tree of 35,000 persons and 280 generations', () => {
    let tree: AnnotatedTree
    beforeAll(() => {
      tree = annotateTree(
        syntheticTree({
          ...{ seed: 5, personCount: 35_000, depth: 24, spineLength: 280 },
          ...{ collapseRate: 0.2, siblingRate: 0, realShape: true, twoSurnames: true },
        })
      )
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
        const from = (focusId: string) =>
          familyTree(
            ...([fresh, viewer, above] as const),
            new AncestorHomes(fresh.graph, graph.indexById.get(focusId)!),
            { generations: 6, open: [] }
          )
        return {
          first: () => {
            above = generationsAbove(fresh.graph)
            from(viewerId)
          },
          again: () => from(other),
        }
      })

      console.info(`family tree: first ${first[0].toFixed(1)} ms, again ${again[0].toFixed(1)} ms`)
      expect(first[0], first.join(', ')).toBeLessThan(FIRST_BUDGET_MS)
      expect(again[0], again.join(', ')).toBeLessThan(AGAIN_BUDGET_MS)
    })

    it('test_the_deepest_setting_and_one_generation_less_stay_within_their_budget', () => {
      const [{ graph }, viewerId] = [tree, tree.graph.tree.rootPersonId]
      const [above, viewer] = [generationsAbove(graph), new ViewerPerspective(graph, viewerId)]
      let drawn!: FamilyTree
      const ask = (generations: number) => {
        const homes = new AncestorHomes(graph, graph.indexById.get(viewerId)!)
        drawn = familyTree(tree, viewer, above, homes, { generations, open: [] })
      }
      const { less, most } = cpuMsInTurns(5, () => ({
        less: () => ask(MOST_TREE_GENERATIONS - 1),
        most: () => ask(MOST_TREE_GENERATIONS),
      }))

      console.info(`family tree: 11 up ${less[0].toFixed(1)} ms, 12 up ${most[0].toFixed(1)} ms`)
      const count = (kind: string) => drawn.slots.filter((place) => place.kind === kind).length
      // Each person once: by their paths there would be 8,191 places.
      expect(count('person')).toBe(new Set(drawn.persons).size)
      expect(count('person')).toBeLessThan(3500)
      expect(count('reference')).toBeGreaterThan(500)
      expect(most[0], most.join(', ')).toBeLessThan(DEEPEST_BUDGET_MS)
      expect(less[0], less.join(', ')).toBeLessThan(DEEPEST_BUDGET_MS)
    })

    it('test_a_line_opened_250_generations_up_lays_out_the_line_and_not_the_tree', () => {
      const { graph } = tree
      const [focus, above] = [
        graph.indexById.get(graph.tree.rootPersonId)!,
        generationsAbove(graph),
      ]
      const viewer = new ViewerPerspective(graph, graph.tree.rootPersonId)
      const open = [placeOfSteps(farthest(tree).slice(0, 250))]
      let drawn!: FamilyTree
      const { deep } = cpuMsInTurns(5, () => ({
        deep: () => {
          const homes = new AncestorHomes(graph, focus)
          drawn = familyTree(tree, viewer, above, homes, { generations: 4, open })
        },
      }))

      console.info(`family tree: 250 up ${deep[0].toFixed(1)} ms, ${drawn.slots.length} places`)
      expect(drawn.slots.at(-1)!.generation).toBeGreaterThan(250)
      expect(drawn.slots.length).toBeLessThan(1000)
      expect(deep[0], deep.join(', ')).toBeLessThan(DEEP_BUDGET_MS)
    })

    it('test_a_step_of_growth_stays_within_its_budget_wherever_it_is', () => {
      const { graph } = tree
      const [focus, above] = [
        graph.indexById.get(graph.tree.rootPersonId)!,
        generationsAbove(graph),
      ]
      const viewer = new ViewerPerspective(graph, graph.tree.rootPersonId)
      const homes = new AncestorHomes(graph, focus)
      const drawn = familyTree(tree, viewer, above, homes, { generations: 12, open: [] })
      const from = drawn.slots.filter(isEdge).map(({ number }) => number)
      const [wide, high] = [
        from.slice(0, BRANCHES_PER_GROWTH),
        [placeOfSteps(farthest(tree).slice(0, 240))],
      ]
      let families = 0
      const step = (from: string[], to: string | null = null) => {
        const asks = { from, generations: GENERATIONS_PER_GROWTH, to }
        families = familyTreeBranches(tree, viewer, above, homes, asks).families.length
      }
      const { grow, climb, travel } = cpuMsInTurns(5, () => ({
        travel: () => step([], placeOfSteps(farthest(tree))),
        climb: () => step(high),
        grow: () => step(wide),
      }))

      console.info(
        `tree growth: ${[grow, climb, travel].map(([ms]) => ms.toFixed(1)).join(', ')} ms`
      )
      expect(wide).toHaveLength(BRANCHES_PER_GROWTH)
      expect(families).toBeGreaterThan(BRANCHES_PER_GROWTH)
      for (const rounds of [grow, climb, travel]) {
        expect(rounds[0], rounds.join(', ')).toBeLessThan(GROWTH_BUDGET_MS)
      }
    })

    it('test_the_drawing_is_bounded_by_the_persons_and_never_by_the_paths_to_them', () => {
      const { graph } = tree
      const homes = new AncestorHomes(graph, graph.indexById.get(graph.tree.rootPersonId)!)
      const paths = Array.from<number>({ length: graph.persons.length }).fill(0)
      paths[homes.focus] = 1
      let [persons, places, references] = [0, 0, 0]
      for (const row of graph.topologicalOrder) {
        const steps = homes.stepsTo(row)
        if (steps === null) continue
        persons++
        places += paths[row]
        for (const [step, parents] of [graph.fatherOf, graph.motherOf].entries()) {
          if (parents[row] < 0) continue
          paths[parents[row]] += paths[row]
          if (!homes.isHome(row, step as 0 | 1)) references++
        }
      }

      console.info(`whole tree: ${places} paths, ${persons} persons, ${references} references`)
      expect(places).toBeGreaterThan(10_000_000)
      expect(persons).toBeLessThanOrEqual(graph.persons.length)
      expect(references).toBeLessThan(persons)
    })
  })
})

/** The way to whoever is drawn farthest up. */
function farthest({ graph }: AnnotatedTree): string {
  const homes = new AncestorHomes(graph, graph.indexById.get(graph.tree.rootPersonId)!)
  let longest = ''
  for (const row of graph.persons.keys()) {
    const steps = homes.stepsTo(row) ?? ''
    if (steps.length > longest.length) longest = steps
  }
  return longest
}

/** Processor time in the worker. CI is about three times slower than a laptop. */
const FIRST_BUDGET_MS = 150
const AGAIN_BUDGET_MS = 40
const DEEP_BUDGET_MS = 60
const DEEPEST_BUDGET_MS = 250
const GROWTH_BUDGET_MS = 25
