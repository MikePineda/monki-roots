import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { buildTreeGraph, encodeSnapshot, treeStats } from '@monkiroots/shared'
import type { TreeStats } from '@monkiroots/shared'
import { DateTime } from 'luxon'
import Snapshot from '#models/snapshot'
import TreeImport from '#models/tree_import'
import type Tree from '#models/tree'
import { correctPlaces } from '#domain/place_corrections/correct_places'
import { correctionReport } from '#domain/place_corrections/correction_report'
import type { CorrectionReport } from '#domain/place_corrections/correction_report'
import { buildImport } from '#domain/tree_import/build_import'
import { warningsToStore } from '#domain/tree_import/import_warning'
import type { PersonDetailReport } from '#domain/tree_import/person_detail_report'
import type { PlaceReport } from '#domain/tree_import/place_report'
import { PARSER_VERSION } from '#domain/tree_import/parser_version'
import { parseTreeSource } from '#domain/tree_import/parse_tree_source'
import type { SourceFormat } from '#domain/tree_import/tree_source_parser'
import { Clock } from '#services/clock'
import { compressJson } from '#services/payload_compression'
import { PlaceCorrectionStore } from '#services/place_correction_store'
import { prepareSnapshot, publishSnapshot } from '#services/snapshot_publisher'
import { lockTree } from '#services/tree_lock'
import { TreeRegistry } from '#services/tree_registry'
import { TreeSourceFile } from '#services/tree_source_file'

export const KEPT_IMPORTS = 5

export type ImportReport =
  | { status: 'unchanged'; version: number }
  | {
      status: 'imported'
      version: number
      format: SourceFormat
      personCount: number
      stats: TreeStats
      places: PlaceReport
      details: PersonDetailReport
      /** False when the file says that it does not have every ancestor. */
      isComplete: boolean
      /** What the corrections of the tree, which an import keeps, do to this one. */
      corrections: CorrectionReport
      warningCounts: Record<string, number>
      sourceBytes: number
      servedBytes: number
    }

/** Reads a file into a tree and serves its snapshot, all or nothing. */
@inject()
export class TreeImporter {
  constructor(
    private readonly registry: TreeRegistry,
    private readonly clock: Clock,
    private readonly placeCorrections: PlaceCorrectionStore
  ) {}

  async import(slug: string, path: string): Promise<ImportReport> {
    const tree = await this.registry.require(slug)
    const file = await TreeSourceFile.read(path)
    const servedVersion = await this.#versionMadeFrom(tree, file.sha256)
    if (servedVersion !== null) return { status: 'unchanged', version: servedVersion }

    const source = parseTreeSource(await file.json())
    const built = buildImport(source.tree, {
      treeName: tree.name,
      rootPersonId: tree.rootPersonId,
      legendCutoffYear: tree.legendCutoffYear,
      skipped: source.skipped,
      droppedFacts: source.droppedFacts,
    })
    const warnings = warningsToStore(built.warnings)
    const now = this.clock.now()
    const kept = await this.placeCorrections.of(tree.id)
    const { corrections } = kept
    const { rootPersonId, livingPolicy, legendCutoffYear } = tree
    const corrected = buildTreeGraph(correctPlaces(built.tree, corrections))
    const stats = treeStats(corrected, rootPersonId, legendCutoffYear)
    const stored = await compressJson(encodeSnapshot(built.tree, source.exportedAt))
    const prepared = await prepareSnapshot(built.tree, { livingPolicy, corrections }, now)

    const snapshot = await db.transaction(async (trx) => {
      await lockTree(trx, tree)
      await this.placeCorrections.requireUnchanged(trx, tree.id, kept)
      const { id } = await TreeImport.create(
        {
          treeId: tree.id,
          sourceFormat: source.format,
          fileSha256: file.sha256,
          parserVersion: PARSER_VERSION,
          personCount: built.tree.persons.length,
          statsJson: JSON.stringify(stats),
          warningsJson: JSON.stringify(warnings),
          sourcePayload: stored.bytes,
          createdAt: DateTime.fromJSDate(now),
        },
        { client: trx }
      )
      const published = await publishSnapshot(trx, tree, id, prepared)
      await this.#prune(trx, tree.id, id)
      return published
    })

    return {
      status: 'imported',
      version: snapshot.version,
      format: source.format,
      personCount: built.tree.persons.length,
      stats,
      places: built.places,
      details: built.details,
      corrections: correctionReport(built.tree, corrections),
      isComplete: source.isComplete,
      warningCounts: warnings.counts,
      sourceBytes: stored.bytes.length,
      servedBytes: prepared.payloadBr.length,
    }
  }

  /** The served version, when this parser made it from the file with this hash. */
  async #versionMadeFrom(tree: Tree, sha256: string): Promise<number | null> {
    if (tree.currentSnapshotId === null) return null
    const current = await Snapshot.query()
      .where('id', tree.currentSnapshotId)
      .select('version', 'import_id')
      .firstOrFail()
    const { fileSha256, parserVersion } = await TreeImport.query()
      .where('id', current.importId)
      .select('file_sha256', 'parser_version')
      .firstOrFail()
    return fileSha256 === sha256 && parserVersion === PARSER_VERSION ? current.version : null
  }

  /** Keeps the newest imports; the foreign key deletes the snapshots of the others. */
  async #prune(trx: TransactionClientContract, treeId: number, currentId: number) {
    const kept = await TreeImport.query({ client: trx })
      .where('tree_id', treeId)
      .orderBy('id', 'desc')
      .limit(KEPT_IMPORTS)
      .select('id')
    await TreeImport.query({ client: trx })
      .where('tree_id', treeId)
      .whereNotIn('id', [currentId, ...kept.map(({ id }) => id)])
      .delete()
  }
}
