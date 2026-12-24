import type { TreeSummary } from '@monkiroots/shared'
import Snapshot from '#models/snapshot'
import { assistantsEnabled, oauthUrls } from '#services/oauth/oauth_urls'
import type Tree from '#models/tree'

/** A locked tree does not tell whether it holds anything. */
export async function summarizeTree(tree: Tree, unlocked: boolean): Promise<TreeSummary> {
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
    ...(unlocked &&
      tree.assistantsAllowed &&
      assistantsEnabled() && { connectorUrl: oauthUrls().resource }),
  }
}
