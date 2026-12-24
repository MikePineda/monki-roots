import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type { LivingPolicy, TreeData } from '@monkiroots/shared'
import { DateTime } from 'luxon'
import Snapshot from '#models/snapshot'
import type Tree from '#models/tree'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'
import { buildServedSnapshot } from '#domain/tree_import/build_served_snapshot'
import { compressJson } from '#services/payload_compression'

export type PreparedSnapshot = Pick<
  Snapshot,
  'livingPolicy' | 'payloadBr' | 'payloadSha256' | 'personCount' | 'rawBytes' | 'createdAt'
>

/** Redacts, corrects, encodes and compresses. Slow, so it happens before the transaction. */
export async function prepareSnapshot(
  tree: TreeData,
  options: { livingPolicy: LivingPolicy; corrections: readonly PlaceCorrection[] },
  now: Date
): Promise<PreparedSnapshot> {
  const { livingPolicy, corrections } = options
  const payload = await compressJson(
    buildServedSnapshot(tree, livingPolicy, now.toISOString(), corrections)
  )
  return {
    livingPolicy,
    payloadBr: payload.bytes,
    payloadSha256: payload.sha256,
    personCount: tree.persons.length,
    rawBytes: payload.rawBytes,
    createdAt: DateTime.fromJSDate(now),
  }
}

/** Stores a snapshot as the tree's next version and serves it. The tree must be locked. */
export async function publishSnapshot(
  trx: TransactionClientContract,
  tree: Tree,
  importId: number,
  prepared: PreparedSnapshot
): Promise<Snapshot> {
  const newest = await Snapshot.query({ client: trx })
    .where('tree_id', tree.id)
    .orderBy('version', 'desc')
    .select('version')
    .first()
  const snapshot = await Snapshot.create(
    { ...prepared, treeId: tree.id, importId, version: (newest?.version ?? 0) + 1 },
    { client: trx }
  )
  tree.currentSnapshotId = snapshot.id
  await tree.save()
  return snapshot
}
