import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import { correctionReport } from '#domain/place_corrections/correction_report'
import type { CorrectionReport } from '#domain/place_corrections/correction_report'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'
import { readPlaceCorrections } from '#domain/place_corrections/read_place_corrections'
import type Tree from '#models/tree'
import { Clock } from '#services/clock'
import { PlaceCorrectionStore } from '#services/place_correction_store'
import { publishRebuilt, rebuildSnapshot } from '#services/snapshot_rebuilder'
import { lockTree } from '#services/tree_lock'
import { TreeRegistry } from '#services/tree_registry'
import { TreeSourceFile } from '#services/tree_source_file'
import type { FileLimits } from '#services/tree_source_file'

const MEGABYTE = 1024 * 1024

export const CORRECTIONS_FILE_LIMITS: FileLimits = {
  maxCompressedBytes: 8 * MEGABYTE,
  maxBytes: 8 * MEGABYTE,
}

/** `null` stands for a tree that has nothing to serve yet. */
export interface CorrectorAnswer {
  version: number | null
  report: CorrectionReport | null
}

/** Replaces the corrections of the places of a tree and serves what they change. */
@inject()
export class PlaceCorrector {
  constructor(
    private readonly registry: TreeRegistry,
    private readonly clock: Clock,
    private readonly store: PlaceCorrectionStore
  ) {}

  async load(slug: string, path: string): Promise<CorrectorAnswer & { corrections: number }> {
    const tree = await this.registry.require(slug)
    const file = await TreeSourceFile.read(path, CORRECTIONS_FILE_LIMITS)
    const corrections = readPlaceCorrections(await file.content())
    const { version, report } = await this.#replace(tree, corrections)
    return { version, report, corrections: corrections.length }
  }

  async clear(slug: string): Promise<{ version: number | null; removed: number }> {
    const { version, removed } = await this.#replace(await this.registry.require(slug), [])
    return { version, removed }
  }

  async #replace(
    tree: Tree,
    corrections: readonly PlaceCorrection[]
  ): Promise<CorrectorAnswer & { removed: number }> {
    const now = this.clock.now()
    const { currentSnapshotId, livingPolicy, legendCutoffYear } = tree
    const rebuilt =
      currentSnapshotId === null
        ? null
        : await rebuildSnapshot(currentSnapshotId, {
            ...{ livingPolicy, legendCutoffYear, corrections, now },
            isExplicit: false,
          })
    const report = rebuilt && correctionReport(rebuilt.source, corrections)
    return db.transaction(async (trx) => {
      await lockTree(trx, tree)
      const removed = await this.store.replace(trx, tree.id, corrections, now)
      const version = rebuilt && (await publishRebuilt(trx, tree, rebuilt))
      return { version, report, removed }
    })
  }
}
