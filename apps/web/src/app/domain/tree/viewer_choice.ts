/**
 * What a device remembers after "not now": it was asked, and nobody was chosen. No person
 * has an empty id, so the tree is seen as its root, whoever that comes to be.
 */
export const NOBODY_CHOSEN = ''

/** The chosen person when the tree has them, else its root person. */
export function viewerFrom(
  chosenId: string | null,
  tree: { readonly rootPersonId: string; readonly personIds: readonly string[] }
): string {
  const isChosen = chosenId !== null && chosenId !== NOBODY_CHOSEN
  return isChosen && tree.personIds.includes(chosenId) ? chosenId : tree.rootPersonId
}

/**
 * What a device answered, while the answer still stands: "not now", or a person the tree
 * has. Somebody who left the tree was never chosen in this one, so the device has no answer.
 */
export function standingAnswer(
  chosenId: string | null,
  personIds: readonly string[]
): string | null {
  const stands = chosenId === NOBODY_CHOSEN || (chosenId !== null && personIds.includes(chosenId))
  return stands ? chosenId : null
}
