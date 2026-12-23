import { BaseModel, column } from '@adonisjs/lucid/orm'
import type { DateTime } from 'luxon'
import type { SourceFormat } from '#domain/tree_import/tree_source_parser'

/** One imported file, with everything it told. Private. */
export default class TreeImport extends BaseModel {
  static override table = 'imports'

  @column({ isPrimary: true })
  declare id: number

  @column()
  declare treeId: number

  @column()
  declare sourceFormat: SourceFormat

  /** Named by hand: Lucid would write `sha_256`. */
  @column({ columnName: 'file_sha256' })
  declare fileSha256: string

  /** The `PARSER_VERSION` that read the file. */
  @column()
  declare parserVersion: number

  @column()
  declare personCount: number

  @column()
  declare statsJson: string

  /** `StoredWarnings`. */
  @column()
  declare warningsJson: string

  /** Brotli of the unredacted `TreeSnapshot` JSON. */
  @column({ serializeAs: null })
  declare sourcePayload: Buffer

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime
}
