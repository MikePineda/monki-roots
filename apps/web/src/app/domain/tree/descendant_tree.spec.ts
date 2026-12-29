import {
  buildTreeGraph,
  isRecorded,
  NO_PERSON,
  type TreeData,
  type TreeGraph,
} from '@monkiroots/shared'
import { syntheticTree } from '@monkiroots/shared/testing'
import { fictionalFamily } from '../../../testing/fictional-family'
import { annotateTree } from './annotated_tree'
import { below } from '../../../testing/descendants-of'
import { DESCENDANT_STEPS, linesTo } from './descendant_line'
import type { DescendantViewer } from './descendant_viewer'
import { deviceOnlyPersons, graphWithDescendant, treeSeenByDescendant } from './descendant_tree'
import { DEVICE_VIEWER_ID, isDeviceOnly, relativeBetweenId } from './device_only_person'

/** The same tree as an import with those persons in it would give, indexed from scratch. */
function indexedAnew(tree: TreeData, seen: TreeGraph): TreeGraph {
  return buildTreeGraph({
    ...tree,
    persons: [...tree.persons, ...seen.persons.slice(tree.persons.length)],
    parentLinks: [...tree.parentLinks, ...seen.tree.parentLinks.slice(tree.parentLinks.length)],
  })
}

/** Somebody who has a child with that person, when there is one. */
function coParentOf(tree: TreeData, personId: string): string | null {
  const followed = buildTreeGraph(tree)
  const row = followed.indexById.get(personId)!
  for (const [child, father] of followed.fatherOf.entries()) {
    const mother = followed.motherOf[child]
    if (father === row && mother !== NO_PERSON) return followed.persons[mother].id
    if (mother === row && father !== NO_PERSON) return followed.persons[father].id
  }
  return null
}

const groups = ({ offsets, values }: TreeGraph['childrenOf']) =>
  Array.from({ length: offsets.length - 1 }, (_, owner) =>
    Array.from(values.subarray(offsets[owner], offsets[owner + 1]))
  )

