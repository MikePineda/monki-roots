import type { LivingPolicy } from '@monkiroots/shared'
import { BaseModel, column } from '@adonisjs/lucid/orm'
import type { DateTime } from 'luxon'

/** A family tree and its gate. What it holds is in its imports and snapshots. */
export default class Tree extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare slug: string

  @column()
  declare name: string

  @column()
  declare rootPersonId: string

  @column({ serializeAs: null })
  declare passphraseHash: string

  /** Goes up with every change of the passphrase, which locks every device. */
  @column()
  declare passphraseVersion: number

  @column()
  declare livingPolicy: LivingPolicy

  @column()
  declare legendCutoffYear: number

  @column()
  declare currentSnapshotId: number | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime
}
