import { BaseModel, column } from '@adonisjs/lucid/orm'
import type { DateTime } from 'luxon'

/** The image of a person of a tree. The bytes are in the file its hash names. */
export default class Portrait extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare treeId: number

  /** As the import spells it. */
  @column()
  declare personId: string

  /** Named by hand, like every column with digits. */
  @column({ columnName: 'sha256' })
  declare sha256: string

  @column()
  declare bytes: number

  @column()
  declare width: number

  @column()
  declare height: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime
}
