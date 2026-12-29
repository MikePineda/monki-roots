import { buildTreeGraph, NO_PERSON, type TreeData, type TreeGraph } from '@monkiroots/shared'
import { syntheticTree } from '@monkiroots/shared/testing'
import { fictionalFamily } from '../../../testing/fictional-family'
import { annotateTree } from './annotated_tree'
import { DESCENDANT_STEPS, type DescendantViewer } from './descendant_viewer'
import { deviceOnlyPersons, graphWithDescendant, treeSeenByDescendant } from './descendant_tree'
import { DEVICE_VIEWER_ID, isDeviceOnly, relativeBetweenId } from './device_only_person'

/** The same tree as an import with those persons in it would give, indexed from scratch. */
function indexedAnew(tree: TreeData, seen: TreeGraph): TreeGraph {
  const added = seen.persons.length - tree.persons.length
  return buildTreeGraph({
    ...tree,
    persons: [...tree.persons, ...seen.persons.slice(-added)],
    parentLinks: [...tree.parentLinks, ...seen.tree.parentLinks.slice(-added)],
  })
}

const groups = ({ offsets, values }: TreeGraph['childrenOf']) =>
  Array.from({ length: offsets.length - 1 }, (_, owner) =>
    Array.from(values.subarray(offsets[owner], offsets[owner + 1]))
  )

