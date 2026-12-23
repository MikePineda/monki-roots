import { encodeCompactSnapshot, redactLiving } from '@monkiroots/shared'
import type { CompactSnapshot, LivingPolicy, TreeData } from '@monkiroots/shared'

/** The only way to a snapshot that leaves the server: redacted first, encoded after. */
export function buildServedSnapshot(
  tree: TreeData,
  policy: LivingPolicy,
  generatedAt: string
): CompactSnapshot {
  return encodeCompactSnapshot(redactLiving(tree, policy), generatedAt)
}
