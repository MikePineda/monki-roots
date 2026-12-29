/**
 * FROZEN. The reader of the unlock cookie as the version before invitations had it,
 * copied from `app/domain/unlocked_trees.ts` at the commit that this work started from
 * (`b9c6e7e`). A rollback runs that code on the cookies of today, so the tests ask it
 * what it makes of them. Never edit it to follow the app: it is here because it does not.
 */
interface PreviousTreeKey {
  treeId: number
  generation: string
}

interface PreviousUnlockedTree extends PreviousTreeKey {
  issuedAt: number
}

const UNLOCK_LIFETIME_MS = 180 * 24 * 60 * 60 * 1000

export function previousParseUnlockedTrees(value: unknown): PreviousUnlockedTree[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(
      (entry): entry is PreviousUnlockedTree =>
        Number.isInteger(entry?.treeId) &&
        typeof entry.generation === 'string' &&
        entry.generation !== '' &&
        Number.isFinite(entry.issuedAt)
    )
    .map(({ treeId, generation, issuedAt }) => ({ treeId, generation, issuedAt }))
}

export function previousIsUnlocked(
  unlocked: readonly PreviousUnlockedTree[],
  key: PreviousTreeKey,
  now: number
): boolean {
  return unlocked.some(
    ({ treeId, generation, issuedAt }) =>
      treeId === key.treeId && generation === key.generation && now - issuedAt < UNLOCK_LIFETIME_MS
  )
}
