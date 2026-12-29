import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Tree from '#models/tree'
import { TreeOperationError } from '#domain/tree_operation_error'

/**
 * Opens a transaction with a write, so SQLite hands out its write lock before
 * anything is read. Fails when another command changed the tree since `tree`
 * was loaded: what was built from it would be out of date. Its name counts, which
 * every snapshot says; its slug does not, which nothing stored does.
 */
export async function lockTree(trx: TransactionClientContract, tree: Tree): Promise<void> {
  const { id, name, livingPolicy, legendCutoffYear, currentSnapshotId } = tree
  const query = Tree.query({ client: trx }).where({
    id,
    name,
    living_policy: livingPolicy,
    legend_cutoff_year: legendCutoffYear,
  })
  if (currentSnapshotId === null) query.whereNull('current_snapshot_id')
  else query.where('current_snapshot_id', currentSnapshotId)

  const [changed] = await query.update({ name })
  if (changed !== 1) {
    throw new TreeOperationError('E_TREE_CHANGED', 'The tree changed meanwhile: run it again')
  }
  tree.useTransaction(trx)
}
