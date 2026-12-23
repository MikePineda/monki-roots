import { personIndex, type TreeGraph } from '@monkiroots/shared'
import { personRef, type PersonRef } from './person_ref'

/** Who looks at the tree, and the person it belongs to. */
export interface TreeViewer {
  viewer: PersonRef
  root: PersonRef
  /** Empty when the server hides it. */
  rootGivenName: string
}

export function treeViewer(graph: TreeGraph, viewerId: string, rootId: string): TreeViewer {
  const ref = (id: string) => personRef(graph.persons[personIndex(graph, id)])
  const { givenName } = graph.persons[personIndex(graph, rootId)]
  return { viewer: ref(viewerId), root: ref(rootId), rootGivenName: givenName }
}
