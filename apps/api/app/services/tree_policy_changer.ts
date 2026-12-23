import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import { buildTreeGraph, decodeSnapshot, treeStats } from '@monkiroots/shared'
import type { LivingPolicy, TreeSnapshot } from '@monkiroots/shared'
import Snapshot from '#models/snapshot'
import TreeImport from '#models/tree_import'
import { requireLegendCutoffYear } from '#domain/tree_details'
import { requireCurrentImport } from '#domain/tree_import/outdated_import'
import { Clock } from '#services/clock'
import { decompressJson } from '#services/payload_compression'
import { prepareSnapshot, publishSnapshot } from '#services/snapshot_publisher'
import { lockTree } from '#services/tree_lock'
import { TreeRegistry } from '#services/tree_registry'

export interface TreePolicy {
  livingPolicy: LivingPolicy
  /** Unchanged when absent. */
  legendCutoffYear?: number
}

/** Changes what a tree tells, and rebuilds what is served from the stored source. */
@inject()
export class TreePolicyChanger {
  constructor(
    private readonly registry: TreeRegistry,
    private readonly clock: Clock
  ) {}

  /** The new version, or `null` when the tree has nothing to serve yet. */
  async change(slug: string, policy: TreePolicy): Promise<number | null> {
    const tree = await this.registry.require(slug)
    const legendCutoffYear = requireLegendCutoffYear(
      policy.legendCutoffYear ?? tree.legendCutoffYear
    )
    const changes = { livingPolicy: policy.livingPolicy, legendCutoffYear }
    if (tree.currentSnapshotId === null) {
      await db.transaction(async (trx) => {
        await lockTree(trx, tree)
        await tree.merge(changes).save()
      })
      return null
    }

    const { importId } = await Snapshot.query()
      .where('id', tree.currentSnapshotId)
      .select('import_id')
      .firstOrFail()
    const { sourcePayload, parserVersion } = await TreeImport.findOrFail(importId)
    requireCurrentImport(parserVersion)
    const source = decodeSnapshot((await decompressJson(sourcePayload)) as TreeSnapshot)
    const stats = treeStats(buildTreeGraph(source), source.rootPersonId, legendCutoffYear)
    const prepared = await prepareSnapshot(source, policy.livingPolicy, this.clock.now())

    return db.transaction(async (trx) => {
      await lockTree(trx, tree)
      await TreeImport.query({ client: trx })
        .where('id', importId)
        .update({ stats_json: JSON.stringify(stats) })
      const { version } = await publishSnapshot(trx, tree.merge(changes), importId, prepared)
      return version
    })
  }
}