describe('the tree as somebody it does not have sees it', () => {
  const family = fictionalFamily()
  const graph = buildTreeGraph(family)
  const seenBy = (viewer: DescendantViewer) => graphWithDescendant(graph, viewer)
  const parentsOf = (seen: TreeGraph, id: string) => {
    const row = seen.indexById.get(id)!
    return [seen.fatherOf[row], seen.motherOf[row]].map((parent) =>
      parent === NO_PERSON ? null : seen.persons[parent].id
    )
  }

  it('test_a_child_of_a_man_has_him_as_the_father_and_nobody_as_the_mother', () => {
    const seen = seenBy({ personId: 'dad', steps: 1 })

    expect(seen.persons).toHaveLength(graph.persons.length + 1)
    expect(parentsOf(seen, DEVICE_VIEWER_ID)).toEqual(['dad', null])
  })

  it('test_a_child_of_a_woman_has_her_as_the_mother', () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'mum')!.gender = 'female'

    const seen = graphWithDescendant(buildTreeGraph(tree), { personId: 'mum', steps: 1 })

    expect(parentsOf(seen, DEVICE_VIEWER_ID)).toEqual([null, 'mum'])
  })

  it('test_each_step_more_puts_one_relative_between_the_viewer_and_the_ancestor', () => {
    const seen = seenBy({ personId: 'grandpa', steps: 3 })

    expect(seen.persons.slice(-3).map(({ id }) => id)).toEqual([
      DEVICE_VIEWER_ID,
      relativeBetweenId(1),
      relativeBetweenId(2),
    ])
    expect(parentsOf(seen, DEVICE_VIEWER_ID)).toEqual([relativeBetweenId(1), null])
    expect(parentsOf(seen, relativeBetweenId(1))).toEqual([relativeBetweenId(2), null])
    expect(parentsOf(seen, relativeBetweenId(2))).toEqual(['grandpa', null])
  })

  it('test_all_that_is_known_of_a_device_only_person_is_where_they_stand', () => {
    for (const person of deviceOnlyPersons({ personId: 'dad', steps: 3 })) {
      expect(isDeviceOnly(person.id)).toBe(true)
      expect(person).toEqual({
        ...{ id: person.id, givenName: '', surname: '', displayName: '', gender: 'unknown' },
        ...{ living: true, birth: null, death: null, sourceCount: null },
      })
    }
  })

  it('test_the_tree_itself_is_left_as_it_was', () => {
    const plain = () =>
      structuredClone({
        ...{ father: [...graph.fatherOf], mother: [...graph.motherOf] },
        ...{ order: [...graph.topologicalOrder], children: groups(graph.childrenOf) },
        ...{ partners: groups(graph.partnersOf), persons: graph.persons },
        ...{ links: graph.tree.parentLinks, ids: [...graph.indexById] },
      })
    const before = plain()

    seenBy({ personId: 'grandpa', steps: 3 })

    expect(plain()).toEqual(before)
  })

  it('test_an_ancestor_the_tree_does_not_have_is_an_unknown_person', () => {
    expect(() => seenBy({ personId: 'stranger', steps: 1 })).toThrow(
      expect.objectContaining({ code: 'E_UNKNOWN_PERSON' })
    )
  })

  it('test_a_tree_that_has_a_reserved_id_takes_no_device_only_person', () => {
    const odd = fictionalFamily()
    odd.persons.push({ ...odd.persons[0], id: relativeBetweenId(1) })

    expect(() => graphWithDescendant(buildTreeGraph(odd), { personId: 'dad', steps: 2 })).toThrow(
      expect.objectContaining({ code: 'E_DUPLICATE_PERSON' })
    )
    expect(() =>
      graphWithDescendant(buildTreeGraph(odd), { personId: 'dad', steps: 1 })
    ).not.toThrow()
  })

  describe.each([
    ['the invented family', family],
    ['a tree of 3,000 with repeated ancestors', syntheticTree({ personCount: 3000, depth: 40 })],
  ])('%s', (_, tree) => {
    const base = annotateTree(tree)
    const ancestors = [0, 1, 7, tree.persons.length - 1].map((at) => tree.persons[at].id)

    it.each(
      ancestors.flatMap((personId) => DESCENDANT_STEPS.map((steps) => ({ personId, steps })))
    )(
      'test_what_is_added_to_the_index_equals_an_index_made_from_scratch: $steps below $personId',
      (viewer) => {
        const seen = treeSeenByDescendant(base, viewer)
        const anew = indexedAnew(tree, seen.graph)

        expect(seen.graph.persons).toEqual(anew.persons)
        expect(seen.graph.tree.persons).toBe(seen.graph.persons)
        expect([...seen.graph.indexById]).toEqual([...anew.indexById])
        expect(seen.graph.fatherOf).toEqual(anew.fatherOf)
        expect(seen.graph.motherOf).toEqual(anew.motherOf)
        expect(groups(seen.graph.childrenOf)).toEqual(groups(anew.childrenOf))
        expect(groups(seen.graph.partnersOf)).toEqual(groups(anew.partnersOf))
        expect(seen.graph.tree.parentLinks).toEqual(anew.tree.parentLinks)
        expect(seen.graph.cycleWarnings).toEqual(anew.cycleWarnings)
      }
    )

    it('test_children_still_come_before_their_parents', () => {
      const { topologicalOrder, fatherOf, motherOf, persons } = treeSeenByDescendant(base, {
        ...{ personId: ancestors[2], steps: 3 },
      }).graph
      const placeOf = new Int32Array(persons.length).fill(-1)
      for (const [place, row] of topologicalOrder.entries()) placeOf[row] = place

      expect(new Set(topologicalOrder).size).toBe(persons.length)
      for (const row of persons.keys()) {
        for (const parent of [fatherOf[row], motherOf[row]]) {
          if (parent !== NO_PERSON) expect(placeOf[parent]).toBeGreaterThan(placeOf[row])
        }
      }
    })

    it('test_nobody_gets_another_year_or_another_reliability', () => {
      const seen = treeSeenByDescendant(base, { personId: ancestors[1], steps: 2 })
      const anew = annotateTree(indexedAnew(tree, seen.graph).tree)

      for (const person of seen.graph.persons) {
        expect(seen.yearOf(person)).toEqual(anew.yearOf(person))
        expect(seen.reliability.get(person.id) ?? 'unsourced').toBe(anew.reliability.get(person.id))
      }
      expect(seen.legendCutoffYear).toBe(base.legendCutoffYear)
    })
  })
})
