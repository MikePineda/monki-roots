export interface UnlockedTree {
  treeId: number
  passphraseVersion: number
}

/** Far below what one cookie can hold. */
const MAX_UNLOCKED_TREES = 40

/** Reads the decrypted cookie. Anything unexpected in it is nobody's key. */
export function parseUnlockedTrees(value: unknown): UnlockedTree[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(
      (entry): entry is UnlockedTree =>
        Number.isInteger(entry?.treeId) && Number.isInteger(entry?.passphraseVersion)
    )
    .map(({ treeId, passphraseVersion }) => ({ treeId, passphraseVersion }))
}

/** A changed passphrase has a new version, which no older cookie carries. */
export function isUnlocked(unlocked: readonly UnlockedTree[], tree: UnlockedTree): boolean {
  return unlocked.some(
    ({ treeId, passphraseVersion }) =>
      treeId === tree.treeId && passphraseVersion === tree.passphraseVersion
  )
}

export function withUnlocked(
  unlocked: readonly UnlockedTree[],
  tree: UnlockedTree
): UnlockedTree[] {
  return [...withoutUnlocked(unlocked, tree.treeId), tree].slice(-MAX_UNLOCKED_TREES)
}

export function withoutUnlocked(unlocked: readonly UnlockedTree[], id: number): UnlockedTree[] {
  return unlocked.filter(({ treeId }) => treeId !== id)
}
