import { encodeSnapshot, redactLiving } from '@monkiroots/shared'
import type { LivingPolicy, TreeData, TreeSnapshot } from '@monkiroots/shared'

/** The only way to a snapshot that leaves the server: redacted first, encoded after. */
export function buildServedSnapshot(
  tree: TreeData,
  policy: LivingPolicy,
  generatedAt: string
): TreeSnapshot {
  return encodeSnapshot(redactLiving(tree, policy), generatedAt)
}
