import { isRecorded, NO_PERSON, personIndex, type TreeGraph } from '@monkiroots/shared'
import { personRef, type PersonRef } from './person_ref'

/** Who looks at the tree, and the person it belongs to. */
export interface TreeViewer {
  viewer: PersonRef
  root: PersonRef
  /** Empty when the server hides it. */
  rootGivenName: string
  /**
   * For a viewer the tree does not have: the nearest persons it does have above them, one
   * or the two parents of the same child, whoever the viewer named first. Empty for
   * everybody of the tree.
   */
  ancestors: PersonRef[]
}

export function treeViewer(
  graph: TreeGraph,
  viewerId: string,
  rootId: string,
  namedId?: string
): TreeViewer {
  const ref = (id: string) => personRef(graph.persons[personIndex(graph, id)])
  const { givenName } = graph.persons[personIndex(graph, rootId)]
  const ancestors = recordedAncestors(graph, personIndex(graph, viewerId))
  return {
    ...{ viewer: ref(viewerId), root: ref(rootId), rootGivenName: givenName },
    ancestors: ancestors.sort((a, b) => Number(b.id === namedId) - Number(a.id === namedId)),
  }
}

/** Up from somebody who is no record, who has one parent each, to the first persons of the tree. */
function recordedAncestors(graph: TreeGraph, viewer: number): PersonRef[] {
  if (isRecorded(graph, viewer)) return []
  let row = viewer
  for (;;) {
    const parents = [graph.fatherOf[row], graph.motherOf[row]].filter((one) => one !== NO_PERSON)
    const records = parents.filter((one) => isRecorded(graph, one))
    if (records.length > 0 || parents.length === 0) {
      return records.map((one) => personRef(graph.persons[one]))
    }
    row = parents[0]
  }
}
