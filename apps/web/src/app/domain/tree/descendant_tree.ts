import {
  DuplicatePersonError,
  NO_PERSON,
  personIndex,
  type GroupedIndexes,
  type ParentLink,
  type Person,
  type TreeGraph,
} from '@monkiroots/shared'
import type { AnnotatedTree } from './annotated_tree'
import type { DescendantViewer } from './descendant_viewer'
import { DEVICE_VIEWER_ID, relativeBetweenId, type StepsBetween } from './device_only_person'

/**
 * The tree as somebody it does not have sees it: the same persons at the same positions,
 * and after them "you" and the relatives between you and your ancestor in it. Nothing of
 * the tree is read again: the arrays are copied with room for one to three more, and what
 * was worked out for each person stays as it was, because the new ones have no name, no
 * date and no source, and are below everybody.
 *
 * Throws `UnknownPersonError` for an ancestor the tree does not have, and
 * `DuplicatePersonError` for a tree that has one of the reserved ids.
 */
export function treeSeenByDescendant(tree: AnnotatedTree, viewer: DescendantViewer): AnnotatedTree {
  return { ...tree, graph: graphWithDescendant(tree.graph, viewer) }
}

export function graphWithDescendant(graph: TreeGraph, viewer: DescendantViewer): TreeGraph {
  const ancestor = personIndex(graph, viewer.personId)
  const known = graph.persons.length
  const added = deviceOnlyPersons(viewer)
  if (added.some(({ id }) => graph.indexById.has(id))) throw new DuplicatePersonError()

  // The viewer first, then each parent: the position of one is the position before, plus one.
  const persons = [...graph.persons, ...added]
  const indexById = new Map(graph.indexById)
  for (const [at, { id }] of added.entries()) indexById.set(id, known + at)
  const parentOf = (at: number) => (at === added.length - 1 ? ancestor : known + at + 1)

  const fatherOf = withRoomFor(graph.fatherOf, added.length)
  const motherOf = withRoomFor(graph.motherOf, added.length)
  const parentLinks: ParentLink[] = []
  for (const [at, { id }] of added.entries()) {
    const parent = persons[parentOf(at)]
    // As the graph does with a link without a role: a woman is the mother, anybody else the father.
    const role = parent.gender === 'female' ? 'mother' : 'father'
    ;(role === 'mother' ? motherOf : fatherOf)[known + at] = parentOf(at)
    parentLinks.push({
      ...{ childId: id, parentId: parent.id, role },
      ...{ lineage: 'unknown', preferred: true },
    })
  }

  const topologicalOrder = new Int32Array(persons.length)
  for (const at of added.keys()) topologicalOrder[at] = known + at
  topologicalOrder.set(graph.topologicalOrder, added.length)

  return {
    ...graph,
    tree: { ...graph.tree, persons, parentLinks: [...graph.tree.parentLinks, ...parentLinks] },
    ...{ persons, indexById, fatherOf, motherOf, topologicalOrder },
    childrenOf: withChildren(graph.childrenOf, ancestor, added.length),
    partnersOf: withNobodyElse(graph.partnersOf, added.length),
  }
}

/**
 * "You" and whoever is between you and your ancestor, the nearest first. All that is known
 * of them is where they stand: they count as living, so no rule dates or names them.
 */
export function deviceOnlyPersons({ steps }: DescendantViewer): Person[] {
  const between = Array.from({ length: steps - 1 }, (_, at) =>
    relativeBetweenId((at + 1) as StepsBetween)
  )
  return [DEVICE_VIEWER_ID, ...between].map((id) => ({
    ...{ id, givenName: '', surname: '', displayName: '' },
    ...{ gender: 'unknown', living: true, birth: null, death: null, sourceCount: null },
  }))
}

function withRoomFor(parents: Int32Array, added: number): Int32Array {
  const longer = new Int32Array(parents.length + added).fill(NO_PERSON, parents.length)
  longer.set(parents)
  return longer
}

/**
 * The children of everybody, with the last of the new persons as one more child of the
 * ancestor and each of the others as the only child of the next.
 */
function withChildren(children: GroupedIndexes, ancestor: number, added: number): GroupedIndexes {
  const known = children.offsets.length - 1
  const last = known + added - 1
  const offsets = new Int32Array(known + added + 1)
  const values = new Int32Array(children.values.length + added)
  const end = children.offsets[ancestor + 1]
  offsets.set(children.offsets.subarray(0, ancestor + 1))
  for (let owner = ancestor + 1; owner <= known; owner++) {
    offsets[owner] = children.offsets[owner] + 1
  }
  values.set(children.values.subarray(0, end))
  values[end] = last
  values.set(children.values.subarray(end), end + 1)
  // The viewer has no child; whoever comes after has the one before.
  let next = children.values.length + 1
  offsets[known + 1] = next
  for (let at = 1; at < added; at++) {
    values[next++] = known + at - 1
    offsets[known + at + 1] = next
  }
  return { offsets, values }
}

function withNobodyElse({ offsets, values }: GroupedIndexes, added: number): GroupedIndexes {
  const longer = new Int32Array(offsets.length + added).fill(values.length, offsets.length)
  longer.set(offsets)
  return { offsets: longer, values }
}
