/** What opens a tree: its id and the token of its current passphrase. */
export interface TreeKey {
  treeId: number
  /** Random and new with every passphrase, so a revoked one never comes back. */
  generation: string
}

export interface UnlockedTree extends TreeKey {
  /** Epoch milliseconds. */
  issuedAt: number
  /**
   * The invitation this browser came in with. Left out for the passphrase. Such an
   * entry opens the tree only while that invitation is not withdrawn, which is asked
   * to the database on every request and is no rule of this file.
   */
  invitationId?: number
  /**
   * Random and new with every way in, so that two sessions are never taken for one.
   * Cookies from before it have none, and are told apart by their moment.
   */
  sid?: string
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
        Number.isFinite(entry.issuedAt) &&
        // An invitation that cannot be read is never taken for the passphrase.
        (entry.invitationId === undefined || isRowId(entry.invitationId)) &&
        (entry.sid === undefined || (typeof entry.sid === 'string' && SESSION_ID.test(entry.sid)))
    )
    .map(({ treeId, generation, issuedAt, invitationId, sid }) => ({
      ...{ treeId, generation, issuedAt },
      ...(invitationId !== undefined && { invitationId }),
      ...(sid !== undefined && { sid }),
    }))
}

/** 16 random bytes in base64url. */
const SESSION_ID = /^[A-Za-z0-9_-]{22}$/

function isRowId(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) > 0
}

/**
 * The entry that opens the tree, or `null`. The age is checked here too: a browser may
 * keep a cookie for as long as it likes.
 */
export function unlockedEntry(
  unlocked: readonly UnlockedTree[],
  key: TreeKey,
  now: number
): UnlockedTree | null {
  const entry = unlocked.find(
    ({ treeId, generation, issuedAt }) =>
      treeId === key.treeId && generation === key.generation && now - issuedAt < UNLOCK_LIFETIME_MS
  )
  return entry ?? null
}

/** Whether an entry opens the tree. One that names an invitation is asked about it besides. */
export function isUnlocked(unlocked: readonly UnlockedTree[], key: TreeKey, now: number): boolean {
  return unlockedEntry(unlocked, key, now) !== null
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
