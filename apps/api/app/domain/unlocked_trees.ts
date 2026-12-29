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

/** 16 random bytes in base64url. */
const SESSION_ID = /^[A-Za-z0-9_-]{22}$/

/**
 * Reads the decrypted cookie. Anything unexpected in it is nobody's key.
 *
 * The cookie has two shapes of entry, and this function and `cookieEntries` are the
 * only ones that know them:
 *
 * - the passphrase: `{ treeId, generation, issuedAt, sid }`, as every version wrote it;
 * - an invitation: `{ invitedTo, invitationId, generation, issuedAt, sid }`, with the
 *   tree under another name.
 *
 * A version from before invitations reads an entry by its `treeId` and carries nothing
 * else along. After a rollback it would take an invitation written the first way for
 * the passphrase, a withdrawn one too. Without a `treeId` it reads nobody's key
 * (`previous_unlocked_trees.ts` in the tests is that reader, frozen). So an entry with
 * both a `treeId` and an `invitationId` is nobody's key here either: nothing writes it.
 */
export function parseUnlockedTrees(value: unknown): UnlockedTree[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry: unknown) => {
    const read = readEntry(entry)
    return read === null ? [] : [read]
  })
}

/** What the cookie holds for these entries: the other side of `parseUnlockedTrees`. */
export function cookieEntries(unlocked: readonly UnlockedTree[]): Record<string, unknown>[] {
  return unlocked.map(({ treeId, generation, issuedAt, invitationId, sid }) => ({
    ...(invitationId === undefined ? { treeId } : { invitedTo: treeId, invitationId }),
    ...{ generation, issuedAt },
    ...(sid !== undefined && { sid }),
  }))
}

function readEntry(entry: unknown): UnlockedTree | null {
  if (typeof entry !== 'object' || entry === null) return null
  const { treeId, invitedTo, invitationId, generation, issuedAt, sid } = entry as Record<
    string,
    unknown
  >
  const isOfALink = invitedTo !== undefined || invitationId !== undefined
  // An invitation that cannot be read is never taken for the passphrase.
  if (isOfALink && (treeId !== undefined || !isRowId(invitationId))) return null
  const tree = isOfALink ? invitedTo : treeId
  if (!Number.isInteger(tree) || typeof generation !== 'string' || generation === '') return null
  if (typeof issuedAt !== 'number' || !Number.isFinite(issuedAt)) return null
  if (sid !== undefined && (typeof sid !== 'string' || !SESSION_ID.test(sid))) return null
  return {
    ...{ treeId: tree as number, generation, issuedAt },
    ...(isOfALink && { invitationId: invitationId as number }),
    ...(sid !== undefined && { sid }),
  }
}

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
