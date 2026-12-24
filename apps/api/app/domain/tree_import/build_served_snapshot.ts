import { decodeSnapshot, encodeCompactSnapshot, redactLiving } from '@monkiroots/shared'
import type { CompactSnapshot, LivingPolicy, TreeData } from '@monkiroots/shared'
import { correctPlaces } from '#domain/place_corrections/correct_places'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'
import { TreeOperationError } from '#domain/tree_operation_error'

/**
 * The only way to a snapshot that leaves the server: redacted first, corrected next, so
 * no correction reaches an event that the policy hides, then encoded, and read back like a
 * client will. One that no client could open is an error here, before anything is stored.
 */
export function buildServedSnapshot(
  tree: TreeData,
  policy: LivingPolicy,
  generatedAt: string,
  corrections: readonly PlaceCorrection[] = []
): CompactSnapshot {
  const snapshot = encodeCompactSnapshot(
    correctPlaces(redactLiving(tree, policy), corrections),
    generatedAt
  )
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
