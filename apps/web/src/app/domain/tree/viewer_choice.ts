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
