import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { DateTime } from 'luxon'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'
import { TreeOperationError } from '#domain/tree_operation_error'

/** SQLite takes a limited number of values in one statement. */
const ROWS_PER_STATEMENT = 500

export interface StoredCorrections {
  corrections: PlaceCorrection[]
  /** Another list has another one; `null` for an empty list. */
  revision: number | null
}

/** The corrections of each tree. No route reads them: only what they do is served. */
export class PlaceCorrectionStore {
  async of(treeId: number): Promise<StoredCorrections> {
    const rows = await db
      .from('place_corrections')
      .where('tree_id', treeId)
      .orderBy('id')
      .select('id', 'place', 'standard', 'centuries', 'country')
    return {
      corrections: rows.map(({ place, standard, centuries, country }) => ({
        ...{ place, standard, country },
        centuries: JSON.parse(centuries) as PlaceCorrection['centuries'],
      })),
      revision: rows.at(-1)?.id ?? null,
    }
  }

  /** The tree must be locked. Returns how many there were. */
  async replace(
    trx: TransactionClientContract,
    treeId: number,
    corrections: readonly PlaceCorrection[],
    now: Date
  ): Promise<number> {
    const [{ total }] = await trx
      .from('place_corrections')
      .where('tree_id', treeId)
      .count('* as total')
    await trx.from('place_corrections').where('tree_id', treeId).delete()
    const createdAt = DateTime.fromJSDate(now).toFormat(trx.dialect.dateTimeFormat)
    for (let at = 0; at < corrections.length; at += ROWS_PER_STATEMENT) {
      await trx.table('place_corrections').multiInsert(
        corrections.slice(at, at + ROWS_PER_STATEMENT).map((correction) => ({
          ...correction,
          centuries: JSON.stringify(correction.centuries),
          tree_id: treeId,
          created_at: createdAt,
        }))
      )
    }
    return Number(total)
  }

  /**
   * With the tree locked, which is not enough: a tree that serves nothing does not change
   * when its corrections do, and a rollback after them serves again what was served when they
   * were read.
   */
  async requireUnchanged(
    trx: TransactionClientContract,
    treeId: number,
    { revision }: StoredCorrections
  ): Promise<void> {
    const last = await trx
      .from('place_corrections')
      .where('tree_id', treeId)
      .orderBy('id', 'desc')
      .select('id')
      .first()
    if ((last?.id ?? null) === revision) return
    throw new TreeOperationError('E_TREE_CHANGED', 'The tree changed meanwhile: run it again')
  }
}
