import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { buildTreeGraph, decodeSnapshot, treeStats } from '@monkiroots/shared'
import type { LivingPolicy, TreeSnapshot } from '@monkiroots/shared'
import Snapshot from '#models/snapshot'
import type Tree from '#models/tree'
import TreeImport from '#models/tree_import'
import { policiesUpTo } from '#domain/living_policies'
import { requireLegendCutoffYear } from '#domain/tree_details'
import { requireCurrentImport } from '#domain/tree_import/outdated_import'
import { TreeOperationError } from '#domain/tree_operation_error'
import { Clock } from '#services/clock'
import { decompressJson } from '#services/payload_compression'
import { prepareSnapshot, publishSnapshot } from '#services/snapshot_publisher'
import { lockTree } from '#services/tree_lock'
import { TreeRegistry } from '#services/tree_registry'

/** What is absent stays as it is. */
export interface TreePolicyChanges {
  livingPolicy?: LivingPolicy
  livingPortraitsShown?: boolean
  legendCutoffYear?: number
}

/** Changes what a tree tells, and rebuilds from the stored source what the change alters. */
@inject()
export class TreePolicyChanger {
  constructor(
    private readonly registry: TreeRegistry,
    private readonly clock: Clock
  ) {}

  /** The version served afterwards, or `null` when the tree has nothing to serve yet. */
  async change(slug: string, changes: TreePolicyChanges): Promise<number | null> {
    const { livingPolicy, livingPortraitsShown, legendCutoffYear } = changes
    const tree = await this.registry.require(slug)
    if (livingPolicy !== undefined || legendCutoffYear !== undefined) {
      return this.#rebuild(tree, changes)
    }
    if (livingPortraitsShown === undefined) {
      throw new TreeOperationError('E_INVALID_POLICY_OPTIONS', 'Say what to change')
    }
    // Nothing that is served depends on it: portraits are decided on each request.
    await savePortraitSetting(db, tree, livingPortraitsShown)
    const served = await Snapshot.query()
      .where('id', tree.currentSnapshotId ?? 0)
      .select('version')
      .first()
    return served?.version ?? null
  }

  async #rebuild(tree: Tree, changes: TreePolicyChanges): Promise<number | null> {
    const { livingPolicy = tree.livingPolicy, livingPortraitsShown } = changes
    const legendCutoffYear = requireLegendCutoffYear(
      changes.legendCutoffYear ?? tree.legendCutoffYear
    )
    const rebuilt = { livingPolicy, legendCutoffYear }
    if (tree.currentSnapshotId === null) {
      await db.transaction(async (trx) => {
        await lockTree(trx, tree)
        await savePortraitSetting(trx, tree, livingPortraitsShown)
        await tree.merge(rebuilt).save()
      })
      return null
    }

    const served = await Snapshot.query()
      .where('id', tree.currentSnapshotId)
      .select('import_id', 'living_policy')
      .firstOrFail()
    if (changes.livingPolicy === undefined) refuseToShowMore(livingPolicy, served.livingPolicy)
    const { importId } = served
    const { sourcePayload, parserVersion } = await TreeImport.findOrFail(importId)
    requireCurrentImport(parserVersion)
    const source = decodeSnapshot((await decompressJson(sourcePayload)) as TreeSnapshot)
    const stats = treeStats(buildTreeGraph(source), source.rootPersonId, legendCutoffYear)
    const prepared = await prepareSnapshot(source, livingPolicy, this.clock.now())

    return db.transaction(async (trx) => {
      await lockTree(trx, tree)
      await savePortraitSetting(trx, tree, livingPortraitsShown)
      await TreeImport.query({ client: trx })
        .where('id', importId)
        .update({ stats_json: JSON.stringify(stats) })
      const { version } = await publishSnapshot(trx, tree.merge(rebuilt), importId, prepared)
      return version
    })
  }
}

/** After a rollback to a stricter snapshot, only the owner's own word shows more again. */
function refuseToShowMore(policy: LivingPolicy, served: LivingPolicy): void {
  if (policiesUpTo(served).includes(policy)) return
  throw new TreeOperationError(
    'E_STRICTER_SNAPSHOT_SERVED',
    `The policy of the tree is ${policy}, but what is served was made under ${served}, which shows less: say which one with --living`
  )
}

/**
 * Always writes it, whatever the tree said when it was read: another command may
 * have changed it since, and hiding somebody must never be skipped as done.
 */
async function savePortraitSetting(
  client: Pick<TransactionClientContract, 'from'>,
  { id }: Tree,
  livingPortraitsShown: boolean | undefined
): Promise<void> {
  if (livingPortraitsShown === undefined) return
  await client.from('trees').where('id', id).update({
    living_portraits_shown: livingPortraitsShown,
  })
}
