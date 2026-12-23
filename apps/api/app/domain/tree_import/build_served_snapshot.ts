import { decodeSnapshot, encodeCompactSnapshot, redactLiving } from '@monkiroots/shared'
import type { CompactSnapshot, LivingPolicy, TreeData } from '@monkiroots/shared'
import { TreeOperationError } from '#domain/tree_operation_error'

/**
 * The only way to a snapshot that leaves the server: redacted first, encoded
 * after, and read back like a client will. One that no client could open is an
 * error here, before anything is stored.
 */
export function buildServedSnapshot(
  tree: TreeData,
  policy: LivingPolicy,
  generatedAt: string
): CompactSnapshot {
  const snapshot = encodeCompactSnapshot(redactLiving(tree, policy), generatedAt)
  try {
    decodeSnapshot(snapshot)
  } catch {
    throw new TreeOperationError(
      'E_UNREADABLE_SNAPSHOT',
      'The snapshot of this tree cannot be read back, so nothing was stored'
    )
  }
  return snapshot
}
