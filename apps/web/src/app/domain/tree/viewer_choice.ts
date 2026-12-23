/** The chosen person when the tree has them, else its root person. */
export function viewerFrom(
  chosenId: string | null,
  tree: { readonly rootPersonId: string; readonly personIds: readonly string[] }
): string {
  return chosenId !== null && tree.personIds.includes(chosenId) ? chosenId : tree.rootPersonId
}
