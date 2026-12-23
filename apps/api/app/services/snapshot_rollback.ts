import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import Snapshot from '#models/snapshot'
import TreeImport from '#models/tree_import'
import { policiesUpTo } from '#domain/living_policies'
import { requireCurrentImport } from '#domain/tree_import/outdated_import'
import { TreeOperationError } from '#domain/tree_operation_error'
import { lockTree } from '#services/tree_lock'
import { TreeRegistry } from '#services/tree_registry'

/** Serves the version before the current one again. */
@inject()
export class SnapshotRollback {
  constructor(private readonly registry: TreeRegistry) {}

  /**
   * Returns the version now served. Versions that show more about living
   * persons than the tree's policy allows today are passed over: undoing an
   * import must not undo a decision about privacy. An import that an older
   * parser read is refused.
   */
  async run(slug: string): Promise<number> {
    const tree = await this.registry.require(slug)
    return db.transaction(async (trx) => {
      await lockTree(trx, tree)
      const snapshots = () => Snapshot.query({ client: trx }).where('tree_id', tree.id)
      const current = await snapshots()
        .where('id', tree.currentSnapshotId ?? 0)
        .select('version')
        .first()
      const previous = await snapshots()
        .where('version', '<', current?.version ?? 0)
        .whereIn('living_policy', policiesUpTo(tree.livingPolicy))
        .orderBy('version', 'desc')
        .select('id', 'version', 'import_id')
        .first()
      if (previous === null) {
        throw new TreeOperationError(
          'E_NO_PREVIOUS_SNAPSHOT',
          'There is no earlier snapshot that the living policy of the tree allows'
        )
      }
      const { parserVersion } = await TreeImport.query({ client: trx })
        .where('id', previous.importId)
        .select('parser_version')
        .firstOrFail()
      requireCurrentImport(parserVersion)
      tree.currentSnapshotId = previous.id
      await tree.save()
      return previous.version
    })
  }
}