describe('the tree as somebody it does not have sees it', () => {
  const family = fictionalFamily()
  const graph = buildTreeGraph(family)
  const seenBy = (viewer: DescendantViewer) => graphWithDescendant(graph, viewer)
  const childIdsOf = (seen: TreeGraph, id: string) =>
    groups(seen.childrenOf)[seen.indexById.get(id)!].map((row) => seen.persons[row].id)
  const parentsOf = (seen: TreeGraph, id: string) => {
    const row = seen.indexById.get(id)!
    return [seen.fatherOf[row], seen.motherOf[row]].map((parent) =>
      parent === NO_PERSON ? null : seen.persons[parent].id
    )
  }

  it('test_a_child_of_a_man_has_him_as_the_father_and_nobody_as_the_mother', () => {
    const seen = seenBy(below('dad', 1))

    expect(seen.persons).toHaveLength(graph.persons.length + 1)
    expect(parentsOf(seen, DEVICE_VIEWER_ID)).toEqual(['dad', null])
  })

  it('test_a_child_of_a_woman_has_her_as_the_mother_whatever_the_viewer_said', () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'mum')!.gender = 'female'

    const seen = graphWithDescendant(buildTreeGraph(tree), below('mum', 1))

    expect(parentsOf(seen, DEVICE_VIEWER_ID)).toEqual([null, 'mum'])
  })

  it.each(['mother', 'father'] as const)(
    'test_somebody_whose_gender_the_tree_does_not_know_is_the_%s_the_viewer_said',
    (said) => {
      const tree = fictionalFamily()
      tree.persons.find(({ id }) => id === 'dad')!.gender = 'unknown'
      const viewer = { personId: 'dad', line: [said], partnerId: null }

      const seen = graphWithDescendant(buildTreeGraph(tree), viewer)

      expect(parentsOf(seen, DEVICE_VIEWER_ID)).toEqual(
        said === 'father' ? ['dad', null] : [null, 'dad']
      )
    }
  )

  it('test_each_relative_in_between_stands_where_the_viewer_said_and_nowhere_else', () => {
    const line = ['mother', 'father', 'father'] as const
    const seen = seenBy({ personId: 'grandpa', line, partnerId: null })

    expect(seen.persons.slice(-3).map(({ id }) => id)).toEqual([
      DEVICE_VIEWER_ID,
      relativeBetweenId(1),
      relativeBetweenId(2),
    ])
    // My mother's father's father: the mother's place, then the father's, then the father's.
    expect(parentsOf(seen, DEVICE_VIEWER_ID)).toEqual([null, relativeBetweenId(1)])
    expect(parentsOf(seen, relativeBetweenId(1))).toEqual([relativeBetweenId(2), null])
    expect(parentsOf(seen, relativeBetweenId(2))).toEqual(['grandpa', null])
    expect(seen.tree.parentLinks.slice(-3).map(({ role }) => role)).toEqual([...line])
  })

  it.each(linesTo('male', 3).concat(linesTo('male', 2)))(
    'test_no_step_of_the_way_up_is_put_in_the_fathers_place_by_default: %j',
    (...line) => {
      const seen = seenBy({ personId: 'grandpa', line, partnerId: null })
      const ids = [DEVICE_VIEWER_ID, relativeBetweenId(1), relativeBetweenId(2)]

      for (const [at, step] of line.slice(0, -1).entries()) {
        const [father, mother] = parentsOf(seen, ids[at])
        expect(step === 'mother' ? father : mother).toBeNull()
        expect(step === 'mother' ? mother : father).toBe(ids[at + 1])
      }
    }
  )

  it('test_the_partner_of_the_ancestor_is_the_other_parent_of_the_same_child', () => {
    // `dad` and `mum` are a couple and have children; `grandpa` and `grandma` have a child and no couple record.
    expect(parentsOf(seenBy(below('dad', 1, 'mum')), DEVICE_VIEWER_ID)).toEqual(['dad', 'mum'])
    const seen = seenBy({ personId: 'grandma', line: ['father', 'mother'], partnerId: 'grandpa' })

    expect(parentsOf(seen, DEVICE_VIEWER_ID)).toEqual([relativeBetweenId(1), null])
    expect(parentsOf(seen, relativeBetweenId(1))).toEqual(['grandpa', 'grandma'])
    expect(childIdsOf(seen, 'grandpa')).toContain(relativeBetweenId(1))
    expect(childIdsOf(seen, 'grandma')).toContain(relativeBetweenId(1))
  })

  it.each(['founder', 'stranger', 'dad', DEVICE_VIEWER_ID])(
    'test_a_partner_the_tree_does_not_have_beside_the_ancestor_is_nobody: %s',
    (partnerId) => {
      const seen = seenBy(below('dad', 2, partnerId))

      expect(parentsOf(seen, relativeBetweenId(1))).toEqual(['dad', null])
      expect(seen.tree.parentLinks).toHaveLength(graph.tree.parentLinks.length + 2)
    }
  )

  it('test_whoever_is_added_is_no_record_of_the_tree', () => {
    const seen = seenBy(below('grandpa', 3))

    expect(seen.recordedPersons).toBe(graph.persons.length)
    expect(seen.persons.map((_, row) => isRecorded(seen, row)).filter((is) => !is)).toHaveLength(3)
    expect(graph.recordedPersons).toBe(graph.persons.length)
  })

  it('test_all_that_is_known_of_a_device_only_person_is_where_they_stand', () => {
    const [viewer, ...between] = deviceOnlyPersons({ line: ['mother', 'father', 'mother'] })
    const blank = {
      ...{ givenName: '', surname: '', displayName: '' },
      ...{ living: true, birth: null, death: null, sourceCount: null },
    }

    expect(viewer).toEqual({ ...blank, id: DEVICE_VIEWER_ID, gender: 'unknown' })
    // A mother is a woman and a father a man: it is what the viewer said of them.
    expect(between).toEqual([
      { ...blank, id: relativeBetweenId(1), gender: 'female' },
      { ...blank, id: relativeBetweenId(2), gender: 'male' },
    ])
    expect([viewer, ...between].every(({ id }) => isDeviceOnly(id))).toBe(true)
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

    seenBy(below('grandpa', 3, 'grandma'))

    expect(plain()).toEqual(before)
  })

  it('test_an_ancestor_the_tree_does_not_have_is_an_unknown_person', () => {
    expect(() => seenBy(below('stranger', 1))).toThrow(
      expect.objectContaining({ code: 'E_UNKNOWN_PERSON' })
    )
  })

  it('test_a_tree_that_has_a_reserved_id_takes_no_device_only_person', () => {
    const odd = fictionalFamily()
    odd.persons.push({ ...odd.persons[0], id: relativeBetweenId(1) })

    expect(() => graphWithDescendant(buildTreeGraph(odd), below('dad', 2))).toThrow(
      expect.objectContaining({ code: 'E_DUPLICATE_PERSON' })
    )
    expect(() => graphWithDescendant(buildTreeGraph(odd), below('dad', 1))).not.toThrow()
  })

  describe.each([
    ['the invented family', family],
    ['a tree of 3,000 with repeated ancestors', syntheticTree({ personCount: 3000, depth: 40 })],
  ])('%s', (_, tree) => {
    const base = annotateTree(tree)
    const ancestors = [0, 1, 7, tree.persons.length - 1].map((at) => tree.persons[at].id)

    it.each(
      ancestors.flatMap((personId) =>
        DESCENDANT_STEPS.flatMap((steps) =>
          [null, coParentOf(tree, personId)].map((partnerId) => ({ personId, steps, partnerId }))
        )
      )
    )(
      'test_what_is_added_to_the_index_equals_an_index_made_from_scratch: $steps below $personId and $partnerId',
      ({ personId, steps, partnerId }) => {
        const seen = treeSeenByDescendant(base, below(personId, steps, partnerId))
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
      const viewer = below(ancestors[2], 3, coParentOf(tree, ancestors[2]))
      const { topologicalOrder, fatherOf, motherOf, persons } = treeSeenByDescendant(
        base,
        viewer
      ).graph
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
      const seen = treeSeenByDescendant(base, below(ancestors[1], 2))
      const anew = annotateTree(indexedAnew(tree, seen.graph).tree)

      for (const person of seen.graph.persons) {
        expect(seen.yearOf(person)).toEqual(anew.yearOf(person))
        expect(seen.reliability.get(person.id) ?? 'unsourced').toBe(anew.reliability.get(person.id))
      }
      expect(seen.legendCutoffYear).toBe(base.legendCutoffYear)
    })
  })
})
