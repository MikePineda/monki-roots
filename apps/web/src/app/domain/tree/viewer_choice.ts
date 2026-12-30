import type { DescendantViewer } from './descendant_viewer'
import { DEVICE_VIEWER_ID, isDeviceOnly } from './device_only_person'
import { readRememberedViewer, selfOf } from './remembered_viewer'

/**
 * What a device remembers after "not now": it was asked, and nobody was chosen. No person
 * has an empty id, so the tree is seen as its root, whoever that comes to be.
 */
export const NOBODY_CHOSEN = ''

interface ServedPersons {
  readonly rootPersonId: string
  readonly personIds: readonly string[]
  /** Whether the tree knows a parent of that person: without one nothing is drawn from them. */
  readonly hasParents: (personId: string) => boolean
}

/**
 * The chosen person when the tree has them, else its root person. Whoever said whose
 * descendant they are looks at it as a person of this device, while the tree has that
 * ancestor. A look as somebody else comes before both, while the tree has that person.
 * Whoever is something else to a person sees it from their place, while there is something
 * to draw from there.
 */
export function viewerFrom(chosenId: string | null, tree: ServedPersons): string {
  const looked = lookedAs(chosenId, tree)
  if (looked !== null) return looked
  const self = selfOf(chosenId)
  if (descendantFrom(self, tree) !== null) return DEVICE_VIEWER_ID
  const remembered = readRememberedViewer(self)
  if (remembered.kind === 'beside') {
    const { personId } = remembered
    const isDrawn = personId !== null && !isDeviceOnly(personId) && tree.hasParents(personId)
    return isDrawn && tree.personIds.includes(personId) ? personId : tree.rootPersonId
  }
  const isChosen = self !== null && self !== NOBODY_CHOSEN
  return isChosen && tree.personIds.includes(self) ? self : tree.rootPersonId
}

/**
 * Whom the device looks as for a while, by "see the tree as this person"; `null` for
 * whoever looks as themself, and once the tree no longer has that person. Never somebody
 * of the device.
 */
export function lookedAs(
  chosenId: string | null,
  tree: Pick<ServedPersons, 'personIds'>
): string | null {
  const remembered = readRememberedViewer(chosenId)
  if (remembered.kind !== 'look') return null
  const { personId } = remembered
  return !isDeviceOnly(personId) && tree.personIds.includes(personId) ? personId : null
}

/**
 * What a device answered, while the answer still stands: "not now", a person the tree
 * has, or a descendant of one. Somebody who left the tree was never chosen in this one,
 * and nobody descends here from an ancestor who left it: then the device has no answer.
 * Whoever is something else to the family answered for good: without the person they named
 * the tree is drawn from its root. A look answers nothing: what stands is who the device said it is, and the look over it
 * while the tree has its person.
 */
export function standingAnswer(
  chosenId: string | null,
  personIds: readonly string[]
): string | null {
  if (chosenId === null) return null
  const self = selfOf(chosenId)
  if (self !== chosenId) {
    const answer = standingAnswer(self, personIds)
    return answer !== null && lookedAs(chosenId, { personIds }) !== null ? chosenId : answer
  }
  const stands =
    chosenId === NOBODY_CHOSEN ||
    readRememberedViewer(chosenId).kind === 'beside' ||
    personIds.includes(chosenId) ||
    descendantFrom(chosenId, { personIds }) !== null
  return stands ? chosenId : null
}

/**
 * The viewer the tree does not have, as this device remembers them; `null` for anybody
 * else, when their ancestor is not in the tree, and in a tree that has one of the reserved
 * ids itself, which no import gives. `null` too while they look as somebody of the tree.
 */
export function descendantFrom(
  chosenId: string | null,
  tree: Pick<ServedPersons, 'personIds'>
): DescendantViewer | null {
  if (lookedAs(chosenId, tree) !== null) return null
  const remembered = readRememberedViewer(selfOf(chosenId))
  if (remembered.kind !== 'descendant') return null
  const { personIds } = tree
  const { personId, partnerId } = remembered.of
  const has = (id: string) => !isDeviceOnly(id) && personIds.includes(id)
  if (!has(personId) || (partnerId !== null && !has(partnerId))) return null
  return takesOutsiders(personIds) ? remembered.of : null
}

/**
 * Who looks, as the top line says it:
 * - `you`: somebody of the tree who said "it's me";
 * - `outside`: somebody the tree does not have, who said whose descendant they are;
 * - `looking`: anybody, while they see the tree as another person;
 * - `watching`: whoever said nothing about themself, and sees the tree from its root; or
 *   said that they are something else to the family, and sees it from whom they named.
 */
export type WhoLooks = 'you' | 'outside' | 'looking' | 'watching'

export function whoLooks(
  chosenId: string | null,
  tree: Pick<ServedPersons, 'personIds'>
): WhoLooks {
  if (lookedAs(chosenId, tree) !== null) return 'looking'
  if (descendantFrom(chosenId, tree) !== null) return 'outside'
  const self = selfOf(chosenId)
  const isPerson = self !== null && self !== NOBODY_CHOSEN && tree.personIds.includes(self)
  return isPerson ? 'you' : 'watching'
}

/** "Tu familia": only to somebody who said who they are and looks at their own tree. */
export function speaksToYou(who: WhoLooks | null): boolean {
  return who === 'you' || who === 'outside'
}

/**
 * Whether the texts speak of the tree and not to whoever reads them: to somebody who said
 * that they are something else to the family. "Your grandfather" would be a lie to them.
 */
export function speaksOfTheTree(
  chosenId: string | null,
  tree: Pick<ServedPersons, 'personIds'>
): boolean {
  if (lookedAs(chosenId, tree) !== null) return false
  return readRememberedViewer(selfOf(chosenId)).kind === 'beside'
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
