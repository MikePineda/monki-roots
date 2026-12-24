import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { buildTreeGraph, decodeSnapshot, treeStats } from '@monkiroots/shared'
import type { LivingPolicy, TreeData, TreeSnapshot, TreeStats } from '@monkiroots/shared'
import Snapshot from '#models/snapshot'
import type Tree from '#models/tree'
import TreeImport from '#models/tree_import'
import { policiesUpTo } from '#domain/living_policies'
import { correctPlaces } from '#domain/place_corrections/correct_places'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'
import { requireCurrentImport } from '#domain/tree_import/outdated_import'
import { TreeOperationError } from '#domain/tree_operation_error'
import { decompressJson } from '#services/payload_compression'
import { prepareSnapshot, publishSnapshot } from '#services/snapshot_publisher'
import type { PreparedSnapshot } from '#services/snapshot_publisher'

export interface RebuildOptions {
  livingPolicy: LivingPolicy
  /** Whether the owner said that policy now: only then may it show more than what is served. */
  isExplicit: boolean
  legendCutoffYear: number
  corrections: readonly PlaceCorrection[]
  now: Date
}

/** A new snapshot of the import that is served, ready to be published. */
export interface RebuiltSnapshot {
  importId: number
  /** Unredacted and without corrections, as it is stored. */
  source: TreeData
  stats: TreeStats
  prepared: PreparedSnapshot
}

/** Slow, so it happens before the transaction. `snapshotId` is the one the tree serves. */
export async function rebuildSnapshot(
  snapshotId: number,
  { livingPolicy, isExplicit, legendCutoffYear, corrections, now }: RebuildOptions
): Promise<RebuiltSnapshot> {
  const served = await Snapshot.query()
    .where('id', snapshotId)
    .select('import_id', 'living_policy')
    .firstOrFail()
  if (!isExplicit) refuseToShowMore(livingPolicy, served.livingPolicy)
  const { importId } = served
  const { sourcePayload, parserVersion } = await TreeImport.findOrFail(importId)
  requireCurrentImport(parserVersion)
  const source = decodeSnapshot((await decompressJson(sourcePayload)) as TreeSnapshot)
  const graph = buildTreeGraph(correctPlaces(source, corrections))
  return {
    ...{ importId, source },
    stats: treeStats(graph, source.rootPersonId, legendCutoffYear),
    prepared: await prepareSnapshot(source, { livingPolicy, corrections }, now),
  }
}

/** Serves it as the next version and returns its number. The tree must be locked. */
export async function publishRebuilt(
  trx: TransactionClientContract,
  tree: Tree,
  { importId, stats, prepared }: RebuiltSnapshot
): Promise<number> {
  await TreeImport.query({ client: trx })
    .where('id', importId)
    .update({ stats_json: JSON.stringify(stats) })
  const { version } = await publishSnapshot(trx, tree, importId, prepared)
  return version
}

/** After a rollback to a stricter snapshot, only the owner's own word shows more again. */
function refuseToShowMore(policy: LivingPolicy, served: LivingPolicy): void {
  if (policiesUpTo(served).includes(policy)) return
  throw new TreeOperationError(
    'E_STRICTER_SNAPSHOT_SERVED',
    `The policy of the tree is ${policy}, but what is served was made under ${served}, which shows less: say which one with tree:policy --living`
  )
}
