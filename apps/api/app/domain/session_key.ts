import { createHash } from 'node:crypto'
import type { UnlockedTree } from '#domain/unlocked_trees'

/**
 * What a session is called outside its cookie: in the counts of what it does in an
 * hour, and next to what its visitor said. A hash of everything that makes the entry,
 * so it names one way in and tells nothing: neither the tree's token nor the moment
 * can be read back from it.
 */
export function sessionKey(entry: UnlockedTree): string {
  const { treeId, generation, issuedAt, invitationId = null, sid = null } = entry
  return createHash('sha256')
    .update(JSON.stringify(['session', treeId, generation, issuedAt, invitationId, sid]))
    .digest('hex')
}
