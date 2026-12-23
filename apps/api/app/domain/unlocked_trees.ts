/** What opens a tree: its id and the token of its current passphrase. */
export interface TreeKey {
  treeId: number
  /** Random and new with every passphrase, so a revoked one never comes back. */
  generation: string
}

export interface UnlockedTree extends TreeKey {
  /** Epoch milliseconds. */
  issuedAt: number
}

export const UNLOCK_LIFETIME_MS = 180 * 24 * 60 * 60 * 1000

/** Far below what one cookie can hold. */
const MAX_UNLOCKED_TREES = 15

/** Reads the decrypted cookie. Anything unexpected in it is nobody's key. */
export function parseUnlockedTrees(value: unknown): UnlockedTree[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(
      (entry): entry is UnlockedTree =>
        Number.isInteger(entry?.treeId) &&
        typeof entry.generation === 'string' &&
        entry.generation !== '' &&
        Number.isFinite(entry.issuedAt)
    )
    .map(({ treeId, generation, issuedAt }) => ({ treeId, generation, issuedAt }))
}

/** The age is checked here too: a browser may keep a cookie for as long as it likes. */
export function isUnlocked(unlocked: readonly UnlockedTree[], key: TreeKey, now: number): boolean {
  return unlocked.some(
    ({ treeId, generation, issuedAt }) =>
      treeId === key.treeId && generation === key.generation && now - issuedAt < UNLOCK_LIFETIME_MS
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
