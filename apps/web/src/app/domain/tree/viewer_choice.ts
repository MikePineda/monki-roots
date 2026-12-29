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
  const { personId, partnerId } = remembered.of
  const has = (id: string) => !isDeviceOnly(id) && personIds.includes(id)
  if (!has(personId) || (partnerId !== null && !has(partnerId))) return null
  return takesOutsiders(personIds) ? remembered.of : null
}

/**
 * Whether a tree can be drawn from somebody it does not have. One that serves a reserved
 * id itself cannot: the persons of the device would be taken for its own. No import gives
 * such a tree; one that was stored before the imports refused those ids says so, and
 * offers nothing that would then do nothing.
 */
export function takesOutsiders(personIds: readonly string[]): boolean {
  return !personIds.some(isDeviceOnly)
}
