import type { TreeSummary } from '@monkiroots/shared'
import { keepsTheTree } from '#domain/tree_keeper'
import type { SessionOrigin } from '#domain/tree_keeper'
import Snapshot from '#models/snapshot'
import { assistantsEnabled, oauthUrls } from '#services/oauth/oauth_urls'
import type Tree from '#models/tree'

/**
 * `session` is `null` for a locked tree, which does not tell whether it holds anything.
 * The address for assistants is told to whoever has the passphrase: only they may
 * connect one.
 */
export async function summarizeTree(
  tree: Tree,
  session: SessionOrigin | null
): Promise<TreeSummary> {
  const unlocked = session !== null
  const snapshot =
    unlocked && tree.currentSnapshotId !== null
      ? await Snapshot.query().where('id', tree.currentSnapshotId).select('version').first()
      : null
  return {
    slug: tree.slug,
    name: tree.name,
    unlocked,
    snapshotVersion: snapshot?.version ?? null,
    legendCutoffYear: unlocked ? tree.legendCutoffYear : null,
    ...(session?.invitationId === null &&
      tree.assistantsAllowed &&
      assistantsEnabled() && { connectorUrl: oauthUrls().resource }),
    ...(session !== null && keepsTheTree(session) && { keeper: true as const }),
  }
}
