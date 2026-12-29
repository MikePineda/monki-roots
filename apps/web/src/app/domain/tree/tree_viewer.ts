import { NO_PERSON, personIndex, type TreeGraph } from '@monkiroots/shared'
import { isDeviceOnly } from './device_only_person'
import { personRef, type PersonRef } from './person_ref'

/** Who looks at the tree, and the person it belongs to. */
export interface TreeViewer {
  viewer: PersonRef
  root: PersonRef
  /** Empty when the server hides it. */
  rootGivenName: string
  /**
   * For a viewer the tree does not have: the nearest person it does have above them, whose
   * descendant they said they are. `null` for everybody of the tree.
   */
  ancestor: PersonRef | null
}

export function treeViewer(graph: TreeGraph, viewerId: string, rootId: string): TreeViewer {
  const ref = (id: string) => personRef(graph.persons[personIndex(graph, id)])
  const { givenName } = graph.persons[personIndex(graph, rootId)]
  return {
    ...{ viewer: ref(viewerId), root: ref(rootId), rootGivenName: givenName },
    ancestor: recordedAncestor(graph, personIndex(graph, viewerId)),
  }
}

/** Up from somebody of the device, who has one parent each, to the first person of the tree. */
function recordedAncestor(graph: TreeGraph, viewer: number): PersonRef | null {
  if (!isDeviceOnly(graph.persons[viewer].id)) return null
  let row = viewer
  while (row !== NO_PERSON && isDeviceOnly(graph.persons[row].id)) {
    row = graph.fatherOf[row] === NO_PERSON ? graph.motherOf[row] : graph.fatherOf[row]
  }
  return row === NO_PERSON ? null : personRef(graph.persons[row])
}
