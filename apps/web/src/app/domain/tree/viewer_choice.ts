import type { DescendantViewer } from './descendant_viewer'
import { DEVICE_VIEWER_ID, isDeviceOnly } from './device_only_person'
import { readRememberedViewer } from './remembered_viewer'

/**
 * What a device remembers after "not now": it was asked, and nobody was chosen. No person
 * has an empty id, so the tree is seen as its root, whoever that comes to be.
 */
export const NOBODY_CHOSEN = ''

interface ServedPersons {
  readonly rootPersonId: string
  readonly personIds: readonly string[]
}

/**
 * The chosen person when the tree has them, else its root person. Whoever said whose
 * descendant they are looks at it as a person of this device, while the tree has that ancestor.
 */
export function viewerFrom(chosenId: string | null, tree: ServedPersons): string {
  if (descendantFrom(chosenId, tree) !== null) return DEVICE_VIEWER_ID
  const isChosen = chosenId !== null && chosenId !== NOBODY_CHOSEN
  return isChosen && tree.personIds.includes(chosenId) ? chosenId : tree.rootPersonId
}

/**
 * What a device answered, while the answer still stands: "not now", a person the tree
 * has, or a descendant of one. Somebody who left the tree was never chosen in this one,
 * and nobody descends here from an ancestor who left it: then the device has no answer.
 */
export function standingAnswer(
  chosenId: string | null,
  personIds: readonly string[]
): string | null {
  if (chosenId === null) return null
  const stands =
    chosenId === NOBODY_CHOSEN ||
    personIds.includes(chosenId) ||
    descendantFrom(chosenId, { personIds }) !== null
  return stands ? chosenId : null
}

/**
 * The viewer the tree does not have, as this device remembers them; `null` for anybody
 * else, when their ancestor is not in the tree, and in a tree that has one of the reserved
 * ids itself, which no import gives.
 */
export function descendantFrom(
  chosenId: string | null,
  tree: Pick<ServedPersons, 'personIds'>
): DescendantViewer | null {
  const remembered = readRememberedViewer(chosenId)
  if (remembered.kind !== 'descendant') return null
  const { personIds } = tree
  if (!personIds.includes(remembered.of.personId) || personIds.some(isDeviceOnly)) return null
  return remembered.of
}
