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
import type { LineStep } from './descendant_line'
import type { DescendantViewer } from './descendant_viewer'
import { DEVICE_VIEWER_ID, relativeBetweenId, type StepsBetween } from './device_only_person'

/**
 * The tree as somebody it does not have sees it: the same persons at the same positions,
 * and after them "you" and the relatives between you and your ancestor in it. Nothing of
 * the tree is read again: the arrays are copied with room for one to three more, and what
 * was worked out for each person stays as it was, because the new ones have no name, no
 * date and no source, and are below everybody. They are no records of the tree
 * (`recordedPersons` stays what it was).
 *
 * Throws `UnknownPersonError` for an ancestor the tree does not have, and
 * `DuplicatePersonError` for a tree that has one of the reserved ids.
 */
export function treeSeenByDescendant(tree: AnnotatedTree, viewer: DescendantViewer): AnnotatedTree {
  return { ...tree, graph: graphWithDescendant(tree.graph, viewer) }
}

export function graphWithDescendant(graph: TreeGraph, viewer: DescendantViewer): TreeGraph {
  const ancestor = personIndex(graph, viewer.personId)
  const partner = partnerOf(graph, ancestor, viewer.partnerId)
  const known = graph.persons.length
  const added = deviceOnlyPersons(viewer)
  if (added.some(({ id }) => graph.indexById.has(id))) throw new DuplicatePersonError()

  // The viewer first, then each parent: the position of one is the position before, plus one.
  const persons = [...graph.persons, ...added]
  const indexById = new Map(graph.indexById)
  for (const [at, { id }] of added.entries()) indexById.set(id, known + at)
  const top = known + added.length - 1

  const fatherOf = withRoomFor(graph.fatherOf, added.length)
  const motherOf = withRoomFor(graph.motherOf, added.length)
  const parentLinks: ParentLink[] = []
  const link = (child: number, parent: number, role: LineStep) => {
    ;(role === 'mother' ? motherOf : fatherOf)[child] = parent
    parentLinks.push({
      ...{ childId: persons[child].id, parentId: persons[parent].id, role },
      ...{ lineage: 'unknown', preferred: true },
    })
  }
  // Each one below the top has the parent that the viewer named, and no other.
  for (let at = 0; at < added.length - 1; at++) link(known + at, known + at + 1, viewer.line[at])
  const role = ancestorRole(graph.persons[ancestor], viewer.line.at(-1)!)
  link(top, ancestor, role)
  if (partner !== NO_PERSON) link(top, partner, role === 'mother' ? 'father' : 'mother')

  const topologicalOrder = new Int32Array(persons.length)
  for (const at of added.keys()) topologicalOrder[at] = known + at
  topologicalOrder.set(graph.topologicalOrder, added.length)

  return {
    ...graph,
    tree: { ...graph.tree, persons, parentLinks: [...graph.tree.parentLinks, ...parentLinks] },
    ...{ persons, indexById, fatherOf, motherOf, topologicalOrder },
    childrenOf: withChildren(
      graph.childrenOf,
      [ancestor, partner].filter((row) => row !== NO_PERSON),
      added.length
    ),
    partnersOf: withNobodyElse(graph.partnersOf, added.length),
  }
}

/**
 * "You" and whoever is between you and your ancestor, the nearest first. All that is known
 * of them is where they stand, and that a mother is a woman and a father a man: they count
 * as living, so no rule dates or names them.
 */
export function deviceOnlyPersons({ line }: Pick<DescendantViewer, 'line'>): Person[] {
  const blank = {
    ...{ givenName: '', surname: '', displayName: '' },
    ...{ living: true, birth: null, death: null, sourceCount: null },
  }
  const between = line.slice(0, -1).map((step, at): Person => {
    const id = relativeBetweenId((at + 1) as StepsBetween)
    return { ...blank, id, gender: step === 'mother' ? 'female' : 'male' }
  })
  return [{ ...blank, id: DEVICE_VIEWER_ID, gender: 'unknown' }, ...between]
}

/** The tree says who is a mother and who a father; what the viewer said counts where it does not. */
function ancestorRole({ gender }: Person, said: LineStep): LineStep {
  return gender === 'female' ? 'mother' : gender === 'male' ? 'father' : said
}

/**
 * The other ancestor at the top, when the tree has them beside this one: as a couple, or
 * as the two parents of somebody. `NO_PERSON` for anybody else: a device that kept a
 * partner the tree no longer has beside the ancestor descends from one of them only.
 */
function partnerOf(graph: TreeGraph, ancestor: number, partnerId: string | null): number {
  const partner = partnerId === null ? undefined : graph.indexById.get(partnerId)
  if (partner === undefined || partner === ancestor) return NO_PERSON
  const { partnersOf, childrenOf, fatherOf, motherOf } = graph
  for (let at = partnersOf.offsets[ancestor]; at < partnersOf.offsets[ancestor + 1]; at++) {
    if (partnersOf.values[at] === partner) return partner
  }
  for (let at = childrenOf.offsets[ancestor]; at < childrenOf.offsets[ancestor + 1]; at++) {
    const child = childrenOf.values[at]
    if (fatherOf[child] === partner || motherOf[child] === partner) return partner
  }
  return NO_PERSON
}

function withRoomFor(parents: Int32Array, added: number): Int32Array {
  const longer = new Int32Array(parents.length + added).fill(NO_PERSON, parents.length)
  longer.set(parents)
  return longer
}

/**
 * The children of everybody, with the last of the new persons as one more child of each
 * of their parents in the tree, and each of the others as the only child of the next.
 */
function withChildren(
  children: GroupedIndexes,
  parents: readonly number[],
  added: number
): GroupedIndexes {
  const known = children.offsets.length - 1
  const last = known + added - 1
  const offsets = new Int32Array(known + added + 1)
  const values = new Int32Array(children.values.length + parents.length + added - 1)
  // Whole stretches at a time: what is before a parent keeps its place, what is after moves one on.
  let from = 0
  let moved = 0
  for (const parent of [...parents].sort((a, b) => a - b)) {
    const end = children.offsets[parent + 1]
    values.set(
      children.values.subarray(children.offsets[from], end),
      children.offsets[from] + moved
    )
    for (let owner = from; owner <= parent; owner++)
      offsets[owner] = children.offsets[owner] + moved
    values[end + moved] = last
    moved++
    from = parent + 1
  }
  values.set(children.values.subarray(children.offsets[from]), children.offsets[from] + moved)
  for (let owner = from; owner <= known; owner++) offsets[owner] = children.offsets[owner] + moved
  // The viewer has no child; whoever comes after has the one before.
  let next = children.values.length + moved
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
